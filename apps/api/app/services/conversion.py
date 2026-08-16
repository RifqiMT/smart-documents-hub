"""Convert images and office files to PDF and export PDF to office or image targets."""

from __future__ import annotations

import io
import logging
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import List, Optional, Sequence

from PIL import Image, ImageOps, ImageSequence
from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas as pdfcanvas

from .formats import IMAGE_EXTENSIONS, OFFICE_EXTENSIONS, PDF_EXTENSIONS, normalize_ext
from .office_pdf import docx_to_pdf, pptx_to_pdf, spreadsheet_to_pdf, text_to_pdf
from .pdf_export import export_pdf

logger = logging.getLogger(__name__)

try:
    from pillow_heif import register_heif_opener

    register_heif_opener()
except Exception:
    pass

Image.MAX_IMAGE_PIXELS = 80_000_000

A4_W, A4_H = A4
PAGE_MARGIN = 16

EXPORT_TARGETS = {
    "pdf": ".pdf",
    "docx": ".docx",
    "txt": ".txt",
    "rtf": ".rtf",
    "html": ".html",
    "xlsx": ".xlsx",
    "pptx": ".pptx",
    "png": ".png",
    "jpeg": ".jpg",
}
TARGET_ALIASES = {
    "jpg": "jpeg",
    "jpeg": "jpeg",
    "tif": "png",
    "tiff": "png",
    "word": "docx",
    "doc": "docx",
    "excel": "xlsx",
    "xls": "xlsx",
    "powerpoint": "pptx",
    "ppt": "pptx",
    "text": "txt",
    "htm": "html",
}
LO_CONVERT_TO = {
    "pdf": "pdf",
    "docx": "docx",
    "txt": "txt:Text",
    "rtf": "rtf",
    "html": "html:HTML",
    "xlsx": "xlsx",
    "pptx": "pptx",
}


def _libreoffice_bin() -> Optional[str]:
    for name in ("soffice", "libreoffice"):
        found = shutil.which(name)
        if found:
            return found
    return None


def pdf_page_count(path: Path) -> int:
    try:
        return len(PdfReader(str(path)).pages)
    except Exception:
        return 1


def _to_rgb(img: Image.Image) -> Image.Image:
    if img.mode == "RGB":
        return img
    if img.mode in ("RGBA", "LA"):
        background = Image.new("RGB", img.size, (255, 255, 255))
        background.paste(img.convert("RGBA"), mask=img.split()[-1])
        return background
    if img.mode == "P":
        return img.convert("RGBA").convert("RGB")
    return img.convert("RGB")


def _iter_frames(path: Path, img: Image.Image):
    ext = normalize_ext(path.name)
    img = ImageOps.exif_transpose(img)
    if ext in {".tif", ".tiff"}:
        for frame in ImageSequence.Iterator(img):
            yield ImageOps.exif_transpose(frame.copy())
    else:
        yield img


def _page_size_for_image(width_px: int, height_px: int):
    ratio = width_px / max(height_px, 1)
    portrait = A4_W / A4_H
    wide = A4_H / A4_W
    if abs(ratio - portrait) / portrait <= 0.12:
        return A4
    if abs(ratio - wide) / wide <= 0.12:
        return landscape(A4)
    if ratio >= 1:
        width = min(A4_H, A4_W * ratio)
        height = width / ratio
        if height > A4_W:
            height = A4_W
            width = height * ratio
        return (width, height)
    height = A4_H
    width = height * ratio
    if width > A4_W:
        width = A4_W
        height = width / ratio
    return (width, height)


def _draw_image_page(c: pdfcanvas.Canvas, img: Image.Image, page) -> None:
    page_w, page_h = page
    c.setFillColorRGB(1, 1, 1)
    c.rect(0, 0, page_w, page_h, fill=1, stroke=0)
    max_w = page_w - 2 * PAGE_MARGIN
    max_h = page_h - 2 * PAGE_MARGIN
    width_px, height_px = img.size
    scale = min(max_w / width_px, max_h / height_px)
    draw_w = width_px * scale
    draw_h = height_px * scale
    x = (page_w - draw_w) / 2
    y = (page_h - draw_h) / 2
    buf = io.BytesIO()
    rgb = _to_rgb(img)
    if img.format == "PNG" and width_px * height_px <= 4_000_000:
        rgb.save(buf, format="PNG", optimize=True)
    else:
        rgb.save(buf, format="JPEG", quality=92, optimize=True)
    buf.seek(0)
    c.drawImage(ImageReader(buf), x, y, width=draw_w, height=draw_h, preserveAspectRatio=True, mask="auto")


def images_to_pdf(paths: Sequence[Path], dest: Path) -> int:
    dest.parent.mkdir(parents=True, exist_ok=True)
    canvas = None
    pages = 0
    for path in paths:
        with Image.open(path) as opened:
            for frame in _iter_frames(path, opened):
                page = _page_size_for_image(*frame.size)
                if canvas is None:
                    canvas = pdfcanvas.Canvas(str(dest), pagesize=page)
                    canvas.setTitle(dest.stem)
                    canvas.setProducer("Smart Documents Hub")
                else:
                    canvas.setPageSize(page)
                _draw_image_page(canvas, frame, page)
                canvas.showPage()
                pages += 1
    if canvas is None:
        raise ValueError("No images to convert")
    canvas.save()
    return pages


def merge_pdfs(paths: Sequence[Path], dest: Path) -> int:
    writer = PdfWriter()
    pages = 0
    for path in paths:
        reader = PdfReader(str(path))
        for page in reader.pages:
            writer.add_page(page)
            pages += 1
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open("wb") as handle:
        writer.write(handle)
    if writer.pages:
        writer.add_metadata({"/Producer": "Smart Documents Hub"})
    return pages


def convert_path_to_pdf(source: Path, dest: Path) -> int:
    ext = normalize_ext(source.name)
    if ext in PDF_EXTENSIONS:
        dest.write_bytes(source.read_bytes())
        return pdf_page_count(dest)
    if ext in IMAGE_EXTENSIONS:
        return images_to_pdf([source], dest)
    if ext in OFFICE_EXTENSIONS:
        return convert_office(source, dest)
    raise ValueError(f"Unsupported file type: {ext or 'unknown'}")


def normalize_target(target: str | None) -> str:
    value = (target or "pdf").strip().lower().lstrip(".")
    value = TARGET_ALIASES.get(value, value)
    if value not in EXPORT_TARGETS:
        raise ValueError(
            f"Unsupported target format '{target}'. Choose one of: {', '.join(sorted(EXPORT_TARGETS))}."
        )
    return value


def export_extension(target: str, pages: int = 1) -> str:
    target = normalize_target(target)
    if target in {"png", "jpeg"} and pages > 1:
        return ".zip"
    return EXPORT_TARGETS[target]


def convert_path_to(source: Path, dest: Path, target: str = "pdf") -> int:
    target = normalize_target(target)
    if target == "pdf":
        return convert_path_to_pdf(source, dest)
    ext = normalize_ext(source.name)
    tmp_pdf: Optional[Path] = None
    pdf_source = source
    try:
        if ext not in PDF_EXTENSIONS:
            tmp_pdf = dest.with_name(f"{dest.stem}.source.pdf")
            convert_path_to_pdf(source, tmp_pdf)
            pdf_source = tmp_pdf
        return convert_pdf_to(pdf_source, dest, target)
    finally:
        if tmp_pdf is not None and tmp_pdf.exists():
            tmp_pdf.unlink(missing_ok=True)


def convert_pdf_to(source: Path, dest: Path, target: str) -> int:
    target = normalize_target(target)
    if target == "pdf":
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(source.read_bytes())
        return pdf_page_count(dest)
    binary = _libreoffice_bin()
    if binary and target in LO_CONVERT_TO:
        try:
            return _convert_with_libreoffice(binary, source, dest, target)
        except Exception as exc:
            logger.warning("LibreOffice export to %s failed: %s", target, exc)
    return export_pdf(source, dest, target)


def convert_office(source: Path, dest: Path) -> int:
    binary = _libreoffice_bin()
    if binary:
        try:
            return _convert_with_libreoffice(binary, source, dest, "pdf")
        except Exception:
            pass
    ext = normalize_ext(source.name)
    if ext == ".docx":
        docx_to_pdf(source, dest)
    elif ext in {".xlsx", ".csv"}:
        spreadsheet_to_pdf(source, dest)
    elif ext == ".pptx":
        pptx_to_pdf(source, dest)
    elif ext in {".txt", ".rtf"}:
        text_to_pdf(source, dest)
    else:
        raise ValueError(
            f"Cannot convert {ext} without LibreOffice. Use Docker or install LibreOffice, "
            "or upload a modern format (.docx, .xlsx, .pptx)."
        )
    return pdf_page_count(dest)


def _convert_with_libreoffice(binary: str, source: Path, dest: Path, target: str = "pdf") -> int:
    target = normalize_target(target)
    convert_to = LO_CONVERT_TO.get(target, target)
    suffix = EXPORT_TARGETS[target]
    with tempfile.TemporaryDirectory() as tmp:
        workdir = Path(tmp)
        work = workdir / f"source{source.suffix.lower() or '.bin'}"
        work.write_bytes(source.read_bytes())
        profile = workdir / "lo-profile"
        profile.mkdir()
        subprocess.run(
            [
                binary,
                "--headless",
                "--norestore",
                "--nolockcheck",
                "--nodefault",
                "--nofirststartwizard",
                f"-env:UserInstallation=file://{profile}",
                "--convert-to",
                convert_to,
                "--outdir",
                str(workdir),
                str(work),
            ],
            check=True,
            timeout=180,
            capture_output=True,
        )
        produced = next((path for path in workdir.glob(f"*{suffix}") if path.is_file()), None)
        if produced is None:
            produced = next((path for path in workdir.iterdir() if path.is_file() and path.suffix), None)
        if produced is None:
            raise RuntimeError(f"LibreOffice did not produce a {suffix} file")
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(produced.read_bytes())
    if dest.suffix.lower() == ".pdf":
        return pdf_page_count(dest)
    return max(pdf_page_count(source) if normalize_ext(source.name) == ".pdf" else 1, 1)


def render_pdf_pages(path: Path, scale: float = 2.0) -> List[Image.Image]:
    import pypdfium2 as pdfium

    pdf = pdfium.PdfDocument(str(path))
    images = []
    try:
        for index in range(len(pdf)):
            page = pdf[index]
            bitmap = page.render(scale=scale)
            images.append(bitmap.to_pil())
    finally:
        pdf.close()
    return images
