from app.services.ocr import reconstruct_box_lines, reconstruct_tesseract_text, text_is_usable, text_quality


def test_tesseract_keeps_words_on_their_lines():
    data = {
        "text": ["Invoice", "No:", "INV-1042", "Due", "Date:", "26", "Mar", "2026"],
        "block_num": [1, 1, 1, 1, 1, 1, 1, 1],
        "par_num": [1, 1, 1, 1, 1, 1, 1, 1],
        "line_num": [1, 1, 1, 2, 2, 2, 2, 2],
        "left": [10, 80, 140, 10, 50, 110, 150, 200],
        "conf": [90, 88, 92, 91, 90, 89, 90, 93],
    }
    text, conf = reconstruct_tesseract_text(data)
    assert text.splitlines() == ["Invoice No: INV-1042", "Due Date: 26 Mar 2026"]
    assert conf > 0.8


def test_rapidocr_groups_boxes_into_rows():
    items = [
        ([[10, 10], [80, 10], [80, 24], [10, 24]], "Invoice", 0.9),
        ([[90, 12], [130, 12], [130, 24], [90, 24]], "No:", 0.88),
        ([[140, 11], [220, 11], [220, 25], [140, 25]], "INV-1042", 0.95),
        ([[10, 40], [50, 40], [50, 54], [10, 54]], "Total", 0.9),
        ([[60, 41], [140, 41], [140, 55], [60, 55]], "USD 50.00", 0.91),
    ]
    text, conf = reconstruct_box_lines(items)
    assert text.splitlines() == ["Invoice No: INV-1042", "Total USD 50.00"]
    assert conf > 0.8


def test_native_pdf_text_is_preferred_over_glued_ocr():
    native = (
        "Product Manager - Business Automation\nBerlin, Germany\n"
        "About the opportunity\nWe are on the lookout for a Product Manager."
    )
    glued = (
        "ProductManager-BusinessAutomation\nBerlin,Germany\n"
        "Abouttheopportunity\nWeareonthelookoutforaProduct Manager."
    )
    assert text_is_usable(native)
    assert text_quality(native) > text_quality(glued)
