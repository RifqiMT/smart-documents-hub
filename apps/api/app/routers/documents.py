"""Document library: upload, list, view, preview, download, and soft-delete. All rows are scoped to the bearer subject."""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..models import Document, OcrResult, User
from ..schemas import DocumentOut, DocumentTextOut, BulkDeleteRequest, BulkDeleteOut
from ..security import get_current_user
from ..services.document_text import native_document_text
from ..services.document_ops import delete_documents, owned_document
from ..services.preview import raster_preview_jpeg
from ..services.preview_pdf import preview_pdf_path
from ..services.formats import MIME_BY_EXT, SUPPORTED_EXTENSIONS, normalize_ext
from ..services.storage import storage

router = APIRouter(prefix="/documents", tags=["documents"])


def _ocr_categories(db: Session, document_ids: List[str]) -> Dict[str, str]:
    if not document_ids:
        return {}
    rows = (
        db.query(OcrResult.document_id, OcrResult.category)
        .filter(OcrResult.document_id.in_(document_ids))
        .all()
    )
    return {doc_id: category.value for doc_id, category in rows}


def _to_out(doc: Document, category: Optional[str] = None) -> DocumentOut:
    return DocumentOut.model_validate(doc).model_copy(
        update={"has_ocr": category is not None, "ocr_category": category}
    )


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
    return [_to_out(doc) for doc in created]


@router.get("", response_model=List[DocumentOut])
def list_documents(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """List this operator's documents, newest first, with has_ocr and ocr_category."""
    rows = (
        db.query(Document)
        .filter(Document.user_id == user.id, Document.deleted_at.is_(None))
        .order_by(Document.created_at.desc())
        .all()
    )
    categories = _ocr_categories(db, [doc.id for doc in rows])
    return [_to_out(doc, categories.get(doc.id)) for doc in rows]


@router.post("/bulk-delete", response_model=BulkDeleteOut)
def bulk_delete_documents(
    payload: BulkDeleteRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Soft-delete one or more owned documents. Metadata and OCR remain for statistics."""
    deleted = delete_documents(db, user.id, payload.document_ids)
    return BulkDeleteOut(deleted=deleted)


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    doc = _owned(db, user.id, document_id)
    categories = _ocr_categories(db, [doc.id])
    return _to_out(doc, categories.get(doc.id))


@router.get("/{document_id}/view")
def view_document(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Stream the stored file inline so the console can preview it without a download."""
    return _file_response(_owned(db, user.id, document_id), inline=True)


@router.get("/{document_id}/preview")
def preview_document(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Browser-safe JPEG still for any stored image, including HEIC/TIFF/BMP."""
    doc = _owned(db, user.id, document_id)
    jpeg = raster_preview_jpeg(doc)
    if jpeg is None:
        raise HTTPException(status_code=404, detail="No image preview for this file")
    return Response(
        content=jpeg,
        media_type="image/jpeg",
        headers={"Content-Disposition": 'inline; filename="preview.jpg"'},
    )


@router.get("/{document_id}/preview-pdf")
def preview_document_pdf(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """PDF suitable for in-browser viewing: originals that are PDF, or Office files converted to PDF."""
    doc = _owned(db, user.id, document_id)
    path = preview_pdf_path(doc)
    return FileResponse(
        path,
        filename=f"{Path(doc.original_filename).stem}.pdf",
        media_type="application/pdf",
        content_disposition_type="inline",
    )


@router.get("/{document_id}/text", response_model=DocumentTextOut)
def document_text(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Native text of Word, Excel, PowerPoint, OpenDocument, CSV, HTML, RTF, TXT, or PDF. Does not run OCR."""
    doc = _owned(db, user.id, document_id)
    text = native_document_text(doc)
    return DocumentTextOut(document_id=doc.id, text=text, available=bool(text.strip()))


@router.get("/{document_id}/download")
def download_document(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    return _file_response(_owned(db, user.id, document_id), inline=False)


@router.delete("/{document_id}", status_code=204)
def delete_document(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    delete_documents(db, user.id, [document_id])
    return None


def _owned(db: Session, user_id: str, document_id: str) -> Document:
    return owned_document(db, user_id, document_id)


def _file_response(doc: Document, *, inline: bool) -> FileResponse:
    path = storage.path_for(doc.storage_key)
    if not path.exists():
        raise HTTPException(status_code=404, detail="File missing from storage")
    media = MIME_BY_EXT.get(doc.extension) or doc.mime_type or "application/octet-stream"
    return FileResponse(
        path,
        filename=doc.original_filename,
        media_type=media,
        content_disposition_type="inline" if inline else "attachment",
    )
