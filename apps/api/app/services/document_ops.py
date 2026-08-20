"""Document library helpers: ownership checks and soft delete."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Iterable, List

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import Document
from .storage import storage


def owned_document(db: Session, user_id: str, document_id: str, *, include_deleted: bool = False) -> Document:
    doc = db.get(Document, document_id)
    if doc is None or doc.user_id != user_id:
        raise HTTPException(status_code=404, detail="Document not found")
    if not include_deleted and doc.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


def owned_documents(
    db: Session, user_id: str, document_ids: Iterable[str], *, include_deleted: bool = False
) -> List[Document]:
    ids = list(dict.fromkeys(document_ids))
    if not ids:
        return []
    query = db.query(Document).filter(Document.user_id == user_id, Document.id.in_(ids))
    if not include_deleted:
        query = query.filter(Document.deleted_at.is_(None))
    rows = query.all()
    by_id = {doc.id: doc for doc in rows}
    missing = [item for item in ids if item not in by_id]
    if missing:
        raise HTTPException(status_code=404, detail=f"Documents not found: {', '.join(missing)}")
    return [by_id[item] for item in ids]


def delete_documents(db: Session, user_id: str, document_ids: Iterable[str]) -> int:
    """Soft-delete owned documents. Keeps metadata and OCR for statistics; removes storage blobs."""
    docs = owned_documents(db, user_id, document_ids)
    if not docs:
        return 0
    now = datetime.now(timezone.utc)
    removed = 0
    for doc in docs:
        if doc.deleted_at is not None:
            continue
        # Mark deleted first so stats retain the row even if blob cleanup fails.
        doc.deleted_at = now
        removed += 1
        try:
            storage.delete(doc.storage_key)
        except Exception:
            pass
        try:
            storage.delete(f"{doc.user_id}/previews/{doc.id}.pdf")
        except Exception:
            pass
    db.commit()
    return removed
