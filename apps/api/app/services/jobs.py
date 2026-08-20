"""Job enqueue and execution: convert, merge, OCR. Redis list smartdocs:jobs when WORKER_QUEUE is on."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Sequence

from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Document, DocumentKind, Job, JobStatus, JobType, OcrResult
from .classify import classify_and_extract
from .extract import build_extracted_document
from .conversion import (
    convert_path_to,
    convert_path_to_pdf,
    export_extension,
    images_to_pdf,
    merge_pdfs,
    normalize_target,
    pdf_page_count,
)
from .formats import IMAGE_EXTENSIONS, MIME_BY_EXT, normalize_ext
from .ocr import run_ocr
from .storage import storage

logger = logging.getLogger(__name__)


def enqueue_job(db: Session, job: Job) -> Job:
    db.add(job)
    db.commit()
    db.refresh(job)
    if get_settings().worker_queue and _push_queue(job.id):
        return job
    process_job(db, job.id)
    db.refresh(job)
    return job


def _push_queue(job_id: str) -> bool:
    try:
        import json
        import redis

        client = redis.Redis.from_url(get_settings().redis_url, socket_connect_timeout=0.5)
        client.rpush("smartdocs:jobs", json.dumps({"job_id": job_id}))
        return True
    except Exception:
        logger.warning("Redis queue unavailable; processing job %s in-process", job_id)
        return False


def process_job(db: Session, job_id: str) -> None:
    job = db.get(Job, job_id)
    if job is None:
        return
    job.status = JobStatus.PROCESSING
    job.started_at = datetime.now(timezone.utc)
    db.commit()
    try:
        if job.type == JobType.CONVERT:
            _run_convert(db, job)
        elif job.type == JobType.MERGE:
            _run_merge(db, job)
        elif job.type == JobType.OCR:
            _run_ocr(db, job)
        else:
            raise ValueError(f"Unknown job type {job.type}")
        job.status = JobStatus.COMPLETED
        job.completed_at = datetime.now(timezone.utc)
        db.commit()
    except Exception as exc:
        logger.exception("Job %s failed", job_id)
        job.status = JobStatus.FAILED
        job.error_message = str(exc)
        job.completed_at = datetime.now(timezone.utc)
        db.commit()


def _owned_documents(db: Session, user_id: str, ids: Sequence[str]) -> List[Document]:
    docs = (
        db.query(Document)
        .filter(Document.user_id == user_id, Document.id.in_(list(ids)), Document.deleted_at.is_(None))
        .all()
    )
    by_id = {doc.id: doc for doc in docs}
    missing = [item for item in ids if item not in by_id]
    if missing:
        raise ValueError(f"Documents not found: {', '.join(missing)}")
    return [by_id[item] for item in ids]


def _run_convert(db: Session, job: Job) -> None:
    docs = _owned_documents(db, job.user_id, job.input_document_ids)
    target = normalize_target((job.meta or {}).get("target") or "pdf")
    pdf_paths: List[Path] = []
    tmp_files: List[Path] = []
    try:
        for doc in docs:
            source = storage.path_for(doc.storage_key)
            if normalize_ext(doc.original_filename) == ".pdf" or doc.kind in (
                DocumentKind.PDF,
                DocumentKind.MERGED_PDF,
            ):
                pdf_paths.append(source)
                continue
            tmp = source.with_name(f"{doc.id}.converted.pdf")
            convert_path_to_pdf(source, tmp)
            pdf_paths.append(tmp)
            tmp_files.append(tmp)

        if len(pdf_paths) == 1:
            combined = pdf_paths[0]
        else:
            combined = storage.path_for(f"{job.user_id}/tmp/{job.id}-combined.pdf")
            combined.parent.mkdir(parents=True, exist_ok=True)
            merge_pdfs(pdf_paths, combined)
            tmp_files.append(combined)

        pages = pdf_page_count(combined)
        extension = export_extension(target, pages)
        dest_name = (job.meta or {}).get("filename") or _default_export_name(docs, target, pages)
        if not dest_name.lower().endswith(extension):
            dest_name = f"{Path(dest_name).stem}{extension}"
        dest_key = f"{job.user_id}/outputs/{job.id}{extension}"
        dest = storage.path_for(dest_key)
        dest.parent.mkdir(parents=True, exist_ok=True)
        if target == "pdf":
            dest.write_bytes(combined.read_bytes())
        else:
            pages = convert_path_to(combined, dest, target)
        kind = DocumentKind.PDF if extension == ".pdf" else DocumentKind.CONVERTED
        output = _save_output(db, job, dest_key, dest_name, dest, kind, pages)
        job.output_document_id = output.id
        job.meta = {
            **(job.meta or {}),
            "page_count": pages,
            "target": target,
            "output_filename": dest_name,
        }
        _try_classify_output(db, job, output)
    finally:
        for path in tmp_files:
            path.unlink(missing_ok=True)


def _run_merge(db: Session, job: Job) -> None:
    docs = _owned_documents(db, job.user_id, job.input_document_ids)
    pdf_paths: List[Path] = []
    tmp_files: List[Path] = []
    image_batch: List[Path] = []
    try:
        for doc in docs:
            source = storage.path_for(doc.storage_key)
            ext = normalize_ext(doc.original_filename)
            if ext in IMAGE_EXTENSIONS:
                image_batch.append(source)
                continue
            if image_batch:
                tmp = source.with_name(f"{job.id}-images-{len(tmp_files)}.pdf")
                images_to_pdf(image_batch, tmp)
                pdf_paths.append(tmp)
                tmp_files.append(tmp)
                image_batch = []
            if ext == ".pdf" or doc.kind in (DocumentKind.PDF, DocumentKind.MERGED_PDF):
                pdf_paths.append(source)
            else:
                tmp = source.with_name(f"{doc.id}.merged-src.pdf")
                convert_path_to_pdf(source, tmp)
                pdf_paths.append(tmp)
                tmp_files.append(tmp)
        if image_batch:
            tmp = storage.path_for(f"{job.user_id}/tmp/{job.id}-tail.pdf")
            images_to_pdf(image_batch, tmp)
            pdf_paths.append(tmp)
            tmp_files.append(tmp)

        dest_name = (job.meta or {}).get("filename") or _default_pdf_name(docs)
        dest_key = f"{job.user_id}/outputs/{job.id}.pdf"
        dest = storage.path_for(dest_key)
        pages = merge_pdfs(pdf_paths, dest)
        output = _save_output(db, job, dest_key, dest_name, dest, DocumentKind.MERGED_PDF, pages)
        job.output_document_id = output.id
        job.meta = {**(job.meta or {}), "page_count": pages, "source_count": len(docs)}
        _try_classify_output(db, job, output)
    finally:
        for path in tmp_files:
            if path.exists():
                path.unlink()


def _run_ocr(db: Session, job: Job) -> None:
    docs = _owned_documents(db, job.user_id, job.input_document_ids)
    document = docs[0]
    apply_ocr_to_document(db, job, document)


def apply_ocr_to_document(db: Session, job: Job, document: Document) -> OcrResult:
    """Extract text, classify, and persist OcrResult for a document."""
    source = storage.path_for(document.storage_key)
    text, confidence, page_count, provider = run_ocr(source)
    extraction = classify_and_extract(text)
    words = [part for part in extraction.text.split() if part]
    language = _safe_lang(extraction.text)
    extracted = build_extracted_document(
        document_id=document.id,
        filename=document.original_filename,
        category=extraction.category,
        category_confidence=extraction.category_confidence,
        category_scores=extraction.category_scores,
        language=language,
        confidence=confidence,
        completeness=extraction.completeness,
        page_count=page_count,
        word_count=len(words),
        fields=extraction.fields,
        entities=extraction.entities,
        key_values=extraction.key_values,
        line_items=extraction.line_items,
        text=extraction.text,
    )
    marked = str((extracted.get("file") or {}).get("completeness") or "").rstrip("%")
    try:
        extraction.completeness = max(extraction.completeness, int(marked or 0) / 100)
    except ValueError:
        pass
    result = OcrResult(
        user_id=job.user_id,
        document_id=document.id,
        job_id=job.id,
        raw_text=extraction.text,
        language=language,
        confidence=confidence,
        word_count=len(words),
        char_count=len(extraction.text),
        page_count=page_count,
        category=extraction.category,
        category_confidence=extraction.category_confidence,
        category_scores=extraction.category_scores,
        fields=extraction.fields,
        entities=extraction.entities,
        extracted=extracted,
        completeness=extraction.completeness,
    )
    existing = db.query(OcrResult).filter(OcrResult.document_id == document.id).one_or_none()
    if existing:
        db.delete(existing)
        db.flush()
    db.add(result)
    db.flush()
    job.ocr_result_id = result.id
    job.meta = {
        **(job.meta or {}),
        "provider": provider,
        "category": extraction.category.value,
        "confidence": confidence,
        "word_count": len(words),
        "page_count": page_count,
    }
    return result


def _try_classify_output(db: Session, job: Job, document: Document) -> None:
    """Classify convert/merge outputs like OCR so Q&A and Practice can use them immediately."""
    try:
        apply_ocr_to_document(db, job, document)
    except Exception as exc:
        logger.warning(
            "Could not classify output document %s after %s job %s: %s",
            document.id,
            job.type.value,
            job.id,
            exc,
        )


def _safe_lang(text: str) -> str:
    from .ocr import _detect_language

    return _detect_language(text)


def _save_output(
    db: Session,
    job: Job,
    storage_key: str,
    filename: str,
    dest: Path,
    kind: DocumentKind,
    pages: int,
) -> Document:
    output = Document(
        user_id=job.user_id,
        filename=filename,
        original_filename=filename,
        mime_type=MIME_BY_EXT.get(normalize_ext(filename), "application/octet-stream"),
        extension=normalize_ext(filename) or Path(filename).suffix.lower(),
        size_bytes=dest.stat().st_size,
        storage_key=storage_key,
        kind=kind,
        page_count=pages,
        source_job_id=job.id,
    )
    db.add(output)
    db.flush()
    return output


def _default_pdf_name(docs: Sequence[Document]) -> str:
    return _default_export_name(docs, "pdf")


def _default_export_name(docs: Sequence[Document], target: str, pages: int = 1) -> str:
    extension = export_extension(target, pages)
    if len(docs) == 1:
        return f"{Path(docs[0].original_filename).stem}{extension}"
    stem = Path(docs[0].original_filename).stem
    return f"converted-{stem}{extension}"
