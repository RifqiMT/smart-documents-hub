"""Plain text for language-model context: OCR raw_text, native file text, or on-demand OCR. Clipped to 24,000 characters."""

from __future__ import annotations

from pathlib import Path
import re
import zipfile

from ..models import Document, OcrResult
from .formats import IMAGE_EXTENSIONS, PDF_EXTENSIONS, normalize_ext
from .ocr import extract_pdf_text, run_ocr, text_is_usable
from .storage import storage

MAX_CONTEXT_CHARS = 24000
PREVIEW_MAX_CHARS = 200000


def document_plain_text(document: Document, ocr: OcrResult | None = None) -> str:
    if ocr and (ocr.raw_text or "").strip():
        return _clip(ocr.raw_text)
    path = storage.path_for(document.storage_key)
    if not path.exists():
        return ""
    ext = normalize_ext(document.original_filename) or document.extension
    text = _read_native(path, ext)
    if text_is_usable(text) or (text and ext in {".txt", ".csv", ".html", ".rtf"}):
        return _clip(text)
    try:
        ocr_text, _, _, _ = run_ocr(path)
        return _clip(ocr_text or text)
    except Exception:
        return _clip(text)


def _read_native(path: Path, ext: str) -> str:
    if ext in {".txt", ".csv", ".html", ".rtf"}:
        return path.read_text(encoding="utf-8", errors="ignore")
    if ext in PDF_EXTENSIONS:
        return extract_pdf_text(path)
    if ext == ".docx":
        return _docx_text(path)
    if ext in {".xlsx", ".xls"}:
        return _xlsx_text(path)
    if ext == ".pptx":
        return _pptx_text(path)
    if ext in {".odt", ".ods", ".odp"}:
        return _opendocument_text(path)
    if ext in IMAGE_EXTENSIONS:
        return ""
    return ""


def _docx_text(path: Path) -> str:
    try:
        from docx import Document as Word

        document = Word(str(path))
        parts = [para.text.strip() for para in document.paragraphs if para.text.strip()]
        for table in document.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if cells:
                    parts.append(" | ".join(cells))
        return "\n".join(parts)
    except Exception:
        return ""


def _xlsx_text(path: Path) -> str:
    try:
        from openpyxl import load_workbook

        workbook = load_workbook(path, read_only=True, data_only=True)
        lines = []
        for sheet in workbook.worksheets:
            lines.append(f"# {sheet.title}")
            for row in sheet.iter_rows(values_only=True):
                values = [str(cell).strip() for cell in row if cell not in (None, "")]
                if values:
                    lines.append(" | ".join(values))
        return "\n".join(lines)
    except Exception:
        return ""


def _pptx_text(path: Path) -> str:
    try:
        from pptx import Presentation

        presentation = Presentation(str(path))
        parts: list[str] = []
        for index, slide in enumerate(presentation.slides, start=1):
            parts.append(f"# Slide {index}")
            for shape in slide.shapes:
                text = getattr(shape, "text", "") or ""
                if text.strip():
                    parts.append(text.strip())
        return "\n".join(parts)
    except Exception:
        return ""


def _opendocument_text(path: Path) -> str:
    try:
        with zipfile.ZipFile(path) as archive:
            raw = archive.read("content.xml").decode("utf-8", "ignore")
    except Exception:
        return ""
    text = re.sub(r"</(text:p|text:h|table:table-row)[^>]*>", "\n", raw, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def native_document_text(document: Document) -> str:
    """Extract stored file text without running OCR. Used for in-app original preview."""
    path = storage.path_for(document.storage_key)
    if not path.exists():
        return ""
    ext = normalize_ext(document.original_filename) or document.extension
    return _clip(_read_native(path, ext), PREVIEW_MAX_CHARS)


def _clip(text: str, max_chars: int = MAX_CONTEXT_CHARS) -> str:
    clean = (text or "").strip()
    if len(clean) <= max_chars:
        return clean
    return clean[:max_chars].rsplit(" ", 1)[0] + "\n\n[Document truncated for length.]"
