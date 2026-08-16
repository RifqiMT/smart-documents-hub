"""OCR engines: native PDF text, Tesseract, or RapidOCR. Returns text, confidence, page count, provider."""

from __future__ import annotations

import logging
import re
import shutil
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image, ImageOps

from ..config import get_settings
from .conversion import convert_path_to_pdf, pdf_page_count, render_pdf_pages
from .formats import IMAGE_EXTENSIONS, PDF_EXTENSIONS, normalize_ext

logger = logging.getLogger(__name__)

_rapidocr = None
_rapidocr_failed = False


def run_ocr(source: Path) -> Tuple[str, float, int, str]:
    """Return raw_text, confidence (0-1), page_count, provider name."""
    ext = normalize_ext(source.name)
    tmp: Optional[Path] = None
    work = source
    try:
        if ext not in IMAGE_EXTENSIONS and ext not in PDF_EXTENSIONS:
            tmp = source.with_suffix(".ocr.pdf")
            convert_path_to_pdf(source, tmp)
            work = tmp
            ext = ".pdf"

        if ext in PDF_EXTENSIONS:
            native = extract_pdf_text(work)
            pages = max(pdf_page_count(work), 1)
            if text_is_usable(native):
                return native.strip(), 0.99, pages, "pdf-text"

        images = _to_images(work if ext in PDF_EXTENSIONS else source, scale=3.0 if ext in PDF_EXTENSIONS else 2.0)
        if not images:
            if ext in PDF_EXTENSIONS and (native := extract_pdf_text(work)).strip():
                return native.strip(), 0.6, max(pdf_page_count(work), 1), "pdf-text"
            raise ValueError("Could not render any pages for OCR")

        provider = _pick_provider()
        texts: List[str] = []
        confidences: List[float] = []
        for image in images:
            text, conf = _ocr_image(image, provider)
            texts.append(text)
            confidences.append(conf)
            image.close()

        combined = "\n\n".join(part.strip() for part in texts if part.strip()).strip()
        avg_conf = sum(confidences) / len(confidences) if confidences else 0.0
        if ext in PDF_EXTENSIONS:
            native = extract_pdf_text(work)
            if text_quality(native) > text_quality(combined):
                return native.strip(), max(avg_conf, 0.85), max(pdf_page_count(work), 1), "pdf-text"
        if not combined:
            raise ValueError("OCR produced no text")
        return combined, round(avg_conf, 4), len(images), provider
    finally:
        if tmp is not None and tmp.exists() and tmp != source:
            tmp.unlink(missing_ok=True)


def extract_pdf_text(path: Path) -> str:
    try:
        import pypdfium2 as pdfium

        document = pdfium.PdfDocument(str(path))
        parts: List[str] = []
        try:
            for page in document:
                textpage = page.get_textpage()
                try:
                    chunk = textpage.get_text_bounded() or textpage.get_text_range() or ""
                finally:
                    textpage.close()
                parts.append(chunk.replace("\r", "\n"))
        finally:
            document.close()
        return "\n\n".join(part.strip() for part in parts if part and part.strip())
    except Exception as exc:
        logger.warning("pdfium text extract failed: %s", exc)
        try:
            from pypdf import PdfReader

            return "\n\n".join((page.extract_text() or "").strip() for page in PdfReader(str(path)).pages)
        except Exception:
            return ""


def text_quality(text: str) -> float:
    words = [word for word in re.findall(r"\S+", text or "") if word]
    if len(words) < 8:
        return 0.0
    letters = sum(sum(char.isalpha() for char in word) for word in words)
    if letters < 20:
        return 0.0
    avg = sum(len(word) for word in words) / len(words)
    spaces = (text or "").count(" ") + (text or "").count("\n")
    score = min(len(words) / 40.0, 1.0)
    if avg > 16:
        score *= 0.15
    if spaces < len(words) * 0.35:
        score *= 0.2
    return score


def text_is_usable(text: str) -> bool:
    return text_quality(text) >= 0.35


def _to_images(source: Path, scale: float = 2.0) -> List[Image.Image]:
    ext = normalize_ext(source.name)
    if ext in IMAGE_EXTENSIONS:
        img = Image.open(source)
        return [_prepare_ocr_image(img)]
    if ext in PDF_EXTENSIONS:
        return [_prepare_ocr_image(image) for image in render_pdf_pages(source, scale=scale)]
    tmp = source.with_suffix(".ocr.pdf")
    convert_path_to_pdf(source, tmp)
    try:
        return [_prepare_ocr_image(image) for image in render_pdf_pages(tmp, scale=scale)]
    finally:
        if tmp.exists() and tmp != source:
            tmp.unlink(missing_ok=True)


def _prepare_ocr_image(image: Image.Image) -> Image.Image:
    image = ImageOps.exif_transpose(image).convert("RGB")
    width, height = image.size
    shortest = min(width, height)
    if shortest < 1100:
        factor = 1100 / max(shortest, 1)
        image = image.resize((int(width * factor), int(height * factor)), Image.Resampling.LANCZOS)
    return ImageOps.autocontrast(image)


def _pick_provider() -> str:
    settings = get_settings()
    requested = (settings.ocr_provider or "auto").lower()
    has_tesseract = shutil.which("tesseract") is not None
    if requested == "tesseract" and has_tesseract:
        return "tesseract"
    if requested == "rapidocr":
        return "rapidocr"
    if requested == "auto":
        return "tesseract" if has_tesseract else "rapidocr"
    return requested


def _ocr_image(image: Image.Image, provider: str) -> Tuple[str, float]:
    image = _prepare_ocr_image(image)
    if provider == "tesseract":
        try:
            return _tesseract(image)
        except Exception as exc:
            logger.warning("Tesseract failed, falling back to RapidOCR: %s", exc)
    return _rapid(image)


def _tesseract(image: Image.Image) -> Tuple[str, float]:
    import pytesseract
    from pytesseract import Output

    settings = get_settings()
    data: Dict = pytesseract.image_to_data(
        image, lang=settings.ocr_languages, output_type=Output.DICT
    )
    return reconstruct_tesseract_text(data)


def reconstruct_tesseract_text(data: Dict) -> Tuple[str, float]:
    """Keep Tesseract words on their original lines so labels stay next to values."""
    texts = data.get("text") or []
    n = len(texts)
    grouped: Dict[Tuple[int, int, int], List[Tuple[int, str]]] = {}
    confs: List[float] = []
    for index in range(n):
        word = str(texts[index] or "").strip()
        if not word:
            continue
        block = int((data.get("block_num") or [0] * n)[index] or 0)
        par = int((data.get("par_num") or [0] * n)[index] or 0)
        line = int((data.get("line_num") or [0] * n)[index] or 0)
        left = int((data.get("left") or [0] * n)[index] or 0)
        grouped.setdefault((block, par, line), []).append((left, word))
        try:
            value = float((data.get("conf") or [-1] * n)[index])
        except (TypeError, ValueError):
            value = -1
        if value >= 0:
            confs.append(value / 100.0)
    if not grouped:
        return "", 0.5
    lines = []
    for key in sorted(grouped):
        words = [word for _, word in sorted(grouped[key], key=lambda item: item[0])]
        lines.append(" ".join(words))
    avg = sum(confs) / len(confs) if confs else 0.5
    return "\n".join(lines).strip(), avg


def _rapid(image: Image.Image) -> Tuple[str, float]:
    engine = _get_rapidocr()
    result, _elapse = engine(image)
    if not result:
        return "", 0.0
    boxes: List[Tuple[object, str, float]] = []
    for item in result:
        if not item:
            continue
        if len(item) >= 3:
            score = 0.55
            try:
                score = float(item[2])
            except (TypeError, ValueError):
                pass
            boxes.append((item[0], str(item[1]), score))
        elif len(item) == 2:
            boxes.append((item[0], str(item[1]), 0.55))
    return reconstruct_box_lines(boxes)


def reconstruct_box_lines(items: List[Tuple[object, str, float]]) -> Tuple[str, float]:
    """Group OCR boxes into reading-order lines using their Y coordinates."""
    rows: List[Dict] = []
    confs: List[float] = []
    for box, text, score in items:
        cleaned = str(text or "").strip()
        if not cleaned:
            continue
        points = _as_points(box)
        ys = [point[1] for point in points] or [0.0]
        xs = [point[0] for point in points] or [0.0]
        rows.append(
            {
                "y": (min(ys) + max(ys)) / 2.0,
                "x": min(xs),
                "h": max(max(ys) - min(ys), 1.0),
                "text": cleaned,
            }
        )
        confs.append(float(score))
    if not rows:
        return "", 0.0
    rows.sort(key=lambda row: (row["y"], row["x"]))
    heights = sorted(row["h"] for row in rows)
    threshold = max(heights[len(heights) // 2] * 0.55, 10.0)
    grouped: List[List[Dict]] = [[rows[0]]]
    for row in rows[1:]:
        current = grouped[-1]
        avg_y = sum(item["y"] for item in current) / len(current)
        if abs(row["y"] - avg_y) <= threshold:
            current.append(row)
        else:
            grouped.append([row])
    lines = []
    for line in grouped:
        line.sort(key=lambda item: item["x"])
        lines.append(" ".join(item["text"] for item in line))
    avg = sum(confs) / len(confs) if confs else 0.55
    return "\n".join(lines).strip(), avg


def _as_points(box: object) -> List[Tuple[float, float]]:
    if hasattr(box, "tolist"):
        box = box.tolist()  # type: ignore[assignment]
    if not isinstance(box, (list, tuple)):
        return []
    points = []
    for item in box:
        if isinstance(item, (list, tuple)) and len(item) >= 2:
            try:
                points.append((float(item[0]), float(item[1])))
            except (TypeError, ValueError):
                continue
    return points


def _get_rapidocr():
    global _rapidocr, _rapidocr_failed
    if _rapidocr is not None:
        return _rapidocr
    if _rapidocr_failed:
        raise RuntimeError("RapidOCR is unavailable")
    try:
        from rapidocr_onnxruntime import RapidOCR

        _rapidocr = RapidOCR()
        return _rapidocr
    except Exception as exc:
        _rapidocr_failed = True
        raise RuntimeError(
            "No OCR engine available. Install Tesseract or the RapidOCR extras."
        ) from exc


def _detect_language(text: str) -> str:
    if len(text.strip()) < 20:
        return "und"
    try:
        from langdetect import detect

        return detect(text)
    except Exception:
        return "en"
