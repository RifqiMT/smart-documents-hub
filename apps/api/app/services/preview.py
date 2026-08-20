"""Browser-safe stills for in-app original preview. Images (including HEIC/TIFF) become JPEG."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path

from ..models import Document
from .formats import IMAGE_EXTENSIONS, normalize_ext
from .storage import storage

PREVIEW_MAX = (1600, 1600)


def raster_preview_jpeg(document: Document) -> bytes | None:
    """JPEG bytes for any stored image, or None when the file is not an image."""
    path = storage.path_for(document.storage_key)
    if not path.exists():
        return None
    ext = normalize_ext(document.original_filename) or document.extension
    if ext not in IMAGE_EXTENSIONS:
        return None
    return image_as_jpeg(path)


def image_as_jpeg(path: Path) -> bytes | None:
    try:
        from pillow_heif import register_heif_opener

        register_heif_opener()
    except Exception:
        pass
    try:
        from PIL import Image

        with Image.open(path) as image:
            image = image.convert("RGB")
            image.thumbnail(PREVIEW_MAX)
            buffer = BytesIO()
            image.save(buffer, format="JPEG", quality=85)
            return buffer.getvalue()
    except Exception:
        return None
