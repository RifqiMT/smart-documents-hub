"""Workspace-scoped statistics. All aggregates filter by user_id. Formulas: docs/METRICS.md."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models import Document, Job, JobStatus, JobType, OcrResult
from ..schemas import CategoryStat, StatsOverview, TimelinePoint


def build_overview(db: Session, user_id: str) -> StatsOverview:
    documents = db.query(Document).filter(Document.user_id == user_id).all()
    ocr_rows = db.query(OcrResult).filter(OcrResult.user_id == user_id).all()
    jobs = db.query(Job).filter(Job.user_id == user_id).all()

    pdfs = [doc for doc in documents if doc.extension == ".pdf" or (doc.mime_type or "").endswith("pdf")]
    storage_bytes = sum(doc.size_bytes or 0 for doc in documents)
    ocr_jobs = [job for job in jobs if job.type == JobType.OCR]

    avg_conf = _avg([row.confidence for row in ocr_rows])
    avg_complete = _avg([row.completeness for row in ocr_rows])
    durations = [job.duration_ms for job in jobs if job.duration_ms]
    avg_ms = _avg(durations)

    languages: dict = defaultdict(int)
    for row in ocr_rows:
        languages[row.language or "und"] += 1

    file_types: dict = defaultdict(int)
    for doc in documents:
        ext = (doc.extension or "unknown").lower() or "unknown"
        file_types[ext] += 1

    by_cat: dict = defaultdict(list)
    for row in ocr_rows:
        by_cat[row.category.value].append(row)

    categories = []
    for name, rows in sorted(by_cat.items(), key=lambda item: len(item[1]), reverse=True):
        categories.append(
            CategoryStat(
                category=name,
                count=len(rows),
                avg_confidence=round(_avg([r.confidence for r in rows]), 4),
                avg_completeness=round(_avg([r.completeness for r in rows]), 4),
                avg_word_count=round(_avg([r.word_count for r in rows]), 2),
            )
        )

    field_counts: dict = defaultdict(int)
    for row in ocr_rows:
        for key in (row.fields or {}).keys():
            field_counts[key] += 1
    top_fields = [
        {"field": key, "count": count}
        for key, count in sorted(field_counts.items(), key=lambda item: item[1], reverse=True)[:12]
    ]

    buckets = {"high": 0, "medium": 0, "low": 0}
    for row in ocr_rows:
        if row.confidence >= 0.8:
            buckets["high"] += 1
        elif row.confidence >= 0.5:
            buckets["medium"] += 1
        else:
            buckets["low"] += 1

    timeline = _timeline(documents, jobs)

    return StatsOverview(
        total_documents=len(documents),
        total_pdfs=len(pdfs),
        total_ocr_jobs=len(ocr_jobs),
        total_storage_bytes=storage_bytes,
        avg_ocr_confidence=round(avg_conf, 4),
        avg_completeness=round(avg_complete, 4),
        avg_processing_ms=round(avg_ms, 1),
        languages=dict(languages),
        file_types=dict(file_types),
        categories=categories,
        timeline=timeline,
        top_fields=top_fields,
        confidence_buckets=buckets,
    )


def _timeline(documents: list, jobs: list) -> list:
    days = 14
    today = datetime.now(timezone.utc).date()
    start = today - timedelta(days=days - 1)
    buckets = {
        (start + timedelta(days=offset)).isoformat(): {
            "uploads": 0,
            "conversions": 0,
            "merges": 0,
            "ocr_jobs": 0,
        }
        for offset in range(days)
    }

    def day_key(value) -> str | None:
        if value is None:
            return None
        date = value.date() if hasattr(value, "date") else value
        key = date.isoformat() if hasattr(date, "isoformat") else str(date)
        return key if key in buckets else None

    for doc in documents:
        key = day_key(doc.created_at)
        if key:
            buckets[key]["uploads"] += 1
    for job in jobs:
        key = day_key(job.created_at)
        if not key:
            continue
        if job.type == JobType.CONVERT:
            buckets[key]["conversions"] += 1
        elif job.type == JobType.MERGE:
            buckets[key]["merges"] += 1
        elif job.type == JobType.OCR:
            buckets[key]["ocr_jobs"] += 1

    return [
        TimelinePoint(date=day, **counts)
        for day, counts in buckets.items()
    ]


def _avg(values: list) -> float:
    nums = [float(v) for v in values if v is not None]
    if not nums:
        return 0.0
    return sum(nums) / len(nums)
