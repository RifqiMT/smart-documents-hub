"""Workspace-scoped statistics. All aggregates filter by user_id. Formulas: docs/METRICS.md."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Literal

from sqlalchemy.orm import Session

from ..models import (
    Document,
    DocumentChatMessage,
    DocumentInsight,
    DocumentQuiz,
    Job,
    JobStatus,
    JobType,
    OcrResult,
)
from ..schemas import (
    CategoryStat,
    EngagementStats,
    EntityTypeStat,
    JobStats,
    LibraryStats,
    OcrVolumeStats,
    StatsOverview,
    StatsScopeCounts,
    TimelinePoint,
)

StatsScope = Literal["existing", "deleted", "all"]


def build_overview(db: Session, user_id: str, scope: StatsScope = "existing") -> StatsOverview:
    all_documents = db.query(Document).filter(Document.user_id == user_id).all()
    existing_docs = [doc for doc in all_documents if doc.deleted_at is None]
    deleted_docs = [doc for doc in all_documents if doc.deleted_at is not None]
    existing_ids = {doc.id for doc in existing_docs}
    deleted_ids = {doc.id for doc in deleted_docs}
    all_jobs = db.query(Job).filter(Job.user_id == user_id).all()
    orphan_ids = _orphan_document_ids(all_jobs, existing_ids | deleted_ids)

    scope_counts = StatsScopeCounts(
        existing=len(existing_docs),
        deleted=len(deleted_docs) + len(orphan_ids),
        all=len(existing_docs) + len(deleted_docs) + len(orphan_ids),
    )

    if scope == "existing":
        documents = existing_docs
    elif scope == "deleted":
        documents = deleted_docs
    else:
        documents = all_documents

    doc_ids = {doc.id for doc in documents}
    ocr_rows = [
        row
        for row in db.query(OcrResult).filter(OcrResult.user_id == user_id).all()
        if row.document_id in doc_ids
    ]
    jobs = _jobs_for_scope(all_jobs, scope, existing_ids, deleted_ids)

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

    entity_counts: dict = defaultdict(int)
    for row in ocr_rows:
        for entity in row.entities or []:
            if isinstance(entity, dict):
                entity_counts[entity.get("type") or "unknown"] += 1
    top_entity_types = [
        EntityTypeStat(type=name, count=count)
        for name, count in sorted(entity_counts.items(), key=lambda item: item[1], reverse=True)[:10]
    ]

    kind_counts: dict = defaultdict(int)
    for doc in documents:
        kind_counts[doc.kind.value if hasattr(doc.kind, "value") else str(doc.kind)] += 1

    ocr_doc_ids = {row.document_id for row in ocr_rows}
    total_pages = sum(row.page_count or 0 for row in ocr_rows)
    total_pages += sum(
        doc.page_count or 0 for doc in documents if doc.id not in ocr_doc_ids and doc.page_count
    )

    total_docs = len(documents)
    with_ocr = len(ocr_rows)

    completed = sum(1 for job in jobs if job.status == JobStatus.COMPLETED)
    failed = sum(1 for job in jobs if job.status == JobStatus.FAILED)
    terminal = completed + failed

    # Soft-deleted rows plus hard-removed ids still referenced by jobs (pre-soft-delete era).
    if scope == "existing":
        removed_total = total_docs
    else:
        removed_total = total_docs + len(orphan_ids)
    kinds_out = dict(kind_counts)
    if orphan_ids and scope in ("deleted", "all"):
        kinds_out["removed"] = kinds_out.get("removed", 0) + len(orphan_ids)

    brief_count = (
        db.query(DocumentInsight)
        .filter(DocumentInsight.user_id == user_id, DocumentInsight.document_id.in_(doc_ids))
        .count()
        if doc_ids
        else 0
    )
    quiz_count = (
        db.query(DocumentQuiz)
        .filter(DocumentQuiz.user_id == user_id, DocumentQuiz.document_id.in_(doc_ids))
        .count()
        if doc_ids
        else 0
    )
    chat_messages = (
        db.query(DocumentChatMessage)
        .filter(DocumentChatMessage.user_id == user_id, DocumentChatMessage.document_id.in_(doc_ids))
        .count()
        if doc_ids
        else 0
    )
    chat_docs = (
        db.query(DocumentChatMessage.document_id)
        .filter(DocumentChatMessage.user_id == user_id, DocumentChatMessage.document_id.in_(doc_ids))
        .distinct()
        .count()
        if doc_ids
        else 0
    )

    timeline = _timeline(documents, jobs)

    return StatsOverview(
        scope=scope,
        scope_counts=scope_counts,
        total_documents=removed_total,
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
        jobs=JobStats(
            total=len(jobs),
            convert=sum(1 for job in jobs if job.type == JobType.CONVERT),
            merge=sum(1 for job in jobs if job.type == JobType.MERGE),
            ocr=len(ocr_jobs),
            completed=completed,
            failed=failed,
            queued=sum(1 for job in jobs if job.status == JobStatus.QUEUED),
            processing=sum(1 for job in jobs if job.status == JobStatus.PROCESSING),
            success_rate=round(completed / terminal, 4) if terminal else 0.0,
            avg_convert_ms=round(_avg_job_ms(jobs, JobType.CONVERT), 1),
            avg_merge_ms=round(_avg_job_ms(jobs, JobType.MERGE), 1),
            avg_ocr_ms=round(_avg_job_ms(jobs, JobType.OCR), 1),
        ),
        library=LibraryStats(
            with_ocr=with_ocr,
            ocr_coverage=round(with_ocr / total_docs, 4) if total_docs else 0.0,
            avg_size_bytes=round(storage_bytes / total_docs, 1) if total_docs else 0.0,
            total_pages=total_pages,
            kinds=kinds_out,
        ),
        ocr_volume=OcrVolumeStats(
            total_words=sum(row.word_count or 0 for row in ocr_rows),
            total_chars=sum(row.char_count or 0 for row in ocr_rows),
            avg_words=round(_avg([row.word_count for row in ocr_rows]), 1),
            avg_pages=round(_avg([row.page_count for row in ocr_rows]), 2),
            avg_category_confidence=round(_avg([row.category_confidence for row in ocr_rows]), 4),
        ),
        engagement=EngagementStats(
            documents_with_brief=brief_count,
            documents_with_chat=chat_docs,
            documents_with_quiz=quiz_count,
            chat_messages=chat_messages,
        ),
        top_entity_types=top_entity_types,
    )


def _orphan_document_ids(jobs: list, known_ids: set[str]) -> set[str]:
    """Document ids referenced by jobs but no longer present in the library (hard-deleted)."""
    orphan: set[str] = set()
    for job in jobs:
        for doc_id in job.input_document_ids or []:
            if doc_id and doc_id not in known_ids:
                orphan.add(doc_id)
        if job.output_document_id and job.output_document_id not in known_ids:
            orphan.add(job.output_document_id)
    return orphan


def _jobs_for_scope(
    jobs: list,
    scope: StatsScope,
    existing_ids: set[str],
    deleted_ids: set[str],
) -> list:
    if scope == "all":
        return jobs

    selected: list = []
    for job in jobs:
        linked = {doc_id for doc_id in (job.input_document_ids or []) if doc_id}
        if job.output_document_id:
            linked.add(job.output_document_id)
        if not linked:
            if scope == "existing":
                selected.append(job)
            continue
        if scope == "existing":
            if linked & existing_ids:
                selected.append(job)
            continue
        # deleted: soft-deleted docs, or hard-removed ids no longer in the library
        if not linked.issubset(existing_ids):
            selected.append(job)
    return selected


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


def _avg_job_ms(jobs: list, job_type: JobType) -> float:
    durations = [
        job.duration_ms
        for job in jobs
        if job.type == job_type and job.status == JobStatus.COMPLETED and job.duration_ms
    ]
    return _avg(durations)


def _avg(values: list) -> float:
    nums = [float(v) for v in values if v is not None]
    if not nums:
        return 0.0
    return sum(nums) / len(nums)
