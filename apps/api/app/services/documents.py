"""Per-category OCR evidence and field extractors. Assistive — not a legal determination."""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from ..models import DocumentCategory
from .extract import MONEY_RE, clip_field_value, polish_money
from .invoice import invoice_evidence, labeled, money_label
from .exemplars import MIN_CLAIM, confirm_cue, exemplar_scores

MONTH = r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*"
DATE_TOKEN = rf"(?:\d{{1,2}}[/\-.]\d{{1,2}}[/\-.]\d{{2,4}}|\d{{4}}[/\-.]\d{{1,2}}[/\-.]\d{{1,2}}|{MONTH}\.?\s+\d{{1,2}},?\s+\d{{4}}|\d{{1,2}}\s+{MONTH}\.?,?\s+\d{{4}})"
NRIC = re.compile(r"\b([STFGM]\d{7}[A-Z])\b")
PASSPORT_NO = re.compile(r"\b(?:passport\s*(?:no\.?|number|#)\s*[:\-]?\s*)([A-Z0-9]{6,9})\b", re.I)
ID_NO = re.compile(
    r"\b(?:(?:nric|ic|id(?:entification)?|licence|license|ktp|nik)\s*(?:no\.?|number|#)?\s*[:\-]?\s*)([A-Z0-9][A-Z0-9\-/]{5,18})\b",
    re.I,
)
TX_LINE = re.compile(
    rf"^(?P<date>{DATE_TOKEN})\s+(?P<desc>.{{3,80}}?)\s+(?P<amount>[-+]?\s*(?:USD|EUR|GBP|SGD|AUD|CAD|IDR|Rp|\$|€|£)?\s*[\d,]+(?:\.\d{{2}})?)\s*$",
    re.I,
)
RECEIPT_ITEM = re.compile(
    r"^(?P<desc>.{3,60}?)\s+(?P<amount>(?:USD|EUR|GBP|SGD|AUD|CAD|IDR|Rp|\$|€|£)?\s*[\d,]+(?:\.\d{2})?)\s*$",
    re.I,
)
JOB_LIKE = re.compile(
    r"about the opportunity|job description|curriculum vitae|\bresume\b|responsibilities|"
    r"full-time|part-time|we're hiring|we are hiring|apply now|role overview|"
    r"years of experience",
    re.I,
)
ROLE = re.compile(
    r"\b(?:ceo|cto|cfo|coo|founder|director|manager|engineer|consultant|designer|"
    r"analyst|officer|partner|principal|specialist|lead)\b",
    re.I,
)
ORG_HINT = re.compile(
    r"\b(?:ltd|llc|inc|gmbh|pte|corp|limited|plc|llp|company|group|partners|"
    r"studio|labs|holdings|services|bank|clinic|engines|trading)\b",
    re.I,
)
MRZ_TD3 = re.compile(r"P[A-Z<][A-Z]{3}[A-Z0-9<]*<<[A-Z0-9<]{8,}")
ID_HEADING = re.compile(
    r"^(?:national\s+)?(?:identity\s+card|id\s+card|driving\s+licen[cs]e|"
    r"driver(?:'s)?\s+licen[cs]e|passport|nric|kartu tanda penduduk)\b",
    re.I,
)


def evidence_scores(text: str) -> Dict[str, float]:
    """Independent cue scores per category, confirmed against gold examples. Zero means do not propose that type."""
    raw = text or ""
    likeness = exemplar_scores(raw)
    cues: Dict[str, float] = {}

    invoice_score, _ = invoice_evidence(raw)
    if invoice_score:
        cues[DocumentCategory.INVOICE.value] = invoice_score

    checkers = (
        (DocumentCategory.PASSPORT, passport_evidence),
        (DocumentCategory.ID_CARD, id_card_evidence),
        (DocumentCategory.BANK_STATEMENT, bank_statement_evidence),
        (DocumentCategory.RECEIPT, receipt_evidence),
        (DocumentCategory.BUSINESS_CARD, business_card_evidence),
        (DocumentCategory.MAIL, mail_evidence),
        (DocumentCategory.TRAINING_MATERIAL, training_evidence),
        (DocumentCategory.CONTRACT, contract_evidence),
        (DocumentCategory.MEDICAL, medical_evidence),
        (DocumentCategory.PRINTED_DATA, printed_data_evidence),
    )
    for category, checker in checkers:
        amount = checker(raw)
        if amount:
            cues[category.value] = amount

    scores: Dict[str, float] = {}
    for name, amount in cues.items():
        confirmed = confirm_cue(name, amount, likeness.get(name, 0.0))
        if confirmed:
            scores[name] = confirmed

    if scores.get(DocumentCategory.PASSPORT.value, 0) >= 4:
        scores.pop(DocumentCategory.ID_CARD.value, None)
    if scores.get(DocumentCategory.ID_CARD.value, 0) >= 4 and scores.get(DocumentCategory.PASSPORT.value, 0) < 4:
        scores.pop(DocumentCategory.PASSPORT.value, None)
    if scores.get(DocumentCategory.INVOICE.value):
        scores.pop(DocumentCategory.RECEIPT.value, None)
        scores.pop(DocumentCategory.BANK_STATEMENT.value, None)
        scores.pop(DocumentCategory.BUSINESS_CARD.value, None)
    if scores.get(DocumentCategory.BANK_STATEMENT.value, 0) >= 4:
        scores.pop(DocumentCategory.RECEIPT.value, None)
        scores.pop(DocumentCategory.BUSINESS_CARD.value, None)
    if scores.get(DocumentCategory.CONTRACT.value, 0) >= 4:
        scores.pop(DocumentCategory.MAIL.value, None)
        scores.pop(DocumentCategory.BUSINESS_CARD.value, None)
    if scores.get(DocumentCategory.MAIL.value, 0) >= 4:
        scores.pop(DocumentCategory.BUSINESS_CARD.value, None)
        scores.pop(DocumentCategory.PASSPORT.value, None)
        scores.pop(DocumentCategory.ID_CARD.value, None)
    if scores.get(DocumentCategory.MEDICAL.value, 0) >= 4:
        scores.pop(DocumentCategory.BUSINESS_CARD.value, None)
    if scores.get(DocumentCategory.TRAINING_MATERIAL.value, 0) >= 4:
        scores.pop(DocumentCategory.PRINTED_DATA.value, None)
    if JOB_LIKE.search(raw):
        scores.pop(DocumentCategory.BUSINESS_CARD.value, None)
        scores.pop(DocumentCategory.INVOICE.value, None)
        scores.pop(DocumentCategory.ID_CARD.value, None)
        scores.pop(DocumentCategory.PASSPORT.value, None)
        scores.pop(DocumentCategory.RECEIPT.value, None)
        scores.pop(DocumentCategory.MEDICAL.value, None)

    if scores and max(scores.values()) < MIN_CLAIM:
        return {}
    return scores


def extract_typed(category: DocumentCategory, text: str, fields: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    result = dict(fields or {})
    extractors = {
        DocumentCategory.PASSPORT: extract_passport,
        DocumentCategory.BANK_STATEMENT: extract_bank_statement,
        DocumentCategory.RECEIPT: extract_receipt,
        DocumentCategory.BUSINESS_CARD: extract_business_card,
        DocumentCategory.MAIL: extract_mail,
        DocumentCategory.TRAINING_MATERIAL: extract_training,
        DocumentCategory.ID_CARD: extract_id_card,
        DocumentCategory.CONTRACT: extract_contract,
        DocumentCategory.MEDICAL: extract_medical,
        DocumentCategory.PRINTED_DATA: extract_printed,
        DocumentCategory.OTHER: extract_printed,
    }
    extractor = extractors.get(category)
    if extractor:
        result.update(extractor(text, result))
    return {key: value for key, value in result.items() if value not in (None, "", [])}


def typed_line_items(category: DocumentCategory, text: str) -> List[Dict[str, str]]:
    if category == DocumentCategory.BANK_STATEMENT:
        return parse_bank_transactions(text)
    if category == DocumentCategory.RECEIPT:
        return parse_receipt_items(text)
    return []


def passport_evidence(text: str) -> float:
    compact = re.sub(r"\s+", "", text or "").upper()
    lowered = (text or "").lower()
    strong = 0
    if MRZ_TD3.search(compact):
        strong += 2
    mentioned = bool(
        re.search(r"\bpassport\b", lowered)
        and re.search(r"nationality|date of birth|surname|given names|date of expiry", lowered)
    )
    if mentioned and not re.search(
        r"attach|enclosed|copy of (?:your |the )?passport|passport copy|send (?:your |me )?(?:the )?passport",
        lowered,
    ):
        strong += 1
    if strong:
        return float(5 + min(strong, 2))
    return 0.0


def id_card_evidence(text: str) -> float:
    lowered = (text or "").lower()
    strong = 0
    if re.search(r"identity card|national id|national identity|kartu tanda penduduk|\bktp\b", lowered):
        strong += 1
    if re.search(r"driver(?:'s)? licen[cs]e|driving licen[cs]e", lowered):
        strong += 1
    if NRIC.search(text or "") and re.search(
        r"nric|identity|licence|license|national", lowered
    ):
        strong += 1
    if strong:
        return float(4 + min(strong, 2))
    return 0.0


def bank_statement_evidence(text: str) -> float:
    lowered = (text or "").lower()
    strong = 0
    medium = 0
    if re.search(r"bank statement|statement of account|account statement", lowered):
        strong += 1
    if re.search(r"opening balance", lowered) and re.search(r"closing balance", lowered):
        strong += 1
    if re.search(r"\biban\b", lowered) and re.search(r"\b(?:account|acct|bank)\b", lowered):
        medium += 1
    if re.search(r"brought forward|balance carried", lowered):
        medium += 1
    if strong:
        return float(5 + min(strong + medium, 3))
    return float(3) if medium >= 2 else 0.0


def receipt_evidence(text: str) -> float:
    lowered = (text or "").lower()
    if re.search(r"\binvoice\b", lowered) and re.search(r"invoice\s*(?:no|number|#)", lowered):
        return 0.0
    strong = 0
    medium = 0
    if re.search(r"(?:^|\n)\s*(?:tax\s+)?receipt\b", lowered) or re.search(r"\bsales receipt\b", lowered):
        strong += 1
    if re.search(r"thank you for (?:shopping|your (?:purchase|visit))|change due|\bcashier\b|\bpos\b", lowered):
        strong += 1
    if re.search(r"\b(?:paid by|tender)\b", lowered) and len(text or "") < 1800:
        medium += 1
    if strong:
        return float(4 + min(strong + medium, 3))
    return 0.0


def business_card_evidence(text: str) -> float:
    raw = text or ""
    if JOB_LIKE.search(raw) or len(raw) > 1100:
        return 0.0
    if re.search(r"\bdear\b", raw, re.I) and len(raw) > 250:
        return 0.0
    emails = re.findall(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", raw, re.I)
    phones = re.findall(r"(?:(?:\+|00)\d{1,3}[\s\-]?)?(?:\(?\d{2,4}\)?[\s\-]?)?\d{3,4}[\s\-]?\d{3,4}", raw)
    has_role = bool(ROLE.search(raw) or re.search(r"\blinkedin\b|\bmobile\b", raw, re.I))
    if emails and phones and has_role and len(raw) < 800:
        return 5.0
    if emails and phones and len(raw) < 600:
        return 3.0
    return 0.0


def mail_evidence(text: str) -> float:
    lowered = (text or "").lower()
    if re.search(r"hereinafter|the parties|this (?:agreement|contract)\b", lowered):
        return 0.0
    strong = 0
    if re.search(r"(?:^|\n)\s*from\s*:", lowered) and re.search(r"(?:^|\n)\s*to\s*:", lowered):
        strong += 1
    if re.search(r"(?:^|\n)\s*subject\s*:", lowered):
        strong += 1
    if re.search(r"\bdear\b", lowered) and re.search(r"kind regards|best regards|sincerely|yours faithfully", lowered):
        strong += 1
    return float(4 + min(strong, 2)) if strong else 0.0


def training_evidence(text: str) -> float:
    lowered = (text or "").lower()
    if re.search(r"learning objectives|workshop agenda|training material|lesson plan", lowered):
        return 5.0
    if re.search(r"\bmodule\s+\d|\blesson\s+\d|\bcurriculum\b", lowered):
        return 4.0
    if re.search(r"\b(?:module|lesson)\b", lowered) and re.search(r"audience|instructor|objectives", lowered):
        return 4.0
    return 0.0


def medical_evidence(text: str) -> float:
    lowered = (text or "").lower()
    strong = 0
    if re.search(r"\b(?:diagnosis|chief complaint|clinic note|medical record|prescription)\b", lowered):
        strong += 1
    if "patient" in lowered and re.search(r"clinic|hospital|physician|doctor", lowered):
        strong += 1
    if re.search(r"blood pressure", lowered) or ("medication" in lowered and "patient" in lowered):
        strong += 1
    if strong:
        return float(4 + min(strong, 2))
    return 0.0


def printed_data_evidence(text: str) -> float:
    lowered = (text or "").lower()
    if JOB_LIKE.search(text or ""):
        return 5.0
    if re.search(
        r"executive summary|minutes of|memorandum|purchase order|quotation|packing list|"
        r"delivery note|appendix|table of contents",
        lowered,
    ):
        return 3.0
    return 0.0


def contract_evidence(text: str) -> float:
    lowered = (text or "").lower()
    strong = 0
    if re.search(r"hereinafter|witnesseth|the parties", lowered):
        strong += 1
    if re.search(r"this (?:agreement|contract|deed)\b|terms and conditions|service agreement", lowered):
        strong += 1
    if re.search(r"governing law|in witness whereof|now therefore", lowered):
        strong += 1
    return float(5 + min(strong, 2)) if strong else 0.0


def extract_passport(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    result.update(_extract_mrz(text))
    number = PASSPORT_NO.search(text or "")
    if number:
        result["passport_number"] = result.get("passport_number") or number.group(1)
    result["full_name"] = result.get("full_name") or labeled(text, r"surname|given names|name|holder")
    result["nationality"] = result.get("nationality") or labeled(text, r"nationality|nationalit|citizenship")
    result["date_of_birth"] = result.get("date_of_birth") or labeled(text, r"date of birth|birth|dob")
    result["expiry_date"] = result.get("expiry_date") or labeled(text, r"date of expiry|expiry|expiration|valid until")
    result["place_of_birth"] = labeled(text, r"place of birth|born in|birth place") or result.get("place_of_birth")
    result["issuing_authority"] = labeled(text, r"authority|issued by|issuing state") or result.get("issuing_authority")
    result["sex"] = result.get("sex") or labeled(text, r"sex|gender")
    return result


def extract_id_card(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    nric = NRIC.search(text or "")
    labeled_id = labeled(text, r"id(?:entification)?\s*(?:no|number|#)|nric|ktp|nik|licence(?:\s*no)?|license(?:\s*no)?")
    if nric:
        result["id_number"] = nric.group(1)
    elif labeled_id:
        result["id_number"] = labeled_id
    else:
        match = ID_NO.search(text or "")
        if match:
            result["id_number"] = match.group(1)
    labeled_name = labeled(text, r"(?:full\s+)?name")
    guess = result.get("full_name")
    if guess and ID_HEADING.search(str(guess)):
        guess = None
    result["full_name"] = labeled_name or guess
    result["date_of_birth"] = labeled(text, r"date of birth|dob|birth") or result.get("date_of_birth")
    result["expiry_date"] = labeled(text, r"expiry|expiration|valid until|date of expiry") or result.get("expiry_date")
    result["nationality"] = labeled(text, r"nationality|citizenship") or result.get("nationality")
    result["sex"] = labeled(text, r"sex|gender") or result.get("sex")
    result["address"] = labeled(text, r"address") or result.get("address")
    result["license_class"] = labeled(text, r"class|licence class|license class") or result.get("license_class")
    return result


def extract_bank_statement(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    result["account_number"] = (
        labeled(text, r"account\s*(?:no|number|#)|acct\s*(?:no|number)|a/c\s*no") or result.get("account_number")
    )
    result["iban"] = labeled(text, r"iban") or result.get("iban")
    result["swift"] = labeled(text, r"swift|bic") or result.get("swift")
    result["account_holder"] = labeled(text, r"account\s*holder|account\s*name|customer") or result.get("account_holder")
    result["bank_name"] = result.get("bank_name") or labeled(text, r"bank(?:\s*name)?") or _heading_org(text)
    result["opening_balance"] = money_label(text, r"opening balance|brought forward|opening bal") or result.get(
        "opening_balance"
    )
    result["closing_balance"] = money_label(text, r"closing balance|balance carried|closing bal") or result.get(
        "closing_balance"
    )
    dates = _dates(text)
    if dates:
        result["period"] = result.get("period") or (" — ".join(dates[:2]) if len(dates) > 1 else dates[0])
        result["statement_date"] = labeled(text, r"statement date|as of|period ending") or dates[-1]
    currency = re.search(r"\b(USD|EUR|GBP|AUD|CAD|SGD|IDR|JPY)\b", text or "")
    if currency:
        result["currency"] = currency.group(1)
    return result


def extract_receipt(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    result["merchant"] = result.get("merchant") or labeled(text, r"merchant|store|shop|outlet") or _heading_org(text)
    result["receipt_number"] = labeled(text, r"receipt\s*(?:no|number|#)|trans(?:action)?\s*(?:no|#)") or result.get(
        "receipt_number"
    )
    result["date"] = labeled(text, r"date|txn date") or result.get("date")
    result["payment_method"] = result.get("payment_method") or _payment_method(text)
    result["subtotal"] = money_label(text, r"sub[\s-]?total") or result.get("subtotal")
    result["tax"] = money_label(text, r"(?:vat|gst|sales\s+tax|tax)(?!\s*invoice)") or result.get("tax")
    result["change_due"] = money_label(text, r"change due|change") or result.get("change_due")
    labeled_total = money_label(text, r"total|amount paid|grand total")
    if labeled_total:
        result["total"] = labeled_total
    return result


def extract_business_card(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    lines = _lines(text)
    name = result.get("full_name") or _person_name(lines, result.get("email"))
    title = result.get("title") or result.get("job_title") or _job_title(text)
    result["full_name"] = name
    result["title"] = title
    if title:
        result["job_title"] = result.get("job_title") or title
    company = result.get("company")
    if _card_noise(company, name, title):
        company = None
    result["company"] = (
        company
        or labeled(text, r"company|organisation|organization")
        or _card_company(lines, name, title)
    )
    result["department"] = labeled(text, r"department|team|division") or result.get("department")
    result["website"] = result.get("website") or _first(re.findall(r"https?://[^\s]+|www\.[^\s]+", text or "", re.I))
    result["address"] = labeled(text, r"address") or result.get("address")
    return result


def extract_mail(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    result["sender"] = labeled(text, r"from") or result.get("sender")
    result["recipient"] = labeled(text, r"to") or result.get("recipient")
    result["cc"] = labeled(text, r"cc|copy") or result.get("cc")
    result["subject"] = labeled(text, r"subject|re") or result.get("subject")
    result["date"] = labeled(text, r"date|sent") or result.get("date")
    greeting = re.search(r"\bdear\s+([^,\n]{2,60})", text or "", re.I)
    if greeting and not result.get("recipient"):
        result["recipient"] = clip_field_value(greeting.group(1))
    return result


def extract_training(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    result["title"] = labeled(text, r"title|course|session") or result.get("title")
    result["module"] = labeled(text, r"module|lesson|unit|course") or result.get("module")
    result["audience"] = labeled(text, r"audience|participants|for|attendees") or result.get("audience")
    result["instructor"] = labeled(text, r"instructor|facilitator|trainer|presenter") or result.get("instructor")
    result["duration"] = labeled(text, r"duration|length|time") or result.get("duration")
    result["date"] = labeled(text, r"date") or result.get("date")
    return result


def extract_contract(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    result["title"] = result.get("title") or _heading_org(text) or labeled(text, r"title")
    result["contract_number"] = labeled(text, r"contract\s*(?:no|number|#)|agreement\s*(?:no|number)") or result.get(
        "contract_number"
    )
    result["effective_date"] = labeled(text, r"effective date|commencement|start date") or result.get("effective_date")
    result["termination_date"] = labeled(text, r"termination date|end date|expiry") or result.get("termination_date")
    result["term"] = labeled(text, r"term|duration") or result.get("term")
    result["governing_law"] = labeled(text, r"governing law|governed by") or result.get("governing_law")
    parties = result.get("parties")
    if not parties:
        named = re.findall(r"between\s+(.+?)\s+and\s+(.+?)(?:\.|,|\n)", text or "", re.I)
        if named:
            parties = [clip_field_value(named[0][0]), clip_field_value(named[0][1])]
        else:
            emails = re.findall(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", text or "", re.I)
            parties = emails[:4] or _lines(text)[1:3]
        result["parties"] = [part for part in parties if part][:4]
    return result


def extract_medical(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    result["patient"] = labeled(text, r"patient(?:\s*name)?") or result.get("patient")
    result["provider"] = labeled(text, r"clinic|hospital|physician|doctor|provider") or result.get("provider")
    result["diagnosis"] = labeled(text, r"diagnosis|assessment|impression") or result.get("diagnosis")
    result["medication"] = labeled(text, r"medication|prescription|rx") or result.get("medication")
    result["date_of_birth"] = labeled(text, r"date of birth|dob") or result.get("date_of_birth")
    result["date"] = labeled(text, r"date|visit date") or result.get("date")
    return result


def extract_printed(text: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    result = dict(fields)
    result["company"] = result.get("company") or labeled(text, r"company|organisation|organization|employer")
    result["job_title"] = result.get("job_title") or labeled(text, r"role|position|job title") or _job_title(text)
    result["location"] = result.get("location") or labeled(text, r"location|based in")
    result["department"] = labeled(text, r"department|team|division") or result.get("department")
    return result


def parse_bank_transactions(text: str) -> List[Dict[str, str]]:
    items: List[Dict[str, str]] = []
    skip = re.compile(r"opening balance|closing balance|brought forward|balance carried|account|iban", re.I)
    for raw in (text or "").splitlines():
        line = raw.strip()
        if not line or skip.search(line):
            continue
        match = TX_LINE.match(line)
        if not match:
            continue
        desc = re.sub(r"\s+", " ", match.group("desc")).strip(" .-")
        amount = polish_money(match.group("amount")) or match.group("amount").strip()
        if len(desc) < 3 or not MONEY_RE.search(amount):
            continue
        items.append({"description": f"{match.group('date')} {desc}", "quantity": "1", "amount": amount})
        if len(items) >= 40:
            break
    return items


def parse_receipt_items(text: str) -> List[Dict[str, str]]:
    items: List[Dict[str, str]] = []
    skip = re.compile(
        r"^(?:receipt|total|subtotal|tax|vat|gst|change|paid|cashier|thank you|date|merchant)\b",
        re.I,
    )
    for raw in (text or "").splitlines():
        line = raw.strip()
        if not line or skip.match(line) or ":" in line[:18]:
            continue
        match = RECEIPT_ITEM.match(line)
        if not match:
            continue
        desc = re.sub(r"\s+", " ", match.group("desc")).strip(" .-")
        amount = polish_money(match.group("amount")) or match.group("amount").strip()
        if len(desc) < 3 or skip.match(desc) or not MONEY_RE.search(amount):
            continue
        items.append({"description": desc, "quantity": "1", "amount": amount})
        if len(items) >= 30:
            break
    return items


def _extract_mrz(text: str) -> Dict[str, Any]:
    compact = text or ""
    lines = [re.sub(r"[^A-Z0-9<]", "", line.upper()) for line in compact.splitlines()]
    mrz_lines = [line for line in lines if len(line) >= 30 and "<" in line]
    if not mrz_lines:
        joined = re.sub(r"[^A-Z0-9<]", "", compact.upper())
        match = re.search(r"(P[A-Z<][A-Z]{3}[A-Z0-9<]*<<[A-Z0-9<]{20,44})", joined)
        if not match:
            return {}
        mrz_lines = [match.group(1)]
        rest = joined[match.end() :]
        if len(rest) >= 30:
            mrz_lines.append(rest[:44])
    result: Dict[str, Any] = {"mrz": "\n".join(mrz_lines[:2]), "document_type": "passport"}
    line1 = mrz_lines[0]
    if line1.startswith("P"):
        issuing = line1[2:5]
        if issuing.isalpha():
            result["issuing_country"] = issuing
        names = line1[5:]
        if "<<" in names:
            surname, given = names.split("<<", 1)
            given_clean = given.replace("<", " ").strip().title()
            surname_clean = surname.replace("<", " ").strip().title()
            result["full_name"] = f"{given_clean} {surname_clean}".strip()
            result["nationality"] = result.get("nationality") or issuing
    if len(mrz_lines) > 1:
        line2 = mrz_lines[1]
        result["passport_number"] = line2[:9].replace("<", "")
        if len(line2) >= 13 and line2[10:13].isalpha():
            result["nationality"] = line2[10:13]
        if len(line2) >= 20:
            result["date_of_birth"] = _mrz_date(line2[13:19])
            result["expiry_date"] = _mrz_date(line2[21:27]) if len(line2) >= 27 else None
            result["sex"] = {"M": "male", "F": "female"}.get(line2[20], line2[20])
    return {key: value for key, value in result.items() if value}


def _mrz_date(raw: str) -> Optional[str]:
    if len(raw) != 6 or not raw.isdigit():
        return None
    year, month, day = int(raw[:2]), raw[2:4], raw[4:6]
    century = 1900 if year > 30 else 2000
    return f"{century + year}-{month}-{day}"


def _lines(text: str) -> List[str]:
    return [line.strip() for line in (text or "").splitlines() if line.strip()]


def _heading_org(text: str) -> Optional[str]:
    skip = re.compile(
        r"invoice|receipt|statement|passport|agreement|clinic|page\b|^date\b|total|email|from:|to:|subject:",
        re.I,
    )
    heading = re.compile(
        r"^(?:tax\s+)?(?:invoice|receipt|bank statement|statement of account|passport|identity card)\b[:\s]*",
        re.I,
    )
    for line in _lines(text)[:8]:
        candidate = heading.sub("", line).strip(" :-")
        if not candidate or skip.search(candidate) or ":" in candidate:
            continue
        if 3 < len(candidate) < 80:
            return clip_field_value(candidate)
    return None


def _person_name(lines: List[str], email: Any) -> Optional[str]:
    if email:
        local = str(email).split("@")[0]
        guess = re.sub(r"[._\-]+", " ", local).title()
        if " " in guess:
            return guess
    skip = {"about", "the", "this", "our", "your"}
    for line in lines[:6]:
        words = line.split()
        if not (1 < len(words) <= 4 and re.sub(r"[ \-']", "", line).isalpha()):
            continue
        if any(word.lower() in skip for word in words) or ID_HEADING.search(line):
            continue
        return line.title()
    return None


def _job_title(text: str) -> Optional[str]:
    for line in _lines(text):
        if line and len(line.split()) <= 8 and ROLE.search(line) and not re.search(r"[.!?]$", line):
            return line[:80]
    return None


def _payment_method(text: str) -> Optional[str]:
    match = re.search(
        r"\b(visa|mastercard|amex|cash|debit|credit|paypal|apple pay|google pay|bank transfer|qr(?:is)?)\b",
        text or "",
        re.I,
    )
    return match.group(1) if match else None


def _dates(text: str) -> List[str]:
    return [match.group(0) for match in re.finditer(DATE_TOKEN, text or "", re.I)]


def _first(values: List[str]) -> Optional[str]:
    return values[0] if values else None


def _card_noise(value: Any, name: Any, title: Any) -> bool:
    if not value:
        return True
    low = str(value).strip().lower()
    if name and low == str(name).strip().lower():
        return True
    if title and low == str(title).strip().lower():
        return True
    return bool(ROLE.search(str(value)) and not ORG_HINT.search(str(value)))


def _card_company(lines: List[str], name: Any, title: Any) -> Optional[str]:
    skip = {(name or "").strip().lower(), (title or "").strip().lower(), ""}
    hinted = None
    fallback = None
    for line in lines:
        low = line.lower()
        if low in skip or "@" in line or re.search(r"www\.|https?://", line, re.I):
            continue
        digits = re.sub(r"\D", "", line)
        if len(digits) >= 8:
            continue
        if ROLE.search(line) and not ORG_HINT.search(line):
            continue
        if ORG_HINT.search(line):
            hinted = clip_field_value(line)
            break
        if fallback is None and 3 < len(line) < 80:
            fallback = clip_field_value(line)
    return hinted or fallback
