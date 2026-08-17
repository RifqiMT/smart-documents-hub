"""Document library: upload, list, download, and delete. All rows are scoped to the bearer subject."""

from __future__ import annotations

import uuid
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..models import Document, DocumentChatMessage, DocumentInsight, DocumentQuiz, Job, OcrResult, User
from ..schemas import DocumentOut
from ..security import get_current_user
from ..services.formats import MIME_BY_EXT, SUPPORTED_EXTENSIONS, normalize_ext
from ..services.storage import storage

router = APIRouter(prefix="/documents", tags=["documents"])


def _to_out(doc: Document, db: Session) -> DocumentOut:
    has_ocr = db.query(OcrResult.id).filter(OcrResult.document_id == doc.id).first() is not None
    return DocumentOut.model_validate(doc).model_copy(update={"has_ocr": has_ocr})


@router.post("/upload", response_model=List[DocumentOut])
async def upload(
    files: List[UploadFile] = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Store one or more allow-listed files. Rejects unsupported types (400) and oversized files (413)."""
    settings = get_settings()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    created: List[Document] = []
    for upload in files:
        filename = upload.filename or "upload.bin"
        ext = normalize_ext(filename)
        if ext not in SUPPORTED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file type: {filename}",
            )
        data = await upload.read()
        if len(data) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"{filename} exceeds the {settings.max_upload_mb} MB limit",
            )
        doc_id = str(uuid.uuid4())
        key = f"{user.id}/originals/{doc_id}{ext}"
        storage.save_bytes(key, data)
        doc = Document(
            id=doc_id,
            user_id=user.id,
            filename=filename,
            original_filename=filename,
            mime_type=upload.content_type or MIME_BY_EXT.get(ext, "application/octet-stream"),
            extension=ext,
            size_bytes=len(data),
            storage_key=key,
        )
        db.add(doc)
        created.append(doc)
    db.commit()
    for doc in created:
        db.refresh(doc)
    return [_to_out(doc, db) for doc in created]


@router.get("", response_model=List[DocumentOut])
def list_documents(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """List this operator's documents, newest first, with has_ocr."""
    rows = (
        db.query(Document)
        .filter(Document.user_id == user.id)
        .order_by(Document.created_at.desc())
        .all()
    )
    return [_to_out(doc, db) for doc in rows]


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    doc = _owned(db, user.id, document_id)
    return _to_out(doc, db)


@router.get("/{document_id}/download")
def download_document(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    doc = _owned(db, user.id, document_id)
    path = storage.path_for(doc.storage_key)
    if not path.exists():
        raise HTTPException(status_code=404, detail="File missing from storage")
    return FileResponse(path, filename=doc.original_filename, media_type=doc.mime_type)


@router.delete("/{document_id}", status_code=204)
def delete_document(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    doc = _owned(db, user.id, document_id)
    db.query(OcrResult).filter(OcrResult.document_id == document_id).delete()
    db.query(DocumentInsight).filter(DocumentInsight.document_id == document_id).delete()
    db.query(DocumentChatMessage).filter(DocumentChatMessage.document_id == document_id).delete()
    db.query(DocumentQuiz).filter(DocumentQuiz.document_id == document_id).delete()
    db.query(Job).filter(Job.output_document_id == document_id).update({"output_document_id": None})
    storage.delete(doc.storage_key)
    db.delete(doc)
    db.commit()
    return None


def _owned(db: Session, user_id: str, document_id: str) -> Document:
    doc = db.get(Document, document_id)
    if doc is None or doc.user_id != user_id:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc
