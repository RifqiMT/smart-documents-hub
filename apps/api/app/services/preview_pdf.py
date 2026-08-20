"""Browser-safe PDF previews for Office originals (cached under the operator's storage)."""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import HTTPException

from ..models import Document
from .conversion import convert_path_to_pdf
from .formats import IMAGE_EXTENSIONS, OFFICE_EXTENSIONS, PDF_EXTENSIONS, normalize_ext
from .storage import storage

logger = logging.getLogger(__name__)


def preview_pdf_path(document: Document) -> Path:
    """Return a PDF path suitable for iframe preview. Raises HTTPException when unavailable."""
    source = storage.path_for(document.storage_key)
    if not source.exists():
        raise HTTPException(status_code=404, detail="File missing from storage")

    ext = normalize_ext(document.original_filename) or normalize_ext(document.extension)
    if ext in PDF_EXTENSIONS:
        return source

    if ext in IMAGE_EXTENSIONS:
        raise HTTPException(status_code=404, detail="Use the image preview endpoint for this file")

    if ext not in OFFICE_EXTENSIONS:
        raise HTTPException(status_code=404, detail="No PDF preview for this file type")

    dest_key = f"{document.user_id}/previews/{document.id}.pdf"
    dest = storage.path_for(dest_key)
    if dest.exists() and dest.stat().st_mtime >= source.stat().st_mtime and dest.stat().st_size > 0:
        return dest

    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        convert_path_to_pdf(source, dest)
    except Exception as exc:
        logger.warning("Preview PDF failed for %s (%s): %s", document.id, ext, exc)
        dest.unlink(missing_ok=True)
        raise HTTPException(
            status_code=404,
            detail=(
                f"Could not build a PDF preview for {ext}. "
                "Open the extracted text view, or convert the file to PDF first."
            ),
        ) from exc
    return dest
