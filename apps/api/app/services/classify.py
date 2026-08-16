"""Heuristic document classification and field extraction. Categories are assistive, not legal determinations."""

from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass
from typing import Any, Dict, List, Tuple

from ..models import DocumentCategory
from .extract import (
    apply_key_values,
    clean_ocr_text,
    clip_field_value,
    parse_key_values,
    parse_line_items,
    polish_fields,
)

AMOUNT = re.compile(r"(?<!\w)(?:USD|EUR|GBP|AUD|CAD|SGD|IDR|Rp|\$|€|£)\s?[\d,]+(?:\.\d{2})?", re.I)
MONEY = re.compile(r"(?<!\w)[\d,]{1,3}(?:,\d{3})*(?:\.\d{2})(?!\d)")
EMAIL = re.compile(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", re.I)
PHONE = re.compile(r"(?:(?:\+|00)\d{1,3}[\s\-]?)?(?:\(?\d{2,4}\)?[\s\-]?)?\d{3,4}[\s\-]?\d{3,4}")
DATE = re.compile(
    r"\b(?:\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4}|"
    r"\d{4}[/\-]\d{1,2}[/\-]\d{1,2}|"
    r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|"
    r"\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+\d{4})\b",
    re.I,
)
IBAN = re.compile(r"\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b")
INVOICE_NO = re.compile(
    r"\b(?:tax\s+)?(?:invoice|inv|bill)(?:\s+(?:no\.?|number|#))?\s*[:\-]?\s*"
    r"([A-Z]{1,8}[-\/]?\d{2,}[A-Z0-9\-\/]*)",
    re.I,
)
PASSPORT_NO = re.compile(r"\b(?:passport\s*(?:no\.?|number|#)\s*[:\-]?\s*)([A-Z0-9]{6,9})\b", re.I)
MRZ_LINE = re.compile(r"\bP[<A-Z][A-Z0-9<]{42,44}\b")
ACCOUNT = re.compile(r"\b(?:account|acct)\s*(?:no\.?|number|#)?\s*[:\-]?\s*(\d{6,18})\b", re.I)
URL = re.compile(r"https?://[^\s]+|www\.[^\s]+", re.I)

EXPECTED_FIELDS = {
    DocumentCategory.PASSPORT: ["full_name", "passport_number", "nationality", "date_of_birth", "expiry_date", "mrz"],
    DocumentCategory.INVOICE: ["vendor", "invoice_number", "invoice_date", "due_date", "total", "currency"],
    DocumentCategory.BANK_STATEMENT: ["bank_name", "account_number", "iban", "period", "opening_balance", "closing_balance"],
    DocumentCategory.RECEIPT: ["merchant", "date", "total", "payment_method"],
    DocumentCategory.BUSINESS_CARD: ["full_name", "title", "company", "email", "phone"],
    DocumentCategory.MAIL: ["sender", "recipient", "subject", "date"],
    DocumentCategory.TRAINING_MATERIAL: ["title", "module", "audience"],
    DocumentCategory.ID_CARD: ["full_name", "id_number", "date_of_birth"],
    DocumentCategory.CONTRACT: ["parties", "effective_date", "title"],
    DocumentCategory.MEDICAL: ["patient", "provider", "date"],
    DocumentCategory.PRINTED_DATA: ["title", "email", "date"],
    DocumentCategory.OTHER: ["title", "email", "date"],
}


@dataclass
class ExtractionResult:
    category: DocumentCategory
    category_confidence: float
    category_scores: Dict[str, float]
    fields: Dict[str, Any]
    entities: List[Dict[str, Any]]
    key_values: List[Dict[str, str]]
    line_items: List[Dict[str, str]]
    completeness: float
    text: str


def classify_and_extract(text: str) -> ExtractionResult:
    text = clean_ocr_text(text)
    lowered = text.lower()
    scores: Dict[str, float] = defaultdict(float)

    def bump(cat: DocumentCategory, amount: float) -> None:
        scores[cat.value] += amount

    if MRZ_LINE.search(text.replace(" ", "")) or (
        "passport" in lowered and any(key in lowered for key in ("nationality", "date of birth", "surname", "given names"))
    ):
        bump(DocumentCategory.PASSPORT, 5)
    elif "passport" in lowered and len(text) < 2500:
        bump(DocumentCategory.PASSPORT, 3)
    if any(
        key in lowered
        for key in ("tax invoice", "invoice no", "invoice number", "invoice #", "amount due", "bill to")
    ) or INVOICE_NO.search(text):
        bump(DocumentCategory.INVOICE, 4)
        if INVOICE_NO.search(text):
            bump(DocumentCategory.INVOICE, 2)
    elif re.search(r"\binvoice\b", lowered) and len(text) < 2500:
        bump(DocumentCategory.INVOICE, 2)
    if any(k in lowered for k in ("statement of account", "bank statement", "opening balance", "closing balance")) or (
        "iban" in lowered and any(k in lowered for k in ("account", "balance", "bank"))
    ):
        bump(DocumentCategory.BANK_STATEMENT, 4)
    if any(k in lowered for k in ("receipt", "cashier", "change due", "thank you for shopping", "pos ")):
        bump(DocumentCategory.RECEIPT, 3)
        if len(text) < 1200:
            bump(DocumentCategory.RECEIPT, 1)
    job_like = any(
        k in lowered
        for k in (
            "about the opportunity",
            "job description",
            "curriculum vitae",
            "resume",
            "responsibilities",
            "full-time",
            "part-time",
        )
    )
    emails = EMAIL.findall(text)
    phones = [m.group(0) for m in PHONE.finditer(text) if 8 <= len(re.sub(r"\D", "", m.group(0))) <= 15]
    if (
        not job_like
        and 0 < len(text) < 800
        and (emails or phones)
        and any(k in lowered for k in ("ceo", "manager", "director", "engineer", "consultant", "linkedin", "mobile"))
    ):
        bump(DocumentCategory.BUSINESS_CARD, 4)
    elif not job_like and 0 < len(text) < 1100 and emails and phones:
        bump(DocumentCategory.BUSINESS_CARD, 2)
    if any(k in lowered for k in ("dear ", "sincerely", "kind regards", "best regards", "subject:", "from:", "to:")):
        bump(DocumentCategory.MAIL, 3)
    if any(k in lowered for k in ("learning objectives", "training material", "workshop agenda", "curriculum", "module 1", "lesson 1")):
        bump(DocumentCategory.TRAINING_MATERIAL, 4)
    elif any(k in lowered for k in ("module", "lesson", "quiz", "workshop", "training")) and len(text) < 3500:
        bump(DocumentCategory.TRAINING_MATERIAL, 2)
    if any(k in lowered for k in ("identity card", "national id", "driver licence", "driver license", "nric")):
        bump(DocumentCategory.ID_CARD, 4)
    if any(k in lowered for k in ("agreement", "hereinafter", "the parties", "witnesseth", "terms and conditions", "this contract")):
        bump(DocumentCategory.CONTRACT, 4)
    if any(k in lowered for k in ("diagnosis", "prescription", "blood pressure")) or (
        "patient" in lowered and any(k in lowered for k in ("clinic", "hospital", "physician", "doctor", "medical"))
    ):
        bump(DocumentCategory.MEDICAL, 4)
    elif any(k in lowered for k in ("patient", "medical", "clinic")):
        bump(DocumentCategory.MEDICAL, 2)
    if job_like:
        bump(DocumentCategory.PRINTED_DATA, 5)
    if any(k in lowered for k in ("table", "figure", "appendix", "printed", "report")):
        bump(DocumentCategory.PRINTED_DATA, 1)

    if not scores:
        scores[DocumentCategory.OTHER.value] = 1.0

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    top_name, top_score = ranked[0]
    total = sum(scores.values()) or 1.0
    confidence = round(min(top_score / max(total, 1.0), 0.99) if len(ranked) > 1 else min(0.55 + top_score / 10, 0.92), 3)
    category = DocumentCategory(top_name)
    normalized_scores = {name: round(value / total, 3) for name, value in ranked}

    fields, entities = extract_fields(text, category)
    key_values = parse_key_values(text)
    line_items = parse_line_items(text)
    fields = apply_key_values(fields, key_values, category)
    if fields.get("job_title") and not fields.get("title"):
        fields["title"] = fields["job_title"]
    fields = polish_fields(fields, category, key_values)
    completeness = 1.0 if (text or "").strip() else 0.0
    return ExtractionResult(
        category=category,
        category_confidence=confidence,
        category_scores=normalized_scores,
        fields=fields,
        entities=entities,
        key_values=key_values,
        line_items=line_items,
        completeness=completeness,
        text=text,
    )


def extract_fields(text: str, category: DocumentCategory) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
    entities: List[Dict[str, Any]] = []
    fields: Dict[str, Any] = {}

    def add_entity(kind: str, value: str, label: str | None = None) -> None:
        clean = value.strip()
        if not clean:
            return
        entities.append({"type": kind, "value": clean, "label": label or kind})

    emails = sorted(set(EMAIL.findall(text)))
    dates = sorted(set(m.group(0) for m in DATE.finditer(text)))
    amounts = sorted(set(m.group(0) for m in AMOUNT.finditer(text))) or sorted(set(MONEY.findall(text)))
    ibans = sorted(set(IBAN.findall(text)))
    urls = sorted(set(URL.findall(text)))
    phones = []
    for match in PHONE.finditer(text):
        digits = re.sub(r"\D", "", match.group(0))
        raw = match.group(0)
        if 8 <= len(digits) <= 15 and (len(digits) >= 10 or any(ch in raw for ch in "+()-")):
            phones.append(raw.strip())
    phones = sorted(set(phones))

    for value in emails:
        add_entity("email", value)
    for value in phones[:30]:
        add_entity("phone", value)
    for value in dates[:30]:
        add_entity("date", value)
    for value in amounts[:30]:
        add_entity("amount", value)
    for value in ibans:
        add_entity("iban", value)
    for value in urls[:20]:
        add_entity("url", value)

    lines = [line.strip() for line in text.splitlines() if line.strip()]
    title = lines[0][:180] if lines else None
    if (
        title
        and not re.match(r"^\d+$", title)
        and not re.match(r"^(?:tax\s+)?invoice$|^receipt$|^passport$|^bank statement$", title, re.I)
    ):
        fields["title"] = title

    if emails:
        fields["email"] = emails[0]
    if phones:
        fields["phone"] = phones[0]
    if dates:
        fields["date"] = dates[0]
    if ibans:
        fields["iban"] = ibans[0]
    if urls:
        fields["website"] = urls[0]
    currency = _guess_currency(text)
    if currency:
        fields["currency"] = currency
    if amounts and category in {DocumentCategory.INVOICE, DocumentCategory.RECEIPT}:
        fields["total"] = amounts[-1]
    elif amounts and len(text) < 1800 and len(amounts) <= 5:
        fields["total"] = amounts[-1]

    if category == DocumentCategory.PASSPORT:
        mrz = _extract_mrz(text)
        if mrz:
            fields.update(mrz)
        pass_no = PASSPORT_NO.search(text)
        if pass_no:
            fields["passport_number"] = pass_no.group(1)
        fields["full_name"] = fields.get("full_name") or _label_value(text, r"surname|given names|name")
        fields["nationality"] = _label_value(text, r"nationality|nationalit")
        fields["date_of_birth"] = _label_value(text, r"date of birth|birth") or (dates[0] if dates else None)
        fields["expiry_date"] = _label_value(text, r"date of expiry|expiry|expiration") or (dates[-1] if len(dates) > 1 else None)
    elif category == DocumentCategory.INVOICE:
        inv = INVOICE_NO.search(text)
        fields["invoice_number"] = inv.group(1) if inv else _label_value(text, r"invoice\s*(?:no|number|#)")
        fields["vendor"] = _guess_org(lines)
        fields["invoice_date"] = _label_value(text, r"invoice\s*date|issue\s*date|date of issue") or (
            dates[0] if dates else None
        )
        fields["due_date"] = _label_value(text, r"due date|payment due")
        fields["currency"] = currency or _guess_currency(text)
    elif category == DocumentCategory.BANK_STATEMENT:
        acct = ACCOUNT.search(text)
        fields["account_number"] = acct.group(1) if acct else None
        fields["bank_name"] = _guess_org(lines)
        fields["period"] = " — ".join(dates[:2]) if dates else None
        fields["opening_balance"] = _label_value(text, r"opening balance")
        fields["closing_balance"] = _label_value(text, r"closing balance") or (amounts[-1] if amounts else None)
    elif category == DocumentCategory.RECEIPT:
        fields["merchant"] = _guess_org(lines)
        fields["payment_method"] = _find_payment_method(text)
        fields["date"] = dates[0] if dates else None
    elif category == DocumentCategory.BUSINESS_CARD:
        fields["full_name"] = _guess_person_name(lines, emails)
        fields["company"] = _guess_org(lines)
        fields["title"] = _find_job_title(text)
    elif category == DocumentCategory.MAIL:
        fields["sender"] = _label_value(text, r"from") or (emails[0] if emails else None)
        fields["recipient"] = _label_value(text, r"to") or (emails[1] if len(emails) > 1 else None)
        fields["subject"] = _label_value(text, r"subject")
    elif category == DocumentCategory.TRAINING_MATERIAL:
        fields["module"] = _label_value(text, r"module|lesson|unit")
        fields["audience"] = _label_value(text, r"audience|participants|for")
    elif category == DocumentCategory.CONTRACT:
        fields["parties"] = emails[:4] or lines[1:3]
        fields["effective_date"] = _label_value(text, r"effective date|commencement") or (dates[0] if dates else None)
    elif category == DocumentCategory.ID_CARD:
        fields["full_name"] = _guess_person_name(lines, emails)
        fields["id_number"] = _label_value(text, r"id(?:entification)?\s*(?:no|number|#)")
        fields["date_of_birth"] = _label_value(text, r"date of birth|dob")
    elif category == DocumentCategory.MEDICAL:
        fields["patient"] = _label_value(text, r"patient") or _guess_person_name(lines, emails)
        fields["provider"] = _label_value(text, r"clinic|hospital|physician|doctor") or _guess_org(lines)
    elif category in {DocumentCategory.OTHER, DocumentCategory.PRINTED_DATA}:
        org = _guess_org(lines)
        if org and org != fields.get("title") and not _find_job_title(org):
            fields["company"] = fields.get("company") or org
        if not fields.get("full_name"):
            fields["full_name"] = _guess_person_name(lines, emails)

    fields = {key: value for key, value in fields.items() if value not in (None, "", [])}
    return fields, entities


def _label_value(text: str, label: str) -> str | None:
    pattern = re.compile(rf"(?:^|\n)\s*(?:{label})\s*[:\-#]\s*([^\n]{{1,240}})", re.I)
    match = pattern.search(text)
    if not match:
        pattern = re.compile(rf"(?:^|\n)\s*(?:{label})\s+([A-Z0-9$€£][^\n]{{0,240}})", re.I)
        match = pattern.search(text)
    if not match:
        return None
    value = clip_field_value(match.group(1).splitlines()[0])
    return value or None


def _guess_org(lines: List[str]) -> str | None:
    skip = re.compile(
        r"invoice|receipt|statement|page\b|^no\b|^date\b|total|^vat\b|^gst\b|amount due|bill to|email",
        re.I,
    )
    heading = re.compile(r"^(?:tax\s+)?(?:invoice|receipt|statement|passport)\b[:\s]*", re.I)
    for line in lines[:10]:
        candidate = re.sub(r"(?i)^page\s+\d+\s*", "", line).strip()
        if ":" in candidate:
            continue
        candidate = heading.sub("", candidate).strip(" :-")
        if not candidate or skip.search(candidate):
            continue
        if re.match(r"^[A-Z]{1,8}[-\/]?\d{2,}", candidate):
            continue
        if 3 < len(candidate) < 80 and not EMAIL.search(candidate):
            return candidate
    return None


def _guess_person_name(lines: List[str], emails: List[str]) -> str | None:
    skip = {
        "about", "the", "this", "our", "your", "responsibilities", "requirements",
        "opportunity", "benefits", "qualifications", "overview", "summary",
    }
    if emails:
        local = emails[0].split("@")[0]
        guess = re.sub(r"[._\-]+", " ", local).title()
        if " " in guess and not any(part.lower() in skip for part in guess.split()):
            return guess
    for line in lines[:6]:
        words = line.split()
        if not (1 < len(words) <= 4 and re.sub(r"[ \-']", "", line).isalpha()):
            continue
        if any(word.lower() in skip for word in words) or line.lower().startswith(("about ", "the ", "this ")):
            continue
        return line.title()
    return None


def _find_job_title(text: str) -> str | None:
    role = re.compile(
        r"\b(?:ceo|cto|cfo|founder|director|manager|engineer|consultant|designer|analyst|officer)\b",
        re.I,
    )
    for line in (text or "").splitlines():
        line = line.strip()
        if line and len(line.split()) <= 8 and role.search(line) and not re.search(r"[.!?]$", line):
            return line[:80]
    return None


def _find_payment_method(text: str) -> str | None:
    match = re.search(r"\b(visa|mastercard|amex|cash|debit|credit|paypal|apple pay|google pay|bank transfer)\b", text, re.I)
    return match.group(1) if match else None


def _guess_currency(text: str) -> str | None:
    match = re.search(r"\b(USD|EUR|GBP|AUD|CAD|SGD|IDR|JPY)\b", text)
    if match:
        return match.group(1)
    if "$" in text:
        return "USD"
    if "€" in text:
        return "EUR"
    if "£" in text:
        return "GBP"
    if "Rp" in text:
        return "IDR"
    return None


def _extract_mrz(text: str) -> Dict[str, Any]:
    compact = text.replace(" ", "").replace("\n", "\n")
    lines = [re.sub(r"[^A-Z0-9<]", "", line.upper()) for line in compact.splitlines()]
    mrz_lines = [line for line in lines if len(line) >= 30 and "<" in line]
    if not mrz_lines:
        joined = re.sub(r"[^A-Z0-9<]", "", text.upper())
        match = re.search(r"(P[A-Z<][A-Z0-9<]{42,44})", joined)
        if not match:
            return {}
        mrz_lines = [match.group(1)]
    result: Dict[str, Any] = {"mrz": "\n".join(mrz_lines[:2])}
    line1 = mrz_lines[0]
    if line1.startswith("P"):
        names = line1[5:]
        if "<<" in names:
            surname, given = names.split("<<", 1)
            result["full_name"] = f"{given.replace('<', ' ').strip().title()} {surname.replace('<', ' ').strip().title()}".strip()
            result["nationality"] = line1[2:5]
    if len(mrz_lines) > 1:
        line2 = mrz_lines[1]
        result["passport_number"] = line2[:9].replace("<", "")
        if len(line2) >= 20:
            result["date_of_birth"] = _mrz_date(line2[13:19])
            result["expiry_date"] = _mrz_date(line2[21:27])
            result["sex"] = {"M": "male", "F": "female"}.get(line2[20], line2[20])
    return {k: v for k, v in result.items() if v}


def _mrz_date(raw: str) -> str | None:
    if len(raw) != 6 or not raw.isdigit():
        return None
    year, month, day = int(raw[:2]), raw[2:4], raw[4:6]
    century = 1900 if year > 30 else 2000
    return f"{century + year}-{month}-{day}"
