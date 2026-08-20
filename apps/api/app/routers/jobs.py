"""Convert, merge, and OCR jobs. Processing may run in-request or on the Redis worker."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Job, JobType, User
from ..schemas import ConvertRequest, JobOut, MergeRequest, OcrRequest
from ..security import get_current_user
from ..services.jobs import enqueue_job

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.get("", response_model=List[JobOut])
def list_jobs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Job).filter(Job.user_id == user.id).order_by(Job.created_at.desc()).limit(100).all()
    return [_job_out(job) for job in rows]


@router.get("/{job_id}", response_model=JobOut)
def get_job(job_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = db.get(Job, job_id)
    if job is None or job.user_id != user.id:
        raise HTTPException(status_code=404, detail="Job not found")
    return _job_out(job)


@router.post("/convert", response_model=JobOut)
def convert(payload: ConvertRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Convert owned documents to the chosen target (default PDF). Multiple sources are merged first.
    The output document is read, classified, and stored like an OCR result so Q&A and Practice can use it."""
    job = Job(
        user_id=user.id,
        type=JobType.CONVERT,
        input_document_ids=payload.document_ids,
        meta={
            **({"filename": payload.filename} if payload.filename else {}),
            "target": payload.target or "pdf",
        },
    )
    return _job_out(enqueue_job(db, job))


@router.post("/merge", response_model=JobOut)
def merge(payload: MergeRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Merge at least two owned documents into one PDF, preserving document_ids order.
    The merged output is read, classified, and stored like an OCR result so Q&A and Practice can use it."""
    job = Job(
        user_id=user.id,
        type=JobType.MERGE,
        input_document_ids=payload.document_ids,
        meta={"filename": payload.filename} if payload.filename else {},
    )
    return _job_out(enqueue_job(db, job))


@router.post("/ocr", response_model=JobOut)
def ocr(payload: OcrRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Read a document: native PDF text when usable, otherwise raster OCR, then classify and extract."""
    job = Job(
        user_id=user.id,
        type=JobType.OCR,
        input_document_ids=[payload.document_id],
        meta={"convert_if_needed": payload.convert_if_needed},
    )
    return _job_out(enqueue_job(db, job))


def _job_out(job: Job) -> JobOut:
    data = JobOut.model_validate(job)
    return data.model_copy(update={"duration_ms": job.duration_ms})
