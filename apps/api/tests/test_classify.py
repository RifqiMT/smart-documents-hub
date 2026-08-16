from app.services.classify import classify_and_extract
from app.services.extract import build_extracted_document, parse_key_values
from app.models import DocumentCategory


def test_invoice_classification():
    text = """
    TAX INVOICE
    Acme Supplies Pte Ltd
    Invoice No: INV-1042
    Invoice Date: 12 Mar 2026
    Due Date: 26 Mar 2026
    Bill To: Contoso Ltd
    Subtotal 1,000.00
    VAT 90.00
    Amount Due USD 1,090.00
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.INVOICE
    assert result.fields.get("invoice_number") == "INV-1042"
    assert result.fields.get("due_date") == "26 Mar 2026"
    assert result.fields.get("vendor") == "Acme Supplies Pte Ltd"
    assert result.completeness > 0
    assert any(item["type"] == "amount" for item in result.entities)
    assert any(item["label"].lower().startswith("invoice") for item in result.key_values)


def test_passport_mrz():
    text = """
    PASSPORT
    P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<
    L898902C36UTO7408122F1204159ZE184226B<<<<<10
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.PASSPORT
    assert "mrz" in result.fields or "full_name" in result.fields


def test_extracted_json_is_readable():
    text = """
    TAX INVOICE
    Invoice No: INV-1042
    Invoice Date: 12 Mar 2026
    Amount Due: USD 1,090.00
    Email: ap@acme.com
    """
    result = classify_and_extract(text)
    payload = build_extracted_document(
        document_id="doc-1",
        filename="invoice.png",
        category=result.category,
        category_confidence=result.category_confidence,
        category_scores=result.category_scores,
        language="en",
        confidence=0.9,
        completeness=result.completeness,
        page_count=1,
        word_count=result.fields and 20 or 20,
        fields=result.fields,
        entities=result.entities,
        key_values=result.key_values,
        line_items=result.line_items,
        text=result.text,
    )
    assert payload["schema"] == "smartdocs.extraction.v2"
    assert payload["type"] == "Invoice"
    assert payload["information"]["Invoice number"] == "INV-1042"
    assert payload["information"]["Total"] == "USD 1,090.00"
    assert payload["information"]["Email"] == "ap@acme.com"
    assert "INV-1042" in payload["summary"]
    assert "fields" not in payload
    assert "INV-1042" in payload["recognized_text"]
    assert payload["file"]["ocr_confidence"] == "90%"
    assert payload["file"]["completeness"] == "100%"
    assert result.completeness == 1.0


def test_flattened_ocr_blob_still_extracts_fields():
    text = (
        "TAX INVOICE Acme Supplies Pte Ltd Invoice No: INV-1042 "
        "Invoice Date: 12 Mar 2026 Due Date: 26 Mar 2026 "
        "Bill To: Contoso Ltd Amount Due: USD 1,090.00 Email: ap@acme.com"
    )
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.INVOICE
    assert result.fields.get("invoice_number") == "INV-1042"
    assert result.fields.get("invoice_date") == "12 Mar 2026"
    assert result.fields.get("due_date") == "26 Mar 2026"
    assert "1090" in str(result.fields.get("total", "")).replace(",", "")
    assert "Invoice Date" not in str(result.fields.get("invoice_number", ""))
    assert result.fields.get("vendor") == "Acme Supplies Pte Ltd"


def test_key_value_label_on_next_line():
    text = "Invoice Number\nINV-7788\nTotal\n$42.00"
    pairs = parse_key_values(text)
    values = {item["field"]: item["value"] for item in pairs if item.get("field")}
    assert values.get("invoice_number") == "INV-7788"
    assert values.get("total") == "$42.00"


def test_tax_invoice_code_without_label():
    result = classify_and_extract("Page 1 TAX INVOICE INV-2044")
    assert result.category == DocumentCategory.INVOICE
    assert result.fields.get("invoice_number") == "INV-2044"


def test_job_posting_is_not_an_invoice():
    text = """
    Product Manager - Business Automation
    Berlin, Germany
    About the opportunity
    We are on the lookout for a Product Manager to join our Enterprise Technology Services team.
    Email: inclusion@deliveryhero.com
    """
    result = classify_and_extract(text)
    assert result.category != DocumentCategory.INVOICE
    assert result.fields.get("invoice_number") is None
    assert result.fields.get("email") == "inclusion@deliveryhero.com"


def test_word_per_line_ocr_is_stitched():
    text = "\n".join(
        [
            "Invoice",
            "No",
            "INV-8899",
            "Invoice",
            "Date",
            "12 Mar 2026",
            "Amount",
            "Due",
            "USD 50.00",
        ]
    )
    result = classify_and_extract(text)
    assert result.fields.get("invoice_number") == "INV-8899"
    payload = build_extracted_document(
        document_id="d",
        filename="scan.png",
        category=result.category,
        category_confidence=0.8,
        category_scores=result.category_scores,
        language="en",
        confidence=0.8,
        completeness=result.completeness,
        page_count=1,
        word_count=12,
        fields=result.fields,
        entities=result.entities,
        key_values=result.key_values,
        line_items=result.line_items,
        text=result.text,
    )
    assert payload["information"]["Invoice number"] == "INV-8899"


def test_business_card_extraction():
    text = """
    Ada Lovelace
    Engineering Director
    Analytical Engines Ltd
    ada@analytical.example
    +44 20 7946 0958
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.BUSINESS_CARD
    assert result.fields.get("email") == "ada@analytical.example"
    assert result.fields.get("phone")
    payload = _json(result)
    assert payload["information"]["Email"] == "ada@analytical.example"
    assert payload["type"] != "Invoice"


def test_bank_statement_extraction():
    text = """
    BANK STATEMENT
    Northwind Bank
    Account number: 123456789
    IBAN: GB33BUKB20201555555555
    Opening balance: 1,000.00
    Closing balance: 1,250.00
    01 Jan 2026
    31 Jan 2026
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.BANK_STATEMENT
    assert result.fields.get("account_number") == "123456789"
    assert result.fields.get("iban")
    payload = _json(result)
    assert payload["information"]["Account number"] == "123456789"


def test_receipt_extraction():
    text = """
    RECEIPT
    Harbour Cafe
    Date: 12 Mar 2026
    Total: $12.50
    Paid by Visa
    Thank you for shopping
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.RECEIPT
    assert "12.50" in str(result.fields.get("total", ""))
    payload = _json(result)
    assert payload["type"] == "Receipt"


def test_mail_extraction():
    text = """
    From: alex@contoso.example
    To: sam@fabrikam.example
    Subject: Project update
    Dear Sam,
    Please find the notes attached.
    Kind regards
    Alex
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.MAIL
    assert result.fields.get("subject") == "Project update"
    payload = _json(result)
    assert payload["information"]["Subject"] == "Project update"


def test_medical_extraction():
    text = """
    CLINIC NOTE
    Patient: Jane Doe
    Clinic: Riverside Medical
    Date: 12 Mar 2026
    Diagnosis: annual checkup
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.MEDICAL
    assert result.fields.get("patient") == "Jane Doe"
    payload = _json(result)
    assert payload["information"]["Patient"] == "Jane Doe"
    assert payload["information"]["Diagnosis"] == "annual checkup"


def test_full_document_is_documented_in_json():
    text = """
    Product Manager - Business Automation
    Berlin, Germany
    About the opportunity
    We are on the lookout for a Product Manager to join our Enterprise Technology Services team.
    Responsibilities
    - Define and own the product roadmap
    - Partner with engineering and design
    Address:
    1 Orchard Road
    Singapore 238823
    Email: inclusion@deliveryhero.com
    Backup: talent@deliveryhero.com
    """
    result = classify_and_extract(text)
    payload = _json(result)
    info = " ".join(str(value) for value in payload["information"].values())
    assert "inclusion@deliveryhero.com" in info
    assert payload["information"]["Location"] == "Berlin, Germany"
    assert "1 Orchard Road" in payload["information"]["Address"]
    assert "Singapore" in payload["information"]["Address"]
    headings = " ".join(item["heading"] for item in payload.get("contents", []))
    assert "About the opportunity" in headings
    section_text = " ".join(item.get("text", "") for item in payload.get("contents", []))
    assert "Product Manager to join our Enterprise" in section_text
    list_headings = " ".join(item["heading"] for item in payload.get("lists", []))
    assert "Responsibilities" in list_headings
    emails = payload["contacts"]["emails"]
    assert "inclusion@deliveryhero.com" in emails
    assert "talent@deliveryhero.com" in emails
    assert "recognized_text" in payload
    assert "Berlin" in payload["recognized_text"]
    assert payload["file"]["completeness"] == "100%"


def test_unlabeled_text_is_still_extracted():
    text = """
    ACME CORP
    Est. 1998
    ISO 9001 certified
    Visitors sign in at Gate 4
    - Bring photo ID
    - Wait for escort
    """
    payload = _json(classify_and_extract(text))
    blob = " ".join(
        [
            " ".join(str(value) for value in payload.get("information", {}).values()),
            " ".join(item.get("text", "") for item in payload.get("contents", [])),
            " ".join(item for item in payload.get("unlabeled", [])),
            " ".join(
                " ".join(item.get("items", [])) for item in payload.get("lists", [])
            ),
            payload.get("recognized_text", ""),
        ]
    )
    assert "Est. 1998" in blob or "1998" in blob
    assert "ISO 9001" in blob
    assert "Gate 4" in blob
    assert "photo ID" in blob
    unlabeled = " ".join(payload.get("unlabeled") or [])
    assert "ISO 9001" in unlabeled or "Gate 4" in unlabeled or "Est. 1998" in unlabeled


def test_generic_labeled_document_is_extracted():
    text = """
    Workshop agenda
    Title: Safety briefing
    Module: Fire drills
    Audience: Warehouse staff
    Date: 12 Mar 2026
    Email: safety@example.com
    """
    result = classify_and_extract(text)
    assert result.category != DocumentCategory.INVOICE
    payload = _json(result)
    assert payload["information"]["Email"] == "safety@example.com"
    assert "Fire drills" in " ".join(str(value) for value in payload["information"].values())


def _json(result):
    return build_extracted_document(
        document_id="doc",
        filename="scan.png",
        category=result.category,
        category_confidence=result.category_confidence,
        category_scores=result.category_scores,
        language="en",
        confidence=0.9,
        completeness=result.completeness,
        page_count=1,
        word_count=40,
        fields=result.fields,
        entities=result.entities,
        key_values=result.key_values,
        line_items=result.line_items,
        text=result.text,
    )
