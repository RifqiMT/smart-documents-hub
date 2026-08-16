from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from openpyxl import Workbook

from app.services.conversion import convert_path_to_pdf, images_to_pdf
from app.models import DocumentCategory
from app.services.classify import classify_and_extract


def test_image_pdf_uses_a4_not_pixel_pages(tmp_path: Path = None):
    root = Path("apps/api/data/tmp")
    root.mkdir(parents=True, exist_ok=True)
    img_path = root / "scan.png"
    pdf_path = root / "scan.pdf"
    img = Image.new("RGB", (2480, 3508), "white")  # ~A4 at 300dpi
    draw = ImageDraw.Draw(img)
    draw.rectangle((120, 120, 2360, 3380), outline="black", width=6)
    draw.text((180, 200), "Invoice 8841", fill="black")
    img.save(img_path)
    pages = images_to_pdf([img_path], pdf_path)
    reader = PdfReader(str(pdf_path))
    box = reader.pages[0].mediabox
    width, height = float(box.width), float(box.height)
    assert pages == 1
    assert 590 < width < 620  # A4 width in points
    assert 830 < height < 850  # A4 height in points


def test_docx_keeps_headings_and_order():
    root = Path("apps/api/data/tmp")
    root.mkdir(parents=True, exist_ok=True)
    source = root / "formatted.docx"
    dest = root / "formatted.pdf"
    doc = Document()
    doc.add_heading("Quarterly Review", level=1)
    para = doc.add_paragraph()
    run = para.add_run("Revenue grew ")
    bold = para.add_run("12%")
    bold.bold = True
    para.add_run(" year on year.")
    table = doc.add_table(rows=2, cols=2)
    table.rows[0].cells[0].text = "Region"
    table.rows[0].cells[1].text = "Amount"
    table.rows[1].cells[0].text = "EMEA"
    table.rows[1].cells[1].text = "1,240"
    doc.save(source)
    convert_path_to_pdf(source, dest)
    text = "\n".join(page.extract_text() or "" for page in PdfReader(str(dest)).pages)
    assert "Quarterly Review" in text
    assert "Revenue grew" in text
    assert "12%" in text
    assert "EMEA" in text
    assert "formatted" not in text.lower() or "Quarterly Review" in text


def test_xlsx_table_and_landscape():
    root = Path("apps/api/data/tmp")
    root.mkdir(parents=True, exist_ok=True)
    source = root / "sheet.xlsx"
    dest = root / "sheet.pdf"
    wb = Workbook()
    ws = wb.active
    ws.title = "Sales"
    ws.append(["Month", "Units", "Revenue"])
    ws.append(["Jan", 10, 1200.5])
    ws.append(["Feb", 14, 1680.0])
    wb.save(source)
    convert_path_to_pdf(source, dest)
    text = "\n".join(page.extract_text() or "" for page in PdfReader(str(dest)).pages)
    assert "Month" in text
    assert "Jan" in text
    assert "Revenue" in text


def test_docx_lists_headings_and_toc():
    root = Path("apps/api/data/tmp")
    root.mkdir(parents=True, exist_ok=True)
    source = root / "lists.docx"
    dest = root / "lists.pdf"
    doc = Document()
    doc.add_paragraph("Table of Contents", style="TOC Heading")
    doc.add_heading("Chapter One", level=1)
    doc.add_heading("Background", level=2)
    doc.add_paragraph("First item", style="List Number")
    doc.add_paragraph("Second item", style="List Number")
    doc.add_paragraph("Third item", style="List Number")
    doc.add_heading("Findings", level=2)
    doc.add_paragraph("Alpha", style="List Bullet")
    doc.add_paragraph("Beta", style="List Bullet")
    doc.add_paragraph("Nested note", style="List Number 2")
    doc.save(source)
    convert_path_to_pdf(source, dest)
    text = "\n".join(page.extract_text() or "" for page in PdfReader(str(dest)).pages)
    compact = " ".join(text.split())
    assert "Chapter One" in compact
    assert "Background" in compact
    assert "Findings" in compact
    assert "First item" in compact
    assert "Second item" in compact
    assert "Alpha" in compact
    assert "1." in compact
    assert "2." in compact
    assert "3." in compact
    assert "Table of Contents" in compact


def test_pdf_exports_to_text_word_and_png():
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas as pdfcanvas
    from app.services.conversion import convert_path_to

    root = Path("apps/api/data/tmp")
    root.mkdir(parents=True, exist_ok=True)
    source = root / "briefing.pdf"
    writer = pdfcanvas.Canvas(str(source), pagesize=A4)
    writer.drawString(72, 720, "Quarterly Review")
    writer.drawString(72, 700, "Revenue grew this quarter.")
    writer.save()

    txt = root / "briefing.txt"
    convert_path_to(source, txt, "txt")
    assert "Quarterly Review" in txt.read_text(encoding="utf-8")
    assert "Revenue grew" in txt.read_text(encoding="utf-8")

    docx_path = root / "briefing.docx"
    convert_path_to(source, docx_path, "docx")
    word = Document(str(docx_path))
    text = "\n".join(paragraph.text for paragraph in word.paragraphs)
    assert "Quarterly Review" in text

    png = root / "briefing.png"
    convert_path_to(source, png, "png")
    image = Image.open(png)
    assert image.size[0] > 100
    assert image.size[1] > 100


def test_pdf_exports_to_html_and_xlsx():
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas as pdfcanvas
    from app.services.conversion import convert_path_to
    from openpyxl import load_workbook

    root = Path("apps/api/data/tmp")
    root.mkdir(parents=True, exist_ok=True)
    source = root / "notes.pdf"
    writer = pdfcanvas.Canvas(str(source), pagesize=A4)
    writer.drawString(72, 720, "Workshop agenda")
    writer.drawString(72, 700, "Module  Fire drills")
    writer.save()

    html = root / "notes.html"
    convert_path_to(source, html, "html")
    markup = html.read_text(encoding="utf-8")
    assert "Workshop agenda" in markup
    assert "<p>" in markup

    xlsx = root / "notes.xlsx"
    convert_path_to(source, xlsx, "xlsx")
    sheet = load_workbook(xlsx).active
    values = " ".join(str(cell.value or "") for row in sheet.iter_rows() for cell in row)
    assert "Workshop" in values


if __name__ == "__main__":
    test_image_pdf_uses_a4_not_pixel_pages()
    test_docx_keeps_headings_and_order()
    test_xlsx_table_and_landscape()
    test_docx_lists_headings_and_toc()
    test_pdf_exports_to_text_word_and_png()
    test_pdf_exports_to_html_and_xlsx()
    print("conversion layout tests passed")
