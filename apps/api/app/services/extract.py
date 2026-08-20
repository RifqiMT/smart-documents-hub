"""Build smartdocs.extraction.v2 JSON: labeled information, leftover unlabeled text, and completeness.

Completeness is token coverage of captured structure versus recognized text (docs/VARIABLES.md).
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Tuple

from ..models import DocumentCategory


FIELD_ALIASES: Dict[str, Tuple[str, ...]] = {
    "invoice_number": (
        "invoice no", "invoice number", "invoice #", "inv no", "inv number", "inv #",
        "bill no", "tax invoice no", "invoice num",
    ),
    "invoice_date": ("invoice date", "issue date", "date of issue", "billing date", "date of invoice"),
    "due_date": ("due date", "payment due", "pay by", "due on"),
    "vendor": ("vendor", "supplier", "seller", "from company", "issued by", "from"),
    "bill_to": ("bill to", "billed to", "sold to", "customer", "client", "invoice to"),
    "total": (
        "total", "amount due", "grand total", "balance due", "total amount",
        "amount payable", "net payable", "total due", "invoice total", "please pay",
    ),
    "subtotal": ("subtotal", "sub total", "sub-total", "net amount"),
    "tax": ("vat", "tax", "gst", "sales tax", "ppn", "vat amount", "gst amount"),
    "tax_rate": ("tax rate", "vat rate", "gst rate"),
    "discount": ("discount", "less discount"),
    "shipping": ("shipping", "freight", "delivery fee", "postage"),
    "po_number": ("po number", "po no", "purchase order", "p.o.", "po #", "order no"),
    "vendor_address": ("vendor address", "supplier address", "seller address", "from address"),
    "bill_to_address": ("billing address", "bill to address", "customer address"),
    "ship_to_address": ("shipping address", "delivery address"),
    "account_name": ("account name", "beneficiary", "acct name"),
    "account_number": ("account number", "account no", "acct no", "a/c no", "account #"),
    "iban": ("iban",),
    "bank_name": ("bank name", "bank"),
    "opening_balance": ("opening balance", "brought forward", "opening bal"),
    "closing_balance": ("closing balance", "balance carried", "closing bal"),
    "merchant": ("merchant", "store", "shop", "outlet"),
    "payment_method": ("payment method", "paid by", "payment type", "tender"),
    "full_name": ("full name", "name", "given names", "surname", "cardholder"),
    "passport_number": ("passport no", "passport number", "document no", "doc no"),
    "nationality": ("nationality", "national", "country of citizenship"),
    "date_of_birth": ("date of birth", "dob", "birth date", "born"),
    "expiry_date": ("date of expiry", "expiry date", "expiration", "valid until", "expires"),
    "sex": ("sex", "gender"),
    "email": ("email", "e-mail", "e mail"),
    "phone": ("phone", "tel", "telephone", "mobile", "cell", "contact"),
    "company": ("company", "organisation", "organization", "employer", "firm"),
    "job_title": ("job title", "position", "designation"),
    "sender": ("from", "sender"),
    "recipient": ("to", "recipient", "attention", "attn"),
    "subject": ("subject", "re"),
    "module": ("module", "lesson", "unit", "course"),
    "audience": ("audience", "participants"),
    "patient": ("patient", "patient name"),
    "provider": ("clinic", "hospital", "physician", "doctor", "provider"),
    "id_number": ("id no", "id number", "nric", "identity no", "identity number", "ktp", "nik", "licence no", "license no"),
    "address": ("address", "addr"),
    "date": ("date",),
    "payment_terms": ("payment terms", "terms", "net terms"),
    "reference": ("reference", "ref", "your ref", "our ref"),
    "tax_id": ("tax id", "vat no", "vat number", "gst no", "npwp", "tax no"),
    "swift": ("swift", "bic"),
    "ship_to": ("ship to", "deliver to", "delivery to"),
    "location": ("location", "city", "based in", "office location"),
    "department": ("department", "team", "division"),
    "diagnosis": ("diagnosis", "assessment", "impression"),
    "medication": ("medication", "prescription", "rx"),
    "place_of_birth": ("place of birth", "birth place", "born in"),
    "issuing_authority": ("authority", "issued by", "issuing state", "issuing authority"),
    "issuing_country": ("issuing country", "country code"),
    "account_holder": ("account holder", "account name", "customer name"),
    "statement_date": ("statement date", "as of", "period ending"),
    "receipt_number": ("receipt no", "receipt number", "receipt #", "transaction no", "trans no"),
    "change_due": ("change due", "change"),
    "cc": ("cc", "copy"),
    "instructor": ("instructor", "facilitator", "trainer", "presenter"),
    "duration": ("duration", "length"),
    "contract_number": ("contract no", "contract number", "agreement no", "agreement number"),
    "governing_law": ("governing law", "governed by"),
    "term": ("term",),
    "termination_date": ("termination date", "end date"),
    "license_class": ("class", "licence class", "license class"),
}

COLON_REQUIRED = {
    "to", "from", "re", "name", "date", "for", "national", "gender", "contact", "bank",
    "firm", "unit", "course", "born", "addr", "tel", "client", "customer", "attention",
    "attn", "store", "shop", "outlet", "module", "lesson", "ref", "terms",
    "term", "class", "copy", "change", "length", "authority",
}
UNIVERSAL_FIELDS = {
    "email", "phone", "address", "date", "full_name", "currency", "title",
    "company", "job_title", "reference", "subject", "location", "website",
}
GENERIC_DOCUMENT_FIELDS = {
    "title", "company", "job_title", "full_name", "email", "phone", "address",
    "date", "reference", "subject", "audience", "module", "website",
    "location", "department", "diagnosis",
}
CATEGORY_FIELDS = {
    DocumentCategory.INVOICE: {
        "vendor", "vendor_address", "invoice_number", "invoice_date", "due_date", "bill_to",
        "bill_to_address", "subtotal", "tax", "tax_rate", "discount", "shipping", "total",
        "po_number", "payment_method", "payment_terms", "reference", "tax_id",
        "swift", "ship_to", "ship_to_address", "account_name", "bank_name", "iban",
        "account_number",
    },
    DocumentCategory.RECEIPT: {
        "merchant", "payment_method", "subtotal", "tax", "total", "receipt_number", "change_due",
    },
    DocumentCategory.BANK_STATEMENT: {
        "bank_name", "account_number", "iban", "period", "opening_balance", "closing_balance",
        "swift", "account_holder", "statement_date",
    },
    DocumentCategory.PASSPORT: {
        "passport_number", "nationality", "date_of_birth", "expiry_date", "sex", "mrz",
        "place_of_birth", "issuing_country", "issuing_authority", "document_type",
    },
    DocumentCategory.BUSINESS_CARD: {"job_title", "title", "company", "department", "website"},
    DocumentCategory.MAIL: {"sender", "recipient", "subject", "cc"},
    DocumentCategory.TRAINING_MATERIAL: {"title", "module", "audience", "instructor", "duration"},
    DocumentCategory.ID_CARD: {
        "id_number", "date_of_birth", "nationality", "sex", "expiry_date", "address", "license_class",
    },
    DocumentCategory.CONTRACT: {
        "parties", "effective_date", "title", "contract_number", "governing_law", "term", "termination_date",
    },
    DocumentCategory.MEDICAL: {"patient", "provider", "diagnosis", "medication", "date_of_birth"},
    DocumentCategory.PRINTED_DATA: set(GENERIC_DOCUMENT_FIELDS)
    | {
        "total",
        "subtotal",
        "tax",
        "po_number",
        "payment_terms",
        "bill_to",
        "ship_to",
    },
    DocumentCategory.OTHER: set(GENERIC_DOCUMENT_FIELDS),
}

LINE_KV = re.compile(r"^\s*([A-Za-z][A-Za-z0-9 ./%#()]{1,48}?)\s*[:#=]\s+(.{1,800})\s*$")
LABELED = re.compile(r"^\s*([A-Za-z][A-Za-z0-9 ./%#()]{1,40}?)\s{2,}(.{1,800})\s*$")
BULLET_RE = re.compile(r"^(?:[\-•*·‣▪]|[0-9]{1,2}[.)])\s+\S")
LOCATION_RE = re.compile(
    r"^[A-Z][A-Za-z .'-]{1,40},\s+(?:[A-Z][A-Za-z .'-]{2,40}|[A-Z]{2}(?:\s+[A-Z][A-Za-z .'-]{2,40})?)$"
)
ITEM_LINE = re.compile(
    r"^(?P<desc>.{3,80}?)\s+(?P<qty>\d+(?:[.,]\d+)?)\s+(?P<amount>(?:USD|EUR|GBP|SGD|AUD|CAD|IDR|Rp|\$|€|£)?\s*[\d,]+(?:\.\d{2})?)\s*$",
    re.I,
)
SKIP_LABELS = {
    "page", "of", "continued", "total items", "www", "http", "https",
    "description", "item", "qty", "quantity", "price", "unit",
}
SHORT_BREAK_SKIP = {"to", "from", "re", "date", "name", "sex", "tel", "dob", "bank"}
DROP_FROM_READABLE = {"amounts", "category_scores"}
TITLE_CATEGORIES = set(DocumentCategory)
MONEY_FIELDS = {
    "total", "subtotal", "tax", "discount", "shipping", "opening_balance", "closing_balance", "change_due",
}
MONEY_RE = re.compile(
    r"(?:USD|EUR|GBP|SGD|AUD|CAD|IDR|JPY|Rp|\$|€|£)\s*[\d,]+(?:\.\d{2})?"
    r"|[\d,]+\.\d{2}",
    re.I,
)
HEADING_RE = re.compile(
    r"^(?:tax\s+)?invoice$|^receipt$|^passport$|^bank statement$|^statement of account$"
    r"|^original$|^copy$|^page\s+\d+(?:\s+of\s+\d+)?$",
    re.I,
)
ACRONYMS = {"id", "iban", "vat", "gst", "po", "nric", "mrz", "dob", "ppn", "usd", "eur", "gbp"}
LANGUAGE_NAMES = {
    "en": "English",
    "id": "Indonesian",
    "de": "German",
    "fr": "French",
    "es": "Spanish",
    "it": "Italian",
    "nl": "Dutch",
    "pt": "Portuguese",
    "zh": "Chinese",
    "ja": "Japanese",
    "ko": "Korean",
    "ar": "Arabic",
    "hi": "Hindi",
    "th": "Thai",
    "vi": "Vietnamese",
    "ms": "Malay",
    "und": "Unknown",
}
FIELD_LABELS = {
    "invoice_number": "Invoice number",
    "invoice_date": "Invoice date",
    "due_date": "Due date",
    "vendor": "Vendor",
    "vendor_address": "Vendor address",
    "bill_to": "Bill to",
    "bill_to_address": "Bill-to address",
    "ship_to": "Ship to",
    "ship_to_address": "Ship-to address",
    "total": "Total",
    "subtotal": "Subtotal",
    "tax": "Tax",
    "tax_rate": "Tax rate",
    "discount": "Discount",
    "shipping": "Shipping",
    "po_number": "PO number",
    "account_number": "Account number",
    "iban": "IBAN",
    "bank_name": "Bank",
    "opening_balance": "Opening balance",
    "closing_balance": "Closing balance",
    "merchant": "Merchant",
    "payment_method": "Payment method",
    "full_name": "Full name",
    "passport_number": "Passport number",
    "nationality": "Nationality",
    "date_of_birth": "Date of birth",
    "expiry_date": "Expiry date",
    "sex": "Sex",
    "email": "Email",
    "phone": "Phone",
    "company": "Company",
    "job_title": "Job title",
    "title": "Title",
    "sender": "Sender",
    "recipient": "Recipient",
    "subject": "Subject",
    "module": "Module",
    "audience": "Audience",
    "patient": "Patient",
    "provider": "Provider",
    "id_number": "ID number",
    "address": "Address",
    "date": "Date",
    "currency": "Currency",
    "period": "Period",
    "parties": "Parties",
    "effective_date": "Effective date",
    "mrz": "MRZ",
    "payment_terms": "Payment terms",
    "reference": "Reference",
    "tax_id": "Tax ID",
    "account_name": "Account name",
    "swift": "SWIFT",
    "website": "Website",
    "location": "Location",
    "department": "Department",
    "diagnosis": "Diagnosis",
    "medication": "Medication",
    "place_of_birth": "Place of birth",
    "issuing_authority": "Issuing authority",
    "issuing_country": "Issuing country",
    "account_holder": "Account holder",
    "statement_date": "Statement date",
    "receipt_number": "Receipt number",
    "change_due": "Change due",
    "cc": "Cc",
    "instructor": "Instructor",
    "duration": "Duration",
    "contract_number": "Contract number",
    "governing_law": "Governing law",
    "term": "Term",
    "termination_date": "Termination date",
    "license_class": "Licence class",
    "document_type": "Document type",
}
FIELD_ORDER = [
    "full_name", "company", "job_title", "title", "vendor", "vendor_address", "merchant", "bank_name",
    "invoice_number", "po_number", "passport_number", "id_number", "account_number", "iban", "account_name",
    "invoice_date", "due_date", "date", "date_of_birth", "expiry_date", "effective_date", "period",
    "bill_to", "bill_to_address", "ship_to", "ship_to_address", "patient", "provider", "sender", "recipient", "subject",
    "nationality", "sex", "module", "audience", "parties", "instructor", "duration",
    "subtotal", "discount", "shipping", "tax", "tax_rate", "total", "currency", "opening_balance", "closing_balance",
    "payment_method", "payment_terms", "reference", "tax_id", "swift",
    "email", "phone", "address", "mrz", "website", "location", "department", "diagnosis",
    "medication", "place_of_birth", "issuing_country", "issuing_authority", "account_holder",
    "statement_date", "receipt_number", "change_due", "cc", "contract_number", "governing_law",
    "term", "termination_date", "license_class", "document_type",
]


def clean_ocr_text(text: str) -> str:
    text = (text or "").replace("\r", "")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    text = re.sub(r"(?im)^page\s+\d+\s*", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = stitch_ocr_lines(text.strip())
    return restore_field_breaks(text)


def stitch_ocr_lines(text: str) -> str:
    """Join one-word OCR rows back into 'Label: value' lines."""
    lines = [line.strip() for line in (text or "").splitlines() if line.strip()]
    if len(lines) < 8:
        return "\n".join(lines)
    short_ratio = sum(1 for line in lines if len(line.split()) <= 2) / len(lines)
    if short_ratio < 0.55:
        return "\n".join(lines)
    alias_lookup = _alias_lookup()
    alias_names = [name for name in sorted(alias_lookup, key=len, reverse=True) if name not in COLON_REQUIRED]
    out: List[str] = []
    index = 0
    while index < len(lines):
        consumed = None
        blob: List[str] = []
        for cursor in range(index, min(index + 8, len(lines))):
            blob.append(lines[cursor])
            joined = " ".join(blob)
            if LINE_KV.match(joined) or LABELED.match(joined):
                consumed = cursor
                out.append(joined)
                break
            for alias in alias_names:
                spacer = r"\s+".join(re.escape(part) for part in alias.split())
                if re.match(rf"^{spacer}\s*[:#\-]?\s+\S+", joined, re.I):
                    consumed = cursor
                    out.append(joined)
                    break
            if consumed is not None:
                break
            if normalize_label(joined) in alias_lookup and cursor + 1 < len(lines):
                nxt = lines[cursor + 1]
                if len(nxt.split()) <= 8 and normalize_label(nxt) not in alias_lookup:
                    out.append(f"{joined}: {nxt}")
                    consumed = cursor + 1
                    break
        if consumed is None:
            out.append(lines[index])
            index += 1
        else:
            index = consumed + 1
    return "\n".join(out)


def restore_field_breaks(text: str) -> str:
    """Turn a single OCR blob into labeled lines when engines drop newlines."""
    if not text:
        return text
    lines = [line for line in text.splitlines() if line.strip()]
    avg_len = sum(len(line) for line in lines) / max(len(lines), 1)
    if len(lines) >= 4 and avg_len < 90:
        return text
    labels = field_break_labels()
    if not labels:
        return text
    pattern = re.compile(rf"(?i)(?<=\S)\s+(?=(?:{ '|'.join(labels) })\b)")
    return pattern.sub("\n", text)


def clip_field_value(value: str) -> str:
    value = re.sub(r"\s+", " ", value or "").strip(" .;:-")
    if not value:
        return ""
    labels = field_break_labels()
    if labels:
        value = re.split(rf"(?i)\s+(?:{ '|'.join(labels) })\b", value, maxsplit=1)[0]
    value = re.split(r"\s{2,}", value, maxsplit=1)[0].strip(" .;:-")
    if len(value) > 400:
        value = value[:400].rsplit(" ", 1)[0]
    return value


def polish_money(value: str) -> str:
    match = MONEY_RE.search(value or "")
    if not match:
        return (value or "").strip()
    money = re.sub(r"\s+", " ", match.group(0)).strip()
    return money


def pretty_label(value: str) -> str:
    mapped = FIELD_LABELS.get(value) or FIELD_LABELS.get(normalize_label(value).replace(" ", "_"))
    if mapped:
        return mapped
    lookup = _alias_lookup().get(normalize_label(value))
    if lookup and lookup in FIELD_LABELS:
        return FIELD_LABELS[lookup]
    words = [part for part in normalize_label(value).split() if part]
    pretty = []
    for index, word in enumerate(words):
        if word in ACRONYMS:
            pretty.append(word.upper())
        elif index == 0:
            pretty.append(word.capitalize())
        else:
            pretty.append(word)
    return " ".join(pretty) or value.strip()


def pretty_value(value: Any) -> str:
    if isinstance(value, list):
        return ", ".join(pretty_value(item) for item in value if item not in (None, ""))
    text = re.sub(r"\s+", " ", str(value or "")).strip(" .;:-")
    return text


def as_percent(value: float) -> str:
    return f"{int(round(float(value) * 100))}%"


def language_name(code: str) -> str:
    code = (code or "und").lower()
    return LANGUAGE_NAMES.get(code, code.upper() if len(code) <= 3 else code.title())


def is_heading(value: str) -> bool:
    return bool(HEADING_RE.match((value or "").strip()))


def is_form_pair(label: str, value: str) -> bool:
    if is_junk_pair(label, value):
        return False
    if len(label.split()) > 8 or len(value.split()) > 40:
        return False
    return True


def is_junk_pair(label: str, value: str) -> bool:
    if normalize_label(label) in SKIP_LABELS:
        return True
    if is_heading(value):
        return True
    if len(value.split()) > 80 or len(label.split()) > 12:
        return True
    if normalize_label(label) == normalize_label(value):
        return True
    return False


def value_is_better(existing: Any, new: str, field_name: str | None = None) -> bool:
    if existing in (None, "", [], {}):
        return True
    old = pretty_value(existing)
    if not old:
        return True
    if field_name in MONEY_FIELDS:
        old_m = MONEY_RE.search(old)
        new_m = MONEY_RE.search(new)
        if new_m and (not old_m or len(new_m.group(0)) > len(old_m.group(0))):
            return True
        return False
    if is_heading(old) and not is_heading(new):
        return True
    labels = field_break_labels()
    old_has_label = bool(labels) and re.search(rf"(?i)\s+(?:{'|'.join(labels)})\b", old)
    new_has_label = bool(labels) and re.search(rf"(?i)\s+(?:{'|'.join(labels)})\b", new)
    if old_has_label and not new_has_label:
        return True
    if new_has_label and not old_has_label:
        return False
    if field_name in {"vendor", "bill_to", "ship_to", "merchant", "company"}:
        if old and new.lower().startswith(old.lower().rstrip(", ")) and len(new) > len(old) + 3:
            return False
        if re.search(r"\d", new) and not re.search(r"\d", old) and 3 < len(old) < 90:
            return False
    if field_name in {"address", "subject"}:
        return len(new) > len(old)
    if len(new) + 12 < len(old) and not new_has_label:
        return True
    return False


def normalize_label(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()


def _looks_like_labeled_line(line: str) -> bool:
    if not line:
        return False
    if LINE_KV.match(line) or LABELED.match(line):
        return True
    if line.endswith(":") and 1 <= len(line.split()) <= 8:
        return True
    lookup = _alias_lookup()
    for alias in lookup:
        spacer = r"\s+".join(re.escape(part) for part in alias.split())
        if re.match(rf"^{spacer}\s*[:#\-]?\s+\S+", line, re.I):
            return True
    return False


def _continues_value(label: str, value: str, nxt: str) -> bool:
    if not nxt or _looks_like_labeled_line(nxt) or BULLET_RE.match(nxt):
        return False
    if nxt.endswith(":") and len(nxt.split()) <= 8:
        return False
    if normalize_label(nxt.rstrip(":")) in _alias_lookup():
        return False
    if LOCATION_RE.match(nxt):
        return False
    if re.match(r"^(dear|hi|hello|please|kind regards|best regards|sincerely|thanks|thank you)\b", nxt, re.I):
        return False
    if re.search(r"@|https?://|www\.", value, re.I) or MONEY_RE.search(value):
        return False
    if re.search(r"[.!?]$", value):
        return False
    norm = normalize_label(label)
    addressish = any(
        token in norm for token in ("address", "bill to", "ship to", "deliver", "location", "office")
    )
    if addressish:
        return len(nxt.split()) <= 16 and not re.search(r"[.!?]$", nxt)
    if value.endswith((",", ";", "/", "-", "&")):
        return len(nxt.split()) <= 14
    if not value:
        return 1 <= len(nxt.split()) <= 12 and not re.search(r"[.!?]$", nxt)
    return False


def _consume_value_lines(label: str, value: str, lines: List[str], start: int) -> Tuple[str, int]:
    chunks: List[str] = []
    index = start
    current = value
    while index < len(lines):
        nxt = lines[index]
        if not _continues_value(label, current, nxt):
            break
        chunks.append(nxt)
        current = f"{current} {nxt}".strip()
        if len(current) > 800 or len(chunks) >= 8:
            index += 1
            break
        index += 1
    if chunks:
        value = re.sub(r"\s+", " ", f"{value} {' '.join(chunks)}").strip()
    return value, index


def is_section_heading(line: str, following: str = "") -> bool:
    line = (line or "").strip()
    if not line or _looks_like_labeled_line(line) or BULLET_RE.match(line):
        return False
    if LOCATION_RE.match(line) or is_heading(line):
        return False
    words = line.split()
    if not (1 <= len(words) <= 10) or len(line) > 90:
        return False
    if re.search(r"[.!?]$", line) or MONEY_RE.search(line):
        return False
    if not following:
        return False
    if BULLET_RE.match(following):
        return True
    if _looks_like_labeled_line(following):
        return False
    return len(following.split()) >= 8


def parse_contents(text: str) -> Tuple[List[Dict[str, str]], List[Dict[str, Any]]]:
    lines = [line.strip() for line in (text or "").splitlines() if line.strip()]
    sections: List[Dict[str, str]] = []
    lists: List[Dict[str, Any]] = []
    used = set()
    index = 0
    while index < len(lines):
        line = lines[index]
        following = lines[index + 1] if index + 1 < len(lines) else ""
        if is_section_heading(line, following):
            heading = line.rstrip(":")
            used.add(index)
            index += 1
            bullets: List[str] = []
            paras: List[str] = []
            while index < len(lines):
                current = lines[index]
                nxt = lines[index + 1] if index + 1 < len(lines) else ""
                if is_section_heading(current, nxt) or _looks_like_labeled_line(current):
                    break
                used.add(index)
                if BULLET_RE.match(current):
                    bullets.append(re.sub(r"^(?:[\-•*·‣▪]|\d+[.)])\s+", "", current).strip())
                else:
                    paras.append(current)
                index += 1
            if bullets:
                lists.append({"heading": heading, "items": bullets[:80]})
            if paras:
                sections.append({"heading": heading, "text": " ".join(paras)})
            continue
        index += 1
    index = 0
    while index < len(lines):
        if index not in used and BULLET_RE.match(lines[index]):
            items: List[str] = []
            while index < len(lines) and index not in used and BULLET_RE.match(lines[index]):
                items.append(re.sub(r"^(?:[\-•*·‣▪]|\d+[.)])\s+", "", lines[index]).strip())
                used.add(index)
                index += 1
            if items:
                lists.append({"heading": "Items", "items": items[:80]})
            continue
        index += 1
    return sections[:60], lists[:40]


def parse_locations(text: str) -> List[str]:
    found: List[str] = []
    for line in (text or "").splitlines():
        line = line.strip()
        if LOCATION_RE.match(line) and line not in found:
            found.append(line)
    return found[:8]


def _token_set(value: Any) -> set:
    if value is None:
        return set()
    if isinstance(value, dict):
        tokens: set = set()
        for key, item in value.items():
            tokens |= _token_set(key)
            tokens |= _token_set(item)
        return tokens
    if isinstance(value, list):
        tokens = set()
        for item in value:
            tokens |= _token_set(item)
        return tokens
    return {tok.lower() for tok in re.findall(r"[A-Za-z0-9][A-Za-z0-9@._+\-]*", str(value)) if len(tok) > 1}


def text_coverage(text: str, *parts: Any) -> float:
    words = _token_set(text)
    if not words:
        return 0.0
    captured: set = set()
    for part in parts:
        captured |= _token_set(part)
    if not captured:
        return 0.0
    return round(len(captured & words) / len(words), 3)


def missing_token_text(text: str, *captured_parts: Any) -> str:
    captured = set()
    for part in captured_parts:
        captured |= _token_set(part)
    missing: List[str] = []
    for token in re.findall(r"[A-Za-z0-9][A-Za-z0-9@._+\-]*", text or ""):
        if len(token) <= 1:
            continue
        key = token.lower()
        if key in captured:
            continue
        captured.add(key)
        missing.append(token)
    return " ".join(missing)


def document_completeness(text: str, *parts: Any) -> float:
    if not (text or "").strip():
        return 0.0
    coverage = text_coverage(text, *parts)
    return 1.0 if coverage >= 0.99 else coverage


def collect_unlabeled(text: str, *captured_parts: Any) -> List[str]:
    """Keep leftover lines that did not land in a labeled field or section."""
    captured = set()
    for part in captured_parts:
        captured |= _token_set(part)
    passages: List[str] = []
    run: List[str] = []
    for line in [item.strip() for item in (text or "").splitlines() if item.strip()]:
        if _looks_like_labeled_line(line) or LOCATION_RE.match(line):
            if run:
                passages.append(" ".join(run))
                run = []
            continue
        tokens = _token_set(line)
        covered = bool(tokens) and (len(tokens & captured) / len(tokens) >= 0.6)
        if covered:
            if run:
                passages.append(" ".join(run))
                run = []
            continue
        run.append(line)
    if run:
        passages.append(" ".join(run))
    unique: List[str] = []
    seen = set()
    for passage in passages:
        key = normalize_label(passage)
        if not key or key in seen:
            continue
        seen.add(key)
        unique.append(passage)
    return unique[:100]


def parse_key_values(text: str) -> List[Dict[str, str]]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    pairs: List[Dict[str, str]] = []
    seen = set()
    alias_lookup = _alias_lookup()
    alias_names = sorted(alias_lookup.keys(), key=len, reverse=True)

    def add(label: str, value: str) -> None:
        label = re.sub(r"\s+", " ", label).strip(" :#-")
        value = clip_field_value(value)
        if not label or not value or normalize_label(label) in SKIP_LABELS:
            return
        if is_junk_pair(label, value):
            return
        if len(value) > 800 or len(label) > 80:
            return
        if normalize_label(label) == normalize_label(value):
            return
        key = (normalize_label(label), value.lower())
        if key in seen:
            return
        field = alias_lookup.get(normalize_label(label))
        for existing in pairs:
            same_label = normalize_label(existing["label"]) == normalize_label(label)
            same_field = bool(field and existing.get("field") == field)
            if same_label or same_field:
                if len(value) > len(existing["value"]):
                    existing["label"] = label
                    existing["value"] = value
                    existing["field"] = field
                return
        seen.add(key)
        pairs.append({"label": label, "value": value, "field": field})

    index = 0
    while index < len(lines):
        line = lines[index]
        match = LINE_KV.match(line) or LABELED.match(line)
        if match:
            value, index = _consume_value_lines(match.group(1), match.group(2), lines, index + 1)
            add(match.group(1), value)
            continue
        if line.endswith(":") and 1 <= len(line.split()) <= 8:
            label = line.rstrip(":")
            value, consumed = _consume_value_lines(label, "", lines, index + 1)
            if value:
                add(label, value)
                index = consumed
                continue
        attached = False
        for alias in alias_names:
            if alias in COLON_REQUIRED and not re.search(r"[:#]", line):
                continue
            spacer = r"\s+".join(re.escape(part) for part in alias.split())
            found = re.match(rf"^{spacer}\s*[:#\-]?\s+(.+)$", line, re.I)
            if found:
                value, index = _consume_value_lines(alias, found.group(1), lines, index + 1)
                add(alias, value)
                attached = True
                break
        if attached:
            continue
        norm = normalize_label(line.rstrip(":"))
        if norm in alias_lookup and index + 1 < len(lines):
            nxt = lines[index + 1]
            field_name = alias_lookup[norm]
            if (
                norm not in COLON_REQUIRED
                and not LINE_KV.match(nxt)
                and not (field_name in MONEY_FIELDS and not MONEY_RE.search(nxt))
                and nxt.lower().split(":", 1)[0].strip() not in alias_lookup
            ):
                value, index = _consume_value_lines(line.rstrip(":"), nxt, lines, index + 2)
                add(line.rstrip(":"), value)
                continue
        index += 1

    _parse_inline_key_values(text, add)
    return pairs


def parse_line_items(text: str) -> List[Dict[str, str]]:
    items = []
    for line in text.splitlines():
        match = ITEM_LINE.match(line.strip())
        if not match:
            continue
        desc = match.group("desc").strip()
        if normalize_label(desc) in {
            "description", "item", "qty", "amount", "total", "price",
            "subtotal", "vat", "gst", "tax", "discount", "shipping", "freight",
        }:
            continue
        if re.match(
            r"^(?:subtotal|total|grand total|amount due|balance due|vat|gst|tax|discount|shipping)\b",
            desc,
            re.I,
        ):
            continue
        items.append(
            {
                "description": desc,
                "quantity": match.group("qty"),
                "amount": match.group("amount").strip(),
            }
        )
    return items[:50]


def apply_key_values(
    fields: Dict[str, Any],
    pairs: List[Dict[str, str]],
    category: DocumentCategory | None = None,
) -> Dict[str, Any]:
    allowed = allowed_fields_for(category)
    for pair in pairs:
        field_name = pair.get("field")
        if not field_name or field_name not in allowed:
            continue
        if field_name in {"date"} and fields.get("invoice_date"):
            continue
        value = pair["value"]
        if field_name in MONEY_FIELDS:
            if is_heading(value):
                continue
            value = polish_money(value) or value
        if value_is_better(fields.get(field_name), value, field_name):
            fields[field_name] = value
    return fields


def polish_fields(
    fields: Dict[str, Any],
    category: DocumentCategory,
    pairs: List[Dict[str, str]] | None = None,
) -> Dict[str, Any]:
    cleaned: Dict[str, Any] = {}
    allowed = allowed_fields_for(category)
    for key, value in (fields or {}).items():
        if key in DROP_FROM_READABLE:
            continue
        if key not in allowed and key != "title":
            continue
        if key == "title" and category not in TITLE_CATEGORIES:
            continue
        if isinstance(value, str):
            value = clip_field_value(value)
            if key in MONEY_FIELDS:
                value = polish_money(value) or value
        if value in (None, "", [], {}):
            continue
        if key in {"vendor", "merchant", "bank_name", "company", "title"} and is_heading(str(value)):
            continue
        if key == "address" and re.match(r"^(you|we|the|this|our)\b", str(value), re.I):
            continue
        cleaned[key] = value
    if pairs:
        cleaned = apply_key_values(cleaned, pairs, category)
    if cleaned.get("date") and cleaned.get("invoice_date"):
        if normalize_label(str(cleaned["date"])) in normalize_label(str(cleaned["invoice_date"])):
            cleaned.pop("date", None)
    if cleaned.get("total") and cleaned.get("invoice_date"):
        # A date accidentally stored as total is rare; keep money-only totals.
        if not MONEY_RE.search(str(cleaned["total"])):
            cleaned.pop("total", None)
    return cleaned


def group_entities(entities: List[Dict[str, Any]]) -> Dict[str, List[str]]:
    grouped: Dict[str, List[str]] = {
        "emails": [],
        "phones": [],
        "dates": [],
        "amounts": [],
        "ibans": [],
        "urls": [],
    }
    mapping = {
        "email": "emails",
        "phone": "phones",
        "date": "dates",
        "amount": "amounts",
        "iban": "ibans",
        "url": "urls",
    }
    for entity in entities:
        bucket = mapping.get(entity.get("type", ""))
        if not bucket:
            continue
        value = str(entity.get("value") or "").strip()
        if value and value not in grouped[bucket]:
            grouped[bucket].append(value)
    return {key: values for key, values in grouped.items() if values}


def humanize(key: str) -> str:
    return key.replace("_", " ").strip()


def build_summary(category: DocumentCategory, fields: Dict[str, Any], filename: str = "") -> str:
    bits: List[str] = [humanize(category.value).title()]
    if fields.get("title") and category not in {DocumentCategory.INVOICE, DocumentCategory.RECEIPT}:
        bits.append(pretty_value(fields["title"])[:90])
    source = fields.get("vendor") or fields.get("merchant") or fields.get("company") or fields.get("bank_name")
    if source and not is_heading(str(source)):
        bits.append(f"from {pretty_value(source)}")
    if fields.get("full_name"):
        bits.append(pretty_value(fields["full_name"]))
    if fields.get("invoice_number"):
        bits.append(f"#{pretty_value(fields['invoice_number'])}")
    if fields.get("total"):
        bits.append(pretty_value(fields["total"]))
    if fields.get("email") and not fields.get("invoice_number"):
        bits.append(pretty_value(fields["email"]))
    return " · ".join(str(bit) for bit in bits if bit)


def build_information(fields: Dict[str, Any], category: DocumentCategory) -> Dict[str, str]:
    information: Dict[str, str] = {}
    keys = [key for key in FIELD_ORDER if key in fields]
    keys.extend(key for key in fields if key not in keys and key not in DROP_FROM_READABLE)
    if "title" in keys and category not in TITLE_CATEGORIES:
        keys = [key for key in keys if key != "title"]
    for key in keys:
        label = pretty_label(key)
        value = pretty_value(fields[key])
        if not value or is_junk_pair(label, value):
            continue
        if key in MONEY_FIELDS:
            value = polish_money(value) or value
        if label not in information:
            information[label] = value
    return information


def build_extracted_document(
    *,
    document_id: str,
    filename: str,
    category: DocumentCategory,
    category_confidence: float,
    category_scores: Dict[str, float],
    language: str,
    confidence: float,
    completeness: float,
    page_count: int,
    word_count: int,
    fields: Dict[str, Any],
    entities: List[Dict[str, Any]],
    key_values: List[Dict[str, str]],
    line_items: List[Dict[str, str]],
    text: str,
) -> Dict[str, Any]:
    fields = polish_fields(fields, category, key_values)
    information = build_information(fields, category)
    info_labels = {normalize_label(label) for label in information}
    for item in key_values:
        label = pretty_label(item.get("label") or "")
        value = pretty_value(item.get("value") or "")
        if not label or not value or is_junk_pair(label, value):
            continue
        if normalize_label(label) in info_labels:
            continue
        if item.get("field") or is_form_pair(label, value):
            information[label] = value
            info_labels.add(normalize_label(label))
    for location in parse_locations(text):
        if normalize_label("location") not in info_labels:
            information["Location"] = location
            info_labels.add(normalize_label("location"))
            break
    grouped = group_entities(entities)
    contents, lists = parse_contents(text)
    extra_labels: List[str] = []
    for item in key_values:
        label = pretty_label(item.get("label") or "")
        value = pretty_value(item.get("value") or "")
        if not label or not value:
            continue
        if normalize_label(label) in info_labels:
            continue
        extra_labels.append(f"{label}: {value}")
    unlabeled = collect_unlabeled(text, information, contents, lists, grouped, line_items)
    for extra in extra_labels:
        if extra not in unlabeled:
            unlabeled.append(extra)
    leftover = missing_token_text(
        text, information, contents, lists, grouped, line_items, unlabeled, extra_labels, key_values
    )
    if leftover:
        unlabeled.append(leftover)
    lines = [line.strip() for line in (text or "").splitlines() if line.strip()]
    completeness = document_completeness(
        text, information, contents, lists, grouped, line_items, unlabeled, lines
    )
    payload: Dict[str, Any] = {
        "schema": "smartdocs.extraction.v2",
        "summary": build_summary(category, fields, filename),
        "type": humanize(category.value).title(),
        "information": information,
        "contents": contents,
        "lists": lists,
        "unlabeled": unlabeled,
        "recognized_lines": lines,
        "line_items": line_items,
        "contacts": {
            "emails": grouped.get("emails", []),
            "phones": grouped.get("phones", []),
            "urls": grouped.get("urls", []),
        },
        "dates": grouped.get("dates", []),
        "amounts": grouped.get("amounts", []),
        "ibans": grouped.get("ibans", []),
        "recognized_text": text,
        "file": {
            "id": document_id,
            "name": filename,
            "language": language_name(language),
            "pages": page_count,
            "words": word_count or len((text or "").split()),
            "ocr_confidence": as_percent(confidence),
            "type_confidence": as_percent(category_confidence),
            "completeness": as_percent(completeness),
        },
    }
    return _drop_empty(payload)


def extracted_from_result(row: Any, filename: str = "") -> Dict[str, Any]:
    return refresh_extraction(row, filename)[1]


def refresh_extraction(row: Any, filename: str = ""):
    from .classify import classify_and_extract

    extraction = classify_and_extract(getattr(row, "raw_text", "") or "")
    payload = build_extracted_document(
        document_id=getattr(row, "document_id", ""),
        filename=filename,
        category=extraction.category,
        category_confidence=extraction.category_confidence,
        category_scores=extraction.category_scores,
        language=getattr(row, "language", None) or "en",
        confidence=getattr(row, "confidence", 0) or 0,
        completeness=extraction.completeness,
        page_count=getattr(row, "page_count", 1) or 1,
        word_count=getattr(row, "word_count", 0) or len(extraction.text.split()),
        fields=extraction.fields,
        entities=extraction.entities,
        key_values=extraction.key_values,
        line_items=extraction.line_items,
        text=extraction.text,
    )
    marked = str((payload.get("file") or {}).get("completeness") or "").rstrip("%")
    try:
        extraction.completeness = max(extraction.completeness, int(marked or 0) / 100)
    except ValueError:
        pass
    return extraction, payload


INVOICE_ONLY_FIELDS = {
    "invoice_number",
    "invoice_date",
    "vendor",
    "vendor_address",
    "bill_to_address",
    "ship_to_address",
    "tax_id",
    "tax_rate",
}


def allowed_fields_for(category: DocumentCategory | None) -> set:
    allowed = set(UNIVERSAL_FIELDS) | set(GENERIC_DOCUMENT_FIELDS)
    if category in CATEGORY_FIELDS:
        allowed |= CATEGORY_FIELDS[category]
    else:
        allowed |= set(FIELD_ALIASES)
    if category and category != DocumentCategory.INVOICE:
        allowed -= INVOICE_ONLY_FIELDS
    return allowed


def _alias_lookup() -> Dict[str, str]:
    lookup = {}
    weak = COLON_REQUIRED | {"invoice", "inv", "bill", "tax", "date"}
    for field_name, aliases in FIELD_ALIASES.items():
        norm_field = normalize_label(field_name)
        if norm_field not in weak:
            lookup[norm_field] = field_name
        for alias in aliases:
            norm = normalize_label(alias)
            if not norm or norm in weak:
                continue
            lookup[norm] = field_name
    return lookup


def field_break_labels() -> List[str]:
    labels = []
    seen = set()
    for field_name, aliases in FIELD_ALIASES.items():
        for alias in (field_name.replace("_", " "), *aliases):
            norm = normalize_label(alias)
            if not norm or norm in SHORT_BREAK_SKIP or norm in seen:
                continue
            if " " not in norm and (len(norm) < 5 or norm in {"invoice", "total", "email", "phone", "contact", "account"}):
                continue
            seen.add(norm)
            labels.append(r"\s+".join(re.escape(part) for part in norm.split()))
    labels.sort(key=len, reverse=True)
    return labels


def _parse_inline_key_values(text: str, add) -> None:
    labels = field_break_labels()
    if not labels:
        return
    stop = rf"(?=\s+(?:{'|'.join(labels)})\b|$|\n)"
    for alias in labels:
        plain = alias.replace(r"\s+", " ")
        if normalize_label(plain) in COLON_REQUIRED:
            continue
        match = re.search(rf"(?i)(?<!\w){alias}\s*[:#\-]?\s+(.+?){stop}", text)
        if match:
            add(plain, match.group(1))


def _drop_empty(value: Any) -> Any:
    if isinstance(value, dict):
        cleaned = {key: _drop_empty(item) for key, item in value.items()}
        return {key: item for key, item in cleaned.items() if item not in (None, "", [], {})}
    if isinstance(value, list):
        return [item for item in (_drop_empty(item) for item in value) if item not in (None, "", [], {})]
    return value
