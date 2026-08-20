"""Versioned gold examples for document-type scoring. Deterministic — not an ML drop-in.

Each category has canonical layouts. Incoming OCR text is compared with the
distinctive token signature of those examples. Weak keyword hits that do not
resemble the gold set are dropped so the type is not invented.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from functools import lru_cache
from typing import Dict, List, Tuple

from ..models import DocumentCategory

STOP = {
    "the", "and", "for", "with", "this", "that", "from", "your", "our", "are",
    "was", "were", "have", "has", "not", "but", "you", "all", "any", "can",
    "will", "may", "per", "jan", "feb", "mar", "apr", "may", "jun", "jul",
    "aug", "sep", "oct", "nov", "dec", "pte", "ltd", "inc", "com", "www",
}

TOKEN = re.compile(r"[a-z][a-z0-9]{2,}")

# Canonical layouts — fictional operators, used only as type fingerprints.
EXAMPLES: Dict[str, List[str]] = {
    DocumentCategory.INVOICE.value: [
        """
        TAX INVOICE
        Northwind Supplies Pte Ltd
        GST No: 201111111M
        Bill To: Contoso Ltd
        Invoice No: INV-8801
        Invoice Date: 02 Apr 2026
        Due Date: 16 Apr 2026
        PO Number: PO-2201
        Payment Terms: Net 14
        Description    Qty    Unit Price    Amount
        Copy paper     8      40.00         320.00
        Subtotal 320.00
        GST 9% 28.80
        Amount Due SGD 348.80
        """,
        """
        COMMERCIAL INVOICE
        Invoice No: INV-4408
        Invoice Date: 08 May 2026
        Due Date: 22 May 2026
        Bill To: Fabrikam GmbH
        Subtotal 800.00
        VAT 72.00
        Amount Due EUR 872.00
        """,
    ],
    DocumentCategory.PASSPORT.value: [
        """
        PASSPORT
        Type: P
        Issuing state: UTO
        Surname: ERIKSSON
        Given names: ANNA MARIA
        Nationality: UTO
        Date of birth: 12 Aug 1974
        Sex: F
        Date of expiry: 15 Apr 2012
        Passport No: L898902C3
        P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<
        L898902C36UTO7408122F1204159ZE184226B<<<<<10
        """,
        """
        REPUBLIC PASSPORT
        Surname: TAN
        Given names: WEI MING
        Nationality: SGP
        Date of birth: 04 Apr 1991
        Date of expiry: 04 Apr 2031
        Passport number: K1122334
        P<SGPTAN<<WEI<MING<<<<<<<<<<<<<<<<<<<<<<<<<<
        K11223344SGP9104048M3104048<<<<<<<<<<<<<<<02
        """,
    ],
    DocumentCategory.ID_CARD.value: [
        """
        NATIONAL IDENTITY CARD
        Name: Tan Wei Ming
        NRIC: S1234567A
        Date of birth: 12 Mar 1990
        Nationality: Singaporean
        Address: 1 Orchard Road
        """,
        """
        DRIVING LICENCE
        Name: Priya Mehta
        Licence no: S7654321B
        Date of birth: 04 Apr 1991
        Class: 3
        Date of expiry: 04 Apr 2031
        """,
    ],
    DocumentCategory.BANK_STATEMENT.value: [
        """
        BANK STATEMENT
        Northwind Bank
        Account holder: Contoso Ltd
        Account number: 123456789
        IBAN: GB33BUKB20201555555555
        Opening balance: 1,000.00
        02 Jan 2026  Salary deposit           2,500.00
        Closing balance: 3,500.00
        Statement period 01 Jan 2026 — 31 Jan 2026
        """,
        """
        STATEMENT OF ACCOUNT
        Account name: Ada Lovelace
        IBAN: DE44500105175407324931
        Opening balance 210.00
        Brought forward 210.00
        Closing balance 188.40
        """,
    ],
    DocumentCategory.RECEIPT.value: [
        """
        RECEIPT
        Harbour Cafe
        Receipt No: R-4412
        Date: 12 Mar 2026
        Latte                     6.50
        Subtotal                 6.50
        GST                       0.46
        Total                   $6.96
        Paid by Visa
        Change due                0.00
        Thank you for shopping
        """,
        """
        SALES RECEIPT
        Corner Mart
        Cashier: Lane 2
        POS 14
        Bread 2.10
        Total $2.10
        Tender cash
        Thank you for your purchase
        """,
    ],
    DocumentCategory.BUSINESS_CARD.value: [
        """
        Ada Lovelace
        Engineering Director
        Analytical Engines Ltd
        ada@analytical.example
        +44 20 7946 0958
        www.analytical.example
        """,
        """
        Priya Mehta
        Principal Consultant
        Contoso Pte Ltd
        priya.mehta@contoso.example
        Mobile +65 8123 4567
        LinkedIn priya-mehta
        """,
    ],
    DocumentCategory.MAIL.value: [
        """
        From: alex@contoso.example
        To: sam@fabrikam.example
        Cc: legal@fabrikam.example
        Subject: Project update
        Date: 12 Mar 2026
        Dear Sam,
        Please find the notes attached.
        Kind regards
        Alex
        """,
        """
        From: ops@northwind.example
        To: ap@contoso.example
        Subject: Follow up
        Dear Sam,
        Kindly send the signed copy when you can.
        Yours faithfully
        Operations
        """,
    ],
    DocumentCategory.TRAINING_MATERIAL.value: [
        """
        Workshop agenda
        Title: Safety briefing
        Module: Fire drills
        Audience: Warehouse staff
        Instructor: Priya Mehta
        Duration: 90 minutes
        Learning objectives
        Identify exits and muster points.
        """,
        """
        Lesson plan
        Course: Onboarding
        Module 2
        Audience: New hires
        Training material for facilitators
        """,
    ],
    DocumentCategory.CONTRACT.value: [
        """
        SERVICE AGREEMENT
        This agreement is made between Acme Supplies Pte Ltd and Contoso Ltd.
        Hereinafter the parties agree as follows.
        Effective date: 01 Apr 2026
        Governing law: Singapore
        Term: 12 months
        In witness whereof the parties have executed this contract.
        """,
        """
        MASTER SERVICES AGREEMENT
        This contract is made between the parties.
        Now therefore the parties agree.
        Governing law: England
        """,
    ],
    DocumentCategory.MEDICAL.value: [
        """
        CLINIC NOTE
        Patient: Jane Doe
        Clinic: Riverside Medical
        Date: 12 Mar 2026
        Chief complaint: cough
        Diagnosis: annual checkup
        Medication: none
        """,
        """
        MEDICAL RECORD
        Patient name: Tan Wei Ming
        Physician: Dr Lim
        Hospital: City General
        Blood pressure: 120/80
        Prescription: rest
        """,
    ],
    DocumentCategory.PRINTED_DATA.value: [
        """
        Product Manager - Business Automation
        Berlin, Germany
        About the opportunity
        We are on the lookout for a Product Manager to join our team.
        Responsibilities
        - Define and own the product roadmap
        Email: jobs@example.com
        """,
        """
        QUOTATION
        Quote No: Q-8821
        Bill To: Contoso Ltd
        Valid until: 30 Apr 2026
        Consulting services    12    150.00    1,800.00
        Amount: USD 1,800.00
        """,
        """
        PURCHASE ORDER
        PO Number: PO-7788
        Bill To: Contoso Ltd
        Ship To: Warehouse 1
        A4 paper, case    10    40.00    400.00
        """,
    ],
}

LIKE_CONFIRM = 0.12
MIN_CLAIM = 3.0


def tokenize(text: str) -> List[str]:
    return [token for token in TOKEN.findall((text or "").lower()) if token not in STOP]


@lru_cache(maxsize=1)
def _signatures() -> Tuple[Dict[str, set], Dict[str, float]]:
    category_bags: Dict[str, Counter] = {}
    document_frequency: Counter = Counter()
    for category, samples in EXAMPLES.items():
        bag: Counter = Counter()
        for sample in samples:
            bag.update(set(tokenize(sample)))
        category_bags[category] = bag
        for word in bag:
            document_frequency[word] += 1
    categories = max(len(category_bags), 1)
    idf = {word: math.log(1.0 + categories / count) for word, count in document_frequency.items()}
    signatures: Dict[str, set] = {}
    for category, bag in category_bags.items():
        signatures[category] = {
            word
            for word, count in bag.items()
            if document_frequency[word] <= 4 or count >= len(EXAMPLES[category])
        }
    return signatures, idf


def exemplar_coverage(text: str, category: str) -> float:
    """Share of a type's gold-example signature present in `text` (IDF-weighted, 0–1)."""
    signatures, idf = _signatures()
    signature = signatures.get(category) or set()
    if not signature:
        return 0.0
    present = set(tokenize(text)) & signature
    weight = sum(idf.get(word, 0.0) for word in signature) or 1.0
    hit = sum(idf.get(word, 0.0) for word in present)
    return round(min(hit / weight, 1.0), 4)


def exemplar_scores(text: str) -> Dict[str, float]:
    return {name: exemplar_coverage(text, name) for name in EXAMPLES}


def confirm_cue(category: str, cue: float, likeness: float) -> float:
    """Keep structural cues; drop weak keyword hits that do not look like the gold examples."""
    if cue <= 0:
        return 0.0
    if cue >= 4:
        return cue + 2.0 * likeness
    if likeness >= LIKE_CONFIRM:
        return cue + 3.0 * likeness
    return 0.0
