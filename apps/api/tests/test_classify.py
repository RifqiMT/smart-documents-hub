from app.services.classify import classify_and_extract
from app.services.extract import build_extracted_document, parse_key_values
from app.services.exemplars import EXAMPLES, exemplar_coverage
from app.models import DocumentCategory


def test_professional_invoice_extracts_key_components():
    text = """
    TAX INVOICE
    Acme Supplies Pte Ltd
    12 Marina Boulevard
    Singapore 018982
    GST No: 201234567M
    Email: ap@acme.com
    Phone: +65 6123 4567

    Bill To:
    Contoso Ltd
    88 Market Street
    Singapore 048948

    Ship To:
    Contoso Warehouse
    1 Harbourfront Ave

    Invoice No: INV-1042
    Invoice Date: 12 Mar 2026
    Due Date: 26 Mar 2026
    PO Number: PO-7788
    Payment Terms: Net 14

    Description                  Qty    Unit Price    Amount
    A4 paper, case               10     40.00         400.00
    Consulting services          12     150.00        1,800.00

    Subtotal                                  2,200.00
    GST 9%                                      198.00
    Shipping                                     25.00
    Amount Due SGD 2,423.00

    Bank: DBS Bank
    Account Name: Acme Supplies Pte Ltd
    Account No: 072-123456-7
    SWIFT: DBSSSGSG
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.INVOICE
    assert result.fields.get("vendor") == "Acme Supplies Pte Ltd"
    assert result.fields.get("invoice_number") == "INV-1042"
    assert result.fields.get("invoice_date") == "12 Mar 2026"
    assert result.fields.get("due_date") == "26 Mar 2026"
    assert result.fields.get("bill_to") == "Contoso Ltd"
    assert "Market Street" in str(result.fields.get("bill_to_address", ""))
    assert result.fields.get("ship_to") == "Contoso Warehouse"
    assert result.fields.get("po_number") == "PO-7788"
    assert "Net 14" in str(result.fields.get("payment_terms", ""))
    assert result.fields.get("currency") == "SGD"
    assert "2200" in str(result.fields.get("subtotal", "")).replace(",", "").replace(".", "")
    assert result.fields.get("tax_rate") == "9%"
    assert "198" in str(result.fields.get("tax", ""))
    assert "25" in str(result.fields.get("shipping", ""))
    total = str(result.fields.get("total", "")).replace(",", "")
    assert "2423" in total
    assert result.fields.get("tax_id") == "201234567M"
    assert result.fields.get("email") == "ap@acme.com"
    assert "DBS" in str(result.fields.get("bank_name", ""))
    assert result.fields.get("swift") == "DBSSSGSG"
    descriptions = [item.get("description", "") for item in result.line_items]
    assert any("A4 paper" in item for item in descriptions)
    assert any("Consulting" in item for item in descriptions)
    paper = next(item for item in result.line_items if "A4 paper" in item.get("description", ""))
    assert paper.get("quantity") == "10"
    assert "400" in str(paper.get("amount", "")).replace(",", "")
    payload = _json(result)
    assert payload["type"] == "Invoice"
    assert payload["information"]["Invoice number"] == "INV-1042"
    assert payload["information"]["Vendor"] == "Acme Supplies Pte Ltd"
    assert "2423" in str(payload["information"]["Total"]).replace(",", "")
    assert payload["line_items"]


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
    assert "Anna" in str(result.fields.get("full_name", ""))
    assert result.fields.get("passport_number", "").startswith("L898902C3")
    assert result.fields.get("nationality") == "UTO"
    assert result.fields.get("sex") == "female"
    assert "mrz" in result.fields


def test_id_card_nric_is_not_a_passport():
    text = """
    NATIONAL IDENTITY CARD
    Name: Tan Wei Ming
    NRIC: S1234567A
    Date of birth: 12 Mar 1990
    Nationality: Singaporean
    Address: 1 Orchard Road
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.ID_CARD
    assert result.fields.get("id_number") == "S1234567A"
    assert result.fields.get("full_name") == "Tan Wei Ming"
    payload = _json(result)
    assert payload["type"] == "Id Card"
    assert payload["information"]["ID number"] == "S1234567A"


def test_driving_licence_is_id_card():
    text = """
    DRIVING LICENCE
    Name: Priya Mehta
    Licence no: S7654321B
    Date of birth: 04 Apr 1991
    Class: 3
    Date of expiry: 04 Apr 2031
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.ID_CARD
    assert result.fields.get("full_name") == "Priya Mehta"
    assert "S7654321B" in str(result.fields.get("id_number", ""))
    assert str(result.fields.get("license_class", "")).startswith("3")


def test_bank_statement_transactions():
    text = """
    BANK STATEMENT
    Northwind Bank
    Account holder: Contoso Ltd
    Account number: 123456789
    IBAN: GB33BUKB20201555555555
    Opening balance: 1,000.00
    02 Jan 2026  Salary deposit           2,500.00
    05 Jan 2026  Office rent               -800.00
    Closing balance: 2,700.00
    01 Jan 2026
    31 Jan 2026
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.BANK_STATEMENT
    assert result.fields.get("account_holder") == "Contoso Ltd"
    assert result.fields.get("opening_balance")
    descriptions = " ".join(item.get("description", "") for item in result.line_items)
    assert "Salary" in descriptions
    assert "rent" in descriptions.lower()


def test_receipt_line_items_and_change():
    text = """
    RECEIPT
    Harbour Cafe
    Receipt No: R-4412
    Date: 12 Mar 2026
    Latte                     6.50
    Blueberry muffin          4.00
    Subtotal                 10.50
    GST                       0.74
    Total                   $12.50
    Paid by Visa
    Change due                0.00
    Thank you for shopping
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.RECEIPT
    assert result.fields.get("merchant") == "Harbour Cafe"
    assert result.fields.get("receipt_number") == "R-4412"
    assert result.fields.get("payment_method")
    assert "0.00" in str(result.fields.get("change_due", "")) or result.fields.get("change_due")
    descriptions = [item.get("description", "") for item in result.line_items]
    assert any("Latte" in item for item in descriptions)


def test_contract_parties_and_law():
    text = """
    SERVICE AGREEMENT
    This agreement is made between Acme Supplies Pte Ltd and Contoso Ltd.
    Hereinafter the parties agree as follows.
    Effective date: 01 Apr 2026
    Governing law: Singapore
    Term: 12 months
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.CONTRACT
    parties = result.fields.get("parties") or []
    joined = " ".join(parties) if isinstance(parties, list) else str(parties)
    assert "Acme" in joined and "Contoso" in joined
    assert "Singapore" in str(result.fields.get("governing_law", ""))
    assert result.fields.get("effective_date") == "01 Apr 2026"


def test_training_extracts_instructor():
    text = """
    Workshop agenda
    Title: Safety briefing
    Module: Fire drills
    Audience: Warehouse staff
    Instructor: Priya Mehta
    Duration: 90 minutes
    Date: 12 Mar 2026
    Email: safety@example.com
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.TRAINING_MATERIAL
    assert result.fields.get("instructor") == "Priya Mehta"
    assert "Fire drills" in str(result.fields.get("module", ""))


def test_medical_extracts_medication():
    text = """
    CLINIC NOTE
    Patient: Jane Doe
    Clinic: Riverside Medical
    Date: 12 Mar 2026
    Diagnosis: annual checkup
    Medication: none
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.MEDICAL
    assert result.fields.get("medication") == "none"


def test_mail_extracts_cc():
    text = """
    From: alex@contoso.example
    To: sam@fabrikam.example
    Cc: legal@fabrikam.example
    Subject: Project update
    Date: 12 Mar 2026
    Dear Sam,
    Please find the notes attached.
    Kind regards
    Alex
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.MAIL
    assert "legal@fabrikam.example" in str(result.fields.get("cc", ""))


def test_business_card_name_and_title():
    text = """
    Ada Lovelace
    Engineering Director
    Analytical Engines Ltd
    ada@analytical.example
    +44 20 7946 0958
    www.analytical.example
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.BUSINESS_CARD
    assert "Ada" in str(result.fields.get("full_name", ""))
    assert "Director" in str(result.fields.get("title") or result.fields.get("job_title") or "")
    assert result.fields.get("company") == "Analytical Engines Ltd"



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
    assert result.category == DocumentCategory.PRINTED_DATA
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
    assert payload["type"] in {"Other", "Printed Data"}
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


def test_non_invoice_documents_are_not_forced_to_invoice():
    quote = """
    QUOTATION
    Quote No: Q-8821
    Bill To: Contoso Ltd
    Valid until: 30 Apr 2026
    Consulting services    12    150.00    1,800.00
    Amount: USD 1,800.00
    """
    contract = """
    SERVICE AGREEMENT
    This contract is made between the parties.
    Hereinafter Acme shall provide services.
    Payment terms: Net 30
    Bill to the registered office.
    """
    report = """
    Quarterly operations report
    Executive summary
    Revenue grew 12% year on year.
    Appendix A lists the regional figures.
    """
    letter = """
    From: alex@contoso.example
    To: sam@fabrikam.example
    Subject: Follow up
    Dear Sam,
    Kindly settle the amount due when you can.
    Kind regards
    Alex
    """
    purchase_order = """
    PURCHASE ORDER
    PO Number: PO-7788
    Bill To: Contoso Ltd
    Ship To: Warehouse 1
    A4 paper, case    10    40.00    400.00
    """
    invoice_mention = """
    From: alex@contoso.example
    To: sam@fabrikam.example
    Subject: About last week's invoice
    Dear Sam,
    Please ignore the invoice mention in this note.
    Kind regards
    Alex
    """
    for text in (quote, contract, report, letter, purchase_order, invoice_mention):
        result = classify_and_extract(text)
        assert result.category != DocumentCategory.INVOICE, (result.category, text[:80])
        payload = _json(result)
        assert payload["type"] != "Invoice"
        assert payload.get("recognized_text") or payload.get("information")


def test_commercial_invoice_still_classifies():
    text = """
    COMMERCIAL INVOICE
    Invoice No: INV-3301
    Invoice Date: 01 Apr 2026
    Due Date: 15 Apr 2026
    Bill To: Fabrikam GmbH
    Amount Due EUR 880.00
    """
    result = classify_and_extract(text)
    assert result.category == DocumentCategory.INVOICE
    assert result.fields.get("invoice_number") == "INV-3301"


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


def test_gold_examples_classify_as_their_type():
    for category, samples in EXAMPLES.items():
        for sample in samples:
            result = classify_and_extract(sample)
            assert result.category.value == category, (category, result.category, sample[:80])


def test_mentions_are_not_the_document_type():
    passport_mail = """
    From: hr@contoso.example
    To: priya@contoso.example
    Subject: Travel
    Dear Priya,
    Please attach a copy of your passport and send it by Friday.
    Kind regards
    HR
    """
    nric_job = """
    Warehouse associate
    About the opportunity
    We are hiring full-time staff.
    Responsibilities
    - Bring NRIC to the interview
    Apply now
    """
    visa_letter = """
    Dear Sir,
    I will pay by Visa on arrival.
    Kind regards
    Sam
    """
    workshop_mail = """
    From: lila@contoso.example
    To: team@contoso.example
    Subject: Friday workshop
    Dear team,
    The training is optional this week.
    Best regards
    Lila
    """
    cases = (
        (passport_mail, DocumentCategory.MAIL, DocumentCategory.PASSPORT),
        (nric_job, DocumentCategory.PRINTED_DATA, DocumentCategory.ID_CARD),
        (visa_letter, None, DocumentCategory.RECEIPT),
        (workshop_mail, DocumentCategory.MAIL, DocumentCategory.TRAINING_MATERIAL),
    )
    for text, expected, forbidden in cases:
        result = classify_and_extract(text)
        assert result.category != forbidden, (result.category, forbidden, text[:60])
        if expected is not None:
            assert result.category == expected, (result.category, expected, text[:60])


def test_exemplar_coverage_ranks_the_matching_type():
    sample = EXAMPLES[DocumentCategory.INVOICE.value][0]
    invoice = exemplar_coverage(sample, DocumentCategory.INVOICE.value)
    receipt = exemplar_coverage(sample, DocumentCategory.RECEIPT.value)
    assert invoice > receipt
    assert invoice >= 0.2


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
