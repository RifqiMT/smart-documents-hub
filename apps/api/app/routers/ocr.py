"""OCR results and smartdocs.extraction.v2 JSON. GET re-polishes fields from stored raw_text."""

from __future__ import annotations

import json
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Document, OcrResult, User
from ..schemas import OcrResultOut
from ..security import get_current_user
from ..services.extract import extracted_from_result, refresh_extraction

router = APIRouter(prefix="/ocr", tags=["ocr"])


def _serialize(row: OcrResult, filename: str = "") -> OcrResultOut:
    extraction, payload = refresh_extraction(row, filename)
    return OcrResultOut.model_validate(row).model_copy(
        update={
            "extracted": payload,
            "fields": extraction.fields,
            "entities": extraction.entities,
            "category": extraction.category,
            "category_confidence": extraction.category_confidence,
            "completeness": extraction.completeness,
        }
    )


@router.get("", response_model=List[OcrResultOut])
def list_ocr(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(OcrResult)
        .filter(OcrResult.user_id == user.id)
        .order_by(OcrResult.created_at.desc())
        .all()
    )
    docs = {
        doc.id: doc.original_filename
        for doc in db.query(Document).filter(Document.user_id == user.id, Document.deleted_at.is_(None)).all()
    }
    return [_serialize(row, docs.get(row.document_id, "")) for row in rows if row.document_id in docs]


@router.get("/{document_id}/json")
def export_ocr_json(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Download smartdocs.extraction.v2 as {stem}.extracted.json."""
    doc, row = _owned_result(db, user.id, document_id)
    payload = extracted_from_result(row, doc.original_filename)
    stem = doc.original_filename.rsplit(".", 1)[0] or "document"
    body = json.dumps(payload, indent=2, ensure_ascii=False)
    return Response(
        content=body + "\n",
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{stem}.extracted.json"'},
    )


@router.get("/{document_id}", response_model=OcrResultOut)
def get_ocr(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    doc, row = _owned_result(db, user.id, document_id)
    return _serialize(row, doc.original_filename)


def _owned_result(db: Session, user_id: str, document_id: str):
    doc = db.get(Document, document_id)
    if doc is None or doc.user_id != user_id or doc.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Document not found")
    row = db.query(OcrResult).filter(OcrResult.document_id == document_id).one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="No OCR result for this document")
    return doc, row
