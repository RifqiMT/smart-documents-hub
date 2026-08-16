"""Export PDF to Word, text, RTF, HTML, Excel, PowerPoint, or images (ZIP when multi-page)."""

from __future__ import annotations

import io
import logging
import re
import zipfile
from html import escape
from pathlib import Path
from typing import List

from PIL import Image
from docx import Document
from docx.shared import Pt
from openpyxl import Workbook

logger = logging.getLogger(__name__)


def export_pdf(source: Path, dest: Path, target: str) -> int:
    if target == "docx":
        return pdf_to_docx(source, dest)
    if target == "txt":
        return pdf_to_txt(source, dest)
    if target == "rtf":
        return pdf_to_rtf(source, dest)
    if target == "html":
        return pdf_to_html(source, dest)
    if target == "xlsx":
        return pdf_to_xlsx(source, dest)
    if target == "pptx":
        return pdf_to_pptx(source, dest)
    if target == "png":
        return pdf_to_images(source, dest, "PNG")
    if target == "jpeg":
        return pdf_to_images(source, dest, "JPEG")
    raise ValueError(f"Unsupported export target: {target}")


def pdf_pages_text(path: Path) -> List[str]:
    import pypdfium2 as pdfium

    pages: List[str] = []
    document = pdfium.PdfDocument(str(path))
    try:
        for page in document:
            textpage = page.get_textpage()
            try:
                chunk = textpage.get_text_bounded() or textpage.get_text_range() or ""
            finally:
                textpage.close()
            pages.append(chunk.replace("\r", "\n").strip())
    finally:
        document.close()
    combined = "\n\n".join(part for part in pages if part)
    if _text_is_thin(combined):
        ocr_text = _ocr_pdf(path)
        if ocr_text.strip():
            parts = [part.strip() for part in re.split(r"\n\s*\n", ocr_text) if part.strip()]
            return parts or [ocr_text.strip()]
    return pages or [""]


def pdf_to_docx(source: Path, dest: Path) -> int:
    pages = pdf_pages_text(source)
    document = Document()
    document.core_properties.title = source.stem
    style = document.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)
    for index, page in enumerate(pages):
        if index:
            document.add_page_break()
        lines = [line.strip() for line in page.splitlines()]
        if not any(lines):
            document.add_paragraph("")
            continue
        first = True
        for line in lines:
            if not line:
                continue
            if first and len(line.split()) <= 12 and not line.endswith((".", "?", "!")):
                document.add_heading(line, level=1)
            else:
                document.add_paragraph(line)
            first = False
    dest.parent.mkdir(parents=True, exist_ok=True)
    document.save(str(dest))
    return max(len(pages), 1)


def pdf_to_txt(source: Path, dest: Path) -> int:
    pages = pdf_pages_text(source)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text("\n\n".join(pages).strip() + "\n", encoding="utf-8")
    return max(len(pages), 1)


def pdf_to_rtf(source: Path, dest: Path) -> int:
    pages = pdf_pages_text(source)
    chunks = []
    for index, page in enumerate(pages):
        if index:
            chunks.append(r"\page")
        for line in page.splitlines():
            chunks.append(_rtf_escape(line) + r"\par")
    body = "\n".join(chunks) or r"\par"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(rf"{{\rtf1\ansi\deff0 {body}}}", encoding="utf-8")
    return max(len(pages), 1)


def pdf_to_html(source: Path, dest: Path) -> int:
    pages = pdf_pages_text(source)
    articles = []
    for index, page in enumerate(pages, 1):
        paragraphs = "".join(f"<p>{escape(line)}</p>" for line in page.splitlines() if line.strip())
        articles.append(f'<section data-page="{index}">{paragraphs or "<p></p>"}</section>')
    html = (
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
        f"<title>{escape(source.stem)}</title></head><body>"
        + "".join(articles)
        + "</body></html>\n"
    )
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(html, encoding="utf-8")
    return max(len(pages), 1)


def pdf_to_xlsx(source: Path, dest: Path) -> int:
    pages = pdf_pages_text(source)
    workbook = Workbook()
    for index, page in enumerate(pages):
        sheet = workbook.active if index == 0 else workbook.create_sheet()
        sheet.title = f"Page {index + 1}"[:31]
        lines = [line.strip() for line in page.splitlines() if line.strip()] or [""]
        for line in lines:
            sheet.append(_split_row(line))
    dest.parent.mkdir(parents=True, exist_ok=True)
    workbook.save(str(dest))
    return max(len(pages), 1)


def pdf_to_pptx(source: Path, dest: Path) -> int:
    from pptx import Presentation
    from pptx.util import Emu

    images = _render_pages(source, scale=1.6)
    presentation = Presentation()
    blank = presentation.slide_layouts[6]
    first = images[0].convert("RGB")
    presentation.slide_width = Emu(int(first.size[0] * 914400 / 96))
    presentation.slide_height = Emu(int(first.size[1] * 914400 / 96))
    for image in images:
        rgb = image.convert("RGB")
        slide = presentation.slides.add_slide(blank)
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=88)
        buf.seek(0)
        slide.shapes.add_picture(buf, 0, 0, width=presentation.slide_width, height=presentation.slide_height)
    dest.parent.mkdir(parents=True, exist_ok=True)
    presentation.save(str(dest))
    return max(len(images), 1)


def pdf_to_images(source: Path, dest: Path, fmt: str) -> int:
    images = _render_pages(source, scale=2.0)
    dest.parent.mkdir(parents=True, exist_ok=True)
    suffix = ".png" if fmt == "PNG" else ".jpg"
    if dest.suffix.lower() == ".zip":
        with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as archive:
            for index, image in enumerate(images, 1):
                buf = io.BytesIO()
                image.convert("RGB").save(buf, format=fmt, quality=92)
                archive.writestr(f"page-{index:03d}{suffix}", buf.getvalue())
        return len(images)
    images[0].convert("RGB").save(dest, format=fmt, quality=92)
    return 1


def _render_pages(path: Path, scale: float = 2.0) -> List[Image.Image]:
    import pypdfium2 as pdfium

    pdf = pdfium.PdfDocument(str(path))
    images: List[Image.Image] = []
    try:
        for index in range(len(pdf)):
            page = pdf[index]
            bitmap = page.render(scale=scale)
            images.append(bitmap.to_pil())
    finally:
        pdf.close()
    if not images:
        raise ValueError("PDF has no pages to export")
    return images


def _ocr_pdf(path: Path) -> str:
    try:
        from .ocr import run_ocr

        text, _, _, _ = run_ocr(path)
        return text or ""
    except Exception as exc:
        logger.warning("OCR fallback for PDF export failed: %s", exc)
        return ""


def _text_is_thin(text: str) -> bool:
    words = re.findall(r"[A-Za-z0-9]+", text or "")
    return len(words) < 8


def _rtf_escape(value: str) -> str:
    return value.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")


def _split_row(line: str) -> List[str]:
    if "\t" in line:
        return [part.strip() for part in line.split("\t")]
    parts = re.split(r"\s{2,}", line)
    return parts if len(parts) > 1 else [line]
