from __future__ import annotations

from pathlib import Path
from typing import Tuple

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

FONT_REGULAR = "Helvetica"
FONT_BOLD = "Helvetica-Bold"
FONT_ITALIC = "Helvetica-Oblique"
_REGISTERED = False

_CANDIDATES = [
    # macOS
    (
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial Italic.ttf",
    ),
    (
        "/Library/Fonts/Arial.ttf",
        "/Library/Fonts/Arial Bold.ttf",
        "/Library/Fonts/Arial Italic.ttf",
    ),
    # Docker / Linux (fonts-liberation)
    (
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Italic.ttf",
    ),
    (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf",
    ),
]


def page_fonts() -> Tuple[str, str, str]:
    global FONT_REGULAR, FONT_BOLD, FONT_ITALIC, _REGISTERED
    if _REGISTERED:
        return FONT_REGULAR, FONT_BOLD, FONT_ITALIC
    _REGISTERED = True
    for regular, bold, italic in _CANDIDATES:
        if Path(regular).exists() and Path(bold).exists():
            try:
                pdfmetrics.registerFont(TTFont("SDH-Regular", regular))
                pdfmetrics.registerFont(TTFont("SDH-Bold", bold))
                italic_path = italic if Path(italic).exists() else regular
                pdfmetrics.registerFont(TTFont("SDH-Italic", italic_path))
                FONT_REGULAR, FONT_BOLD, FONT_ITALIC = "SDH-Regular", "SDH-Bold", "SDH-Italic"
                pdfmetrics.registerFontFamily(
                    "SDH", normal="SDH-Regular", bold="SDH-Bold", italic="SDH-Italic", boldItalic="SDH-Bold"
                )
                return FONT_REGULAR, FONT_BOLD, FONT_ITALIC
            except Exception:
                continue
    return FONT_REGULAR, FONT_BOLD, FONT_ITALIC
