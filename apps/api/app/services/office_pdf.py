"""Python fallbacks that render Office-like files to PDF when LibreOffice is not installed."""

from __future__ import annotations

import io
import re
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

from PIL import Image, ImageOps
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch, mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import (
    Frame,
    Image as FlowableImage,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfgen import canvas as pdfcanvas

from .docx_numbering import (
    NumberingEngine,
    heading_level,
    iter_body_blocks,
    iter_runs,
    paragraph_plain_text,
    run_text,
    toc_kind,
)
from .fonts import page_fonts


A4_W, A4_H = A4
CONTENT_MARGIN = 18


def _escape(text: str) -> str:
    return (
        (text or "")
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\n", "<br/>")
    )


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


def _image_bytes(img: Image.Image, prefer_png: bool) -> io.BytesIO:
    buf = io.BytesIO()
    rgb = _to_rgb(img)
    if prefer_png:
        rgb.save(buf, format="PNG", optimize=True)
    else:
        rgb.save(buf, format="JPEG", quality=92, optimize=True)
    buf.seek(0)
    return buf


def flowable_from_blob(blob: bytes, max_width: float, max_height: Optional[float] = None) -> FlowableImage:
    img = Image.open(io.BytesIO(blob))
    img = ImageOps.exif_transpose(img)
    width_px, height_px = img.size
    dpi = (img.info.get("dpi") or (96, 96))[0] or 96
    width = width_px * 72.0 / dpi
    height = height_px * 72.0 / dpi
    scale = max_width / width if width > max_width else 1.0
    if max_height and height * scale > max_height:
        scale = max_height / height
    buf = _image_bytes(img, prefer_png=img.format == "PNG")
    return FlowableImage(buf, width=width * scale, height=height * scale, kind="proportional")


class SdhDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable) -> None:
        level = getattr(flowable, "outline_level", None)
        text = getattr(flowable, "outline_text", None)
        if not level or not text:
            return
        key = f"h-{self.page}-{level}-{abs(hash(text)) % 10_000_000}"
        try:
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(text[:120], key, level=max(0, level - 1), closed=False)
        except Exception:
            pass
        self.notify("TOCEntry", (level - 1, text, self.page))


def build_pdf(
    dest: Path,
    story: list,
    pagesize=A4,
    margins: Optional[Tuple[float, float, float, float]] = None,
    use_toc: bool = False,
) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    left, right, top, bottom = margins or (0.75 * inch, 0.75 * inch, 0.75 * inch, 0.75 * inch)
    doc = SdhDocTemplate(
        str(dest),
        pagesize=pagesize,
        leftMargin=left,
        rightMargin=right,
        topMargin=top,
        bottomMargin=bottom,
        title=dest.stem,
        author="Smart Documents Hub",
    )
    if use_toc:
        doc.multiBuild(story)
    else:
        doc.build(story)


def docx_to_pdf(source: Path, dest: Path) -> None:
    from docx import Document
    from docx.table import Table as DocxTable
    from docx.text.paragraph import Paragraph as DocxParagraph

    document = Document(str(source))
    section = document.sections[0] if document.sections else None
    if section and section.page_width and section.page_height:
        pagesize = (float(section.page_width.pt), float(section.page_height.pt))
        margins = (
            float(section.left_margin.pt) if section.left_margin else 0.75 * inch,
            float(section.right_margin.pt) if section.right_margin else 0.75 * inch,
            float(section.top_margin.pt) if section.top_margin else 0.75 * inch,
            float(section.bottom_margin.pt) if section.bottom_margin else 0.75 * inch,
        )
    else:
        pagesize = A4
        margins = None
    content_width = pagesize[0] - (margins[0] + margins[1] if margins else 1.5 * inch)

    styles = _word_styles()
    numbering = NumberingEngine(document)
    story: list = []
    toc_inserted = False
    use_toc = False

    for kind, node in iter_body_blocks(document.element.body):
        if kind == "tbl":
            table = DocxTable(node, document)
            flow = _docx_table(table, styles, content_width)
            if flow is not None:
                story.append(flow)
                story.append(Spacer(1, 10))
            continue
        paragraph = DocxParagraph(node, document)
        toc_type, toc_level = toc_kind(paragraph)
        if toc_type == "heading":
            heading = Paragraph(_escape(paragraph_plain_text(paragraph) or "Table of Contents"), styles["TOCHeading"])
            story.append(heading)
            if not toc_inserted:
                story.append(_make_toc(styles))
                toc_inserted = True
                use_toc = True
            continue
        if toc_type == "entry":
            if not toc_inserted:
                story.append(Paragraph("Table of Contents", styles["TOCHeading"]))
                story.append(_make_toc(styles))
                toc_inserted = True
                use_toc = True
            continue
        story.extend(
            _paragraph_flowables(paragraph, document, styles, content_width, numbering)
        )

    if not story:
        story.append(Paragraph(_escape(source.stem), styles["Normal"]))
    build_pdf(dest, story, pagesize=pagesize, margins=margins, use_toc=use_toc)


def _make_toc(styles: Dict[str, ParagraphStyle]) -> TableOfContents:
    toc = TableOfContents()
    toc.dotsMinLevel = 0
    toc.levelStyles = [
        ParagraphStyle(
            "SDHTOC1",
            parent=styles["Normal"],
            fontName=styles["Heading1"].fontName,
            fontSize=11,
            leading=16,
            leftIndent=12,
            firstLineIndent=-12,
            spaceBefore=6,
            spaceAfter=2,
        ),
        ParagraphStyle(
            "SDHTOC2",
            parent=styles["Normal"],
            fontSize=10,
            leading=14,
            leftIndent=28,
            firstLineIndent=-12,
            spaceBefore=2,
            spaceAfter=1,
        ),
        ParagraphStyle(
            "SDHTOC3",
            parent=styles["Normal"],
            fontSize=10,
            leading=14,
            leftIndent=44,
            firstLineIndent=-12,
            textColor=colors.HexColor("#333333"),
        ),
    ]
    return toc


def _word_styles() -> Dict[str, ParagraphStyle]:
    regular, bold, italic = page_fonts()
    base = dict(fontName=regular, textColor=colors.HexColor("#111111"), leading=15)
    return {
        "Normal": ParagraphStyle("WordNormal", fontSize=11, spaceAfter=8, alignment=TA_LEFT, **base),
        "Title": ParagraphStyle(
            "WordTitle", fontName=bold, fontSize=26, leading=30, spaceAfter=10, alignment=TA_CENTER, textColor=colors.HexColor("#111111")
        ),
        "Subtitle": ParagraphStyle(
            "WordSubtitle", fontName=italic, fontSize=14, leading=18, spaceAfter=16, alignment=TA_CENTER, textColor=colors.HexColor("#444444")
        ),
        "Heading1": ParagraphStyle(
            "WordH1", fontName=bold, fontSize=18, leading=22, spaceBefore=18, spaceAfter=8,
            textColor=colors.HexColor("#1A1714"), keepWithNext=True,
        ),
        "Heading2": ParagraphStyle(
            "WordH2", fontName=bold, fontSize=14, leading=18, spaceBefore=14, spaceAfter=6,
            textColor=colors.HexColor("#1A1714"), keepWithNext=True,
        ),
        "Heading3": ParagraphStyle(
            "WordH3", fontName=bold, fontSize=12, leading=16, spaceBefore=10, spaceAfter=4,
            textColor=colors.HexColor("#1A1714"), keepWithNext=True,
        ),
        "Heading4": ParagraphStyle(
            "WordH4", fontName=bold, fontSize=11, leading=14, spaceBefore=8, spaceAfter=3,
            textColor=colors.HexColor("#333333"), keepWithNext=True,
        ),
        "Heading5": ParagraphStyle(
            "WordH5", fontName=italic, fontSize=11, leading=14, spaceBefore=8, spaceAfter=3,
            textColor=colors.HexColor("#333333"), keepWithNext=True,
        ),
        "Heading6": ParagraphStyle(
            "WordH6", fontName=italic, fontSize=10, leading=13, spaceBefore=6, spaceAfter=3,
            textColor=colors.HexColor("#555555"), keepWithNext=True,
        ),
        "TOCHeading": ParagraphStyle(
            "WordTOCHead", fontName=bold, fontSize=18, leading=22, spaceBefore=6, spaceAfter=10,
            textColor=colors.HexColor("#1A1714"),
        ),
        "List": ParagraphStyle("WordList", fontSize=11, spaceAfter=3, spaceBefore=1, **base),
        "Quote": ParagraphStyle(
            "WordQuote", fontName=italic, fontSize=11, leftIndent=18, textColor=colors.HexColor("#444444"), spaceAfter=8, borderPadding=4
        ),
        "Cell": ParagraphStyle("WordCell", fontName=regular, fontSize=9, leading=12, textColor=colors.HexColor("#111111")),
    }


def _style_for_paragraph(paragraph, styles: Dict[str, ParagraphStyle]) -> ParagraphStyle:
    level = heading_level(paragraph)
    if level:
        key = f"Heading{min(level, 6)}"
        return styles.get(key, styles["Heading3"])
    name = (paragraph.style.name or "Normal") if paragraph.style is not None else "Normal"
    lowered = name.lower()
    if lowered == "title":
        return styles["Title"]
    if "subtitle" in lowered:
        return styles["Subtitle"]
    if "quote" in lowered:
        return styles["Quote"]
    if "list" in lowered:
        return styles["List"]
    return styles["Normal"]


def _align(paragraph, style: ParagraphStyle) -> ParagraphStyle:
    from docx.enum.text import WD_ALIGN_PARAGRAPH

    mapping = {
        WD_ALIGN_PARAGRAPH.CENTER: TA_CENTER,
        WD_ALIGN_PARAGRAPH.RIGHT: TA_RIGHT,
        WD_ALIGN_PARAGRAPH.JUSTIFY: TA_JUSTIFY,
        WD_ALIGN_PARAGRAPH.LEFT: TA_LEFT,
    }
    try:
        alignment = paragraph.alignment
    except Exception:
        alignment = None
    if alignment in mapping and mapping[alignment] != style.alignment:
        return ParagraphStyle(style.name + "-align", parent=style, alignment=mapping[alignment])
    return style


def _paragraph_flowables(paragraph, document, styles, content_width: float, numbering: NumberingEngine) -> list:
    items = []
    html, has_text, page_break, marker = _paragraph_html(paragraph, numbering)
    if page_break:
        items.append(PageBreak())
    images = _embedded_images(paragraph, document)
    for blob in images:
        try:
            items.append(flowable_from_blob(blob, max_width=content_width * 0.95, max_height=A4_H * 0.7))
            items.append(Spacer(1, 8))
        except Exception:
            continue
    if has_text:
        style = _align(paragraph, _style_for_paragraph(paragraph, styles))
        if marker is not None:
            left = marker.left_pt if marker.left_pt else 18 + marker.ilvl * 18
            if left > 96:
                left = 22 + marker.ilvl * 16
            left = min(content_width * 0.45, max(14, left))
            hanging = min(left, max(10, marker.hanging_pt or 14))
            style = ParagraphStyle(
                f"{style.name}-list-{marker.ilvl}",
                parent=style,
                leftIndent=left,
                bulletIndent=max(0, left - hanging),
                firstLineIndent=0,
                spaceAfter=3,
                spaceBefore=1,
                bulletFontName=style.fontName,
                bulletFontSize=style.fontSize,
                leading=style.leading,
            )
            html = f"<bullet>{_escape(marker.label)}</bullet>{html}"
        flowable = Paragraph(html, style)
        level = heading_level(paragraph)
        if level:
            flowable.outline_level = level
            flowable.outline_text = paragraph_plain_text(paragraph)
        items.append(flowable)
    elif not images and not page_break:
        items.append(Spacer(1, 6))
    return items


def _paragraph_html(paragraph, numbering: NumberingEngine):
    marker = numbering.marker_for(paragraph)
    parts = []
    page_break = False
    for run in iter_runs(paragraph):
        text, broke = run_text(run)
        page_break = page_break or broke
        text = _escape(text.replace("\t", " "))
        if not text:
            continue
        if run.font.size is not None:
            try:
                text = f'<font size="{max(7, min(28, int(run.font.size.pt)))}">{text}</font>'
            except Exception:
                pass
        try:
            rgb = run.font.color.rgb if run.font.color is not None else None
            if rgb is not None:
                text = f'<font color="#{rgb}">{text}</font>'
        except Exception:
            pass
        if run.bold:
            text = f"<b>{text}</b>"
        if run.italic:
            text = f"<i>{text}</i>"
        if run.underline:
            text = f"<u>{text}</u>"
        parts.append(text)
    body = "".join(parts).strip()
    if not body and marker is None:
        return "", False, page_break, None
    return body, True, page_break, marker


def _embedded_images(paragraph, document) -> List[bytes]:
    blobs: List[bytes] = []
    blip = "{http://schemas.openxmlformats.org/drawingml/2006/main}blip"
    embed_attr = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed"
    for node in paragraph._element.iter(blip):
        rel_id = node.get(embed_attr)
        if not rel_id:
            continue
        try:
            part = paragraph.part.related_parts[rel_id]
            blobs.append(part.blob)
        except Exception:
            try:
                part = document.part.related_parts[rel_id]
                blobs.append(part.blob)
            except Exception:
                continue
    return blobs


def _docx_table(table, styles, content_width: float) -> Optional[Table]:
    _regular, bold, _italic = page_fonts()
    data = []
    for row in table.rows:
        cells = []
        seen = set()
        for cell in row.cells:
            if id(cell._tc) in seen:
                continue
            seen.add(id(cell._tc))
            text = "<br/>".join(_escape(p.text) for p in cell.paragraphs if p.text.strip()) or "&nbsp;"
            cells.append(Paragraph(text, styles["Cell"]))
        if cells:
            data.append(cells)
    if not data:
        return None
    cols = max(len(row) for row in data)
    for row in data:
        while len(row) < cols:
            row.append(Paragraph("&nbsp;", styles["Cell"]))
    col_w = content_width / cols
    flow = Table(data, colWidths=[col_w] * cols, repeatRows=1)
    flow.setStyle(
        TableStyle(
            [
                ("FONTNAME", (0, 0), (-1, 0), bold),
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F3F0EA")),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#C9C1B4")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return flow


def spreadsheet_to_pdf(source: Path, dest: Path) -> None:
    from openpyxl import load_workbook

    ext = source.suffix.lower()
    regular, bold, _italic = page_fonts()
    cell_style = ParagraphStyle("xls-cell", fontName=regular, fontSize=8, leading=10)
    header_style = ParagraphStyle("xls-head", fontName=bold, fontSize=8, leading=10)

    sheets: List[Tuple[str, List[List[str]]]] = []
    if ext == ".csv":
        import csv

        with source.open(newline="", encoding="utf-8", errors="replace") as handle:
            rows = [list(row) for row in csv.reader(handle)]
        sheets.append((source.stem, _trim_grid(rows)))
        pagesize = A4
    else:
        wb = load_workbook(str(source), data_only=True, read_only=False)
        pagesize = A4
        for sheet in wb.worksheets:
            rows = []
            for index, row in enumerate(sheet.iter_rows()):
                if index >= 400:
                    break
                rows.append([_excel_cell_text(cell) for cell in row])
            grid = _trim_grid(rows)
            if grid:
                sheets.append((sheet.title, grid))
            if (sheet.page_setup.orientation or "").lower() == "landscape" or (grid and len(grid[0]) > 8):
                pagesize = landscape(A4)
        wb.close()

    story: list = []
    for index, (title, grid) in enumerate(sheets):
        if index:
            story.append(PageBreak())
        if len(sheets) > 1:
            story.append(
                Paragraph(
                    _escape(title),
                    ParagraphStyle("sheet-title", fontName=bold, fontSize=12, spaceAfter=8),
                )
            )
        story.append(_excel_table(grid, cell_style, header_style, pagesize))
    if not story:
        story.append(Paragraph(_escape(source.stem), cell_style))
    margins = (0.45 * inch, 0.45 * inch, 0.5 * inch, 0.5 * inch)
    build_pdf(dest, story, pagesize=pagesize, margins=margins)


def _excel_cell_text(cell) -> str:
    value = cell.value
    if value is None:
        return ""
    from datetime import datetime, date, time

    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d %H:%M") if value.time() != time.min else value.strftime("%Y-%m-%d")
    if isinstance(value, date):
        return value.strftime("%Y-%m-%d")
    number_format = (cell.number_format or "").lower()
    if isinstance(value, float):
        if "0.00" in number_format or "%" in number_format:
            if "%" in number_format:
                return f"{value:.1%}"
            return f"{value:,.2f}"
        if value.is_integer():
            return str(int(value))
        return f"{value:g}"
    if isinstance(value, int):
        return f"{value:,}" if "0" in number_format else str(value)
    return str(value)


def _trim_grid(rows: List[List[str]]) -> List[List[str]]:
    while rows and not any(str(cell).strip() for cell in rows[-1]):
        rows.pop()
    if not rows:
        return []
    max_col = 0
    for row in rows:
        for index, cell in enumerate(row):
            if str(cell).strip():
                max_col = max(max_col, index + 1)
    trimmed = [row[:max_col] for row in rows if any(str(cell).strip() for cell in row[:max_col])]
    return trimmed[:400]


def _excel_table(grid: List[List[str]], cell_style, header_style, pagesize) -> Table:
    _regular, bold, _italic = page_fonts()
    cols = max(len(row) for row in grid)
    avail = pagesize[0] - 0.9 * inch
    col_w = avail / cols
    data = []
    for r_index, row in enumerate(grid):
        padded = list(row) + [""] * (cols - len(row))
        style = header_style if r_index == 0 else cell_style
        data.append([Paragraph(_escape(str(cell)) or "&nbsp;", style) for cell in padded])
    table = Table(data, colWidths=[col_w] * cols, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEEEEE")),
                ("FONTNAME", (0, 0), (-1, 0), bold),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#B0B0B0")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("ALIGN", (0, 0), (-1, -1), "LEFT"),
            ]
        )
    )
    return table


def pptx_to_pdf(source: Path, dest: Path) -> None:
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    prs = Presentation(str(source))
    slide_w = float(prs.slide_width.pt)
    slide_h = float(prs.slide_height.pt)
    dest.parent.mkdir(parents=True, exist_ok=True)
    c = pdfcanvas.Canvas(str(dest), pagesize=(slide_w, slide_h))
    c.setTitle(source.stem)
    regular, bold, italic = page_fonts()

    for slide in prs.slides:
        c.setFillColor(_slide_background(slide))
        c.rect(0, 0, slide_w, slide_h, fill=1, stroke=0)
        for shape in slide.shapes:
            try:
                _render_shape(c, shape, slide_w, slide_h, regular, bold, italic)
            except Exception:
                continue
        c.showPage()
    c.save()


def _slide_background(slide):
    try:
        fill = slide.background.fill
        rgb = fill.fore_color.rgb
        return colors.HexColor(f"#{rgb}")
    except Exception:
        return colors.white


def _render_shape(c, shape, slide_w, slide_h, regular, bold, italic) -> None:
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    x = float(shape.left.pt)
    y_top = float(shape.top.pt)
    w = float(shape.width.pt)
    h = float(shape.height.pt)
    y = slide_h - y_top - h

    if shape.shape_type == MSO_SHAPE_TYPE.PICTURE:
        blob = shape.image.blob
        img = Image.open(io.BytesIO(blob))
        img = ImageOps.exif_transpose(img)
        buf = _image_bytes(img, prefer_png=True)
        c.drawImage(ImageReader(buf), x, y, width=w, height=h, preserveAspectRatio=True, mask="auto", anchor="c")
        return

    if not getattr(shape, "has_text_frame", False):
        return

    html_parts = []
    for para in shape.text_frame.paragraphs:
        runs = []
        for run in para.runs:
            piece = _escape(run.text)
            if not piece:
                continue
            try:
                if run.font.bold:
                    piece = f"<b>{piece}</b>"
                if run.font.italic:
                    piece = f"<i>{piece}</i>"
            except Exception:
                pass
            runs.append(piece)
        line = "".join(runs).strip()
        if line:
            html_parts.append(line)
    if not html_parts:
        return

    size = 16
    try:
        if shape.text_frame.paragraphs and shape.text_frame.paragraphs[0].font.size:
            size = max(9, min(36, int(shape.text_frame.paragraphs[0].font.size.pt)))
        elif shape.text_frame.paragraphs[0].runs:
            run_size = shape.text_frame.paragraphs[0].runs[0].font.size
            if run_size:
                size = max(9, min(36, int(run_size.pt)))
    except Exception:
        pass

    align = TA_LEFT
    try:
        from pptx.enum.text import PP_ALIGN

        mapping = {PP_ALIGN.CENTER: TA_CENTER, PP_ALIGN.RIGHT: TA_RIGHT, PP_ALIGN.JUSTIFY: TA_JUSTIFY}
        align = mapping.get(shape.text_frame.paragraphs[0].alignment, TA_LEFT)
    except Exception:
        pass

    style = ParagraphStyle(
        "slide-text",
        fontName=regular,
        fontSize=size,
        leading=size * 1.25,
        alignment=align,
        textColor=colors.HexColor("#111111"),
    )
    frame = Frame(x, y, max(w, 12), max(h, 12), leftPadding=6, rightPadding=6, topPadding=4, bottomPadding=4, showBoundary=0)
    story = [Paragraph("<br/>".join(html_parts), style)]
    frame.addFromList(story, c)


def text_to_pdf(source: Path, dest: Path) -> None:
    regular, _bold, _italic = page_fonts()
    raw = source.read_bytes()
    text = raw.decode("utf-8", errors="replace")
    if source.suffix.lower() == ".rtf":
        text = _strip_rtf(text)
    style = ParagraphStyle(
        "pre",
        fontName=regular,
        fontSize=10,
        leading=13,
        spaceAfter=2,
    )
    story = [Paragraph(_escape(line) or "&nbsp;", style) for line in text.splitlines() or [""]]
    build_pdf(dest, story)


def _strip_rtf(text: str) -> str:
    text = re.sub(r"\\'[0-9a-fA-F]{2}", " ", text)
    text = re.sub(r"\\[a-zA-Z]+-?\d* ?", "", text)
    text = text.replace("{", "").replace("}", "")
    return text
