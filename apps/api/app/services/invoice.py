"""Professional invoice field and line-item extraction. Assistive — not a posting payload."""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

from .extract import MONEY_RE, clip_field_value, polish_money

INVOICE_NO = re.compile(
    r"\b(?:tax\s+)?inv(?:oice)?\.?\s*(?:no\.?|number|num|#)\s*[:\-]?\s*"
    r"(?!(?:date|due|total|amount|to|from)\b)"
    r"([A-Z0-9][A-Z0-9/-]*\d[A-Z0-9/-]*)",
    re.I,
)
INVOICE_CODE = re.compile(r"\b((?:INV|INVOICE|INVNO)[-/ ]\d{2,}[A-Z0-9/-]*)\b", re.I)
NOT_INVOICE = re.compile(
    r"about the opportunity|job description|curriculum vitae|\bresume\b|"
    r"learning objectives|workshop agenda|hereinafter|the parties|"
    r"\bquotation\b|quote\s*(?:no|number|#)|estimate\s*(?:no|number)|"
    r"purchase order|packing list|delivery note|credit note|"
    r"statement of account|bank statement|"
    r"thank you for shopping|executive summary|minutes of|meeting notes|"
    r"policy handbook|\bcurriculum\b",
    re.I,
)
LEGAL_SUFFIX = re.compile(
    r"\b(?:pte\.?\s+ltd\.?|pty\.?\s+ltd\.?|co\.?\s+ltd\.?|limited|ltd\.?|inc\.?|llc|"
    r"gmbh|plc|b\.?v\.?|n\.?v\.?|s\.a\.s?\.?|corp\.?)\b",
    re.I,
)
LEGAL_ENTITY = re.compile(
    r"\b(?:pte\.?\s+ltd\.?|pty\.?\s+ltd\.?|co\.?\s+ltd\.?|limited|ltd\.?|inc\.?|llc|"
    r"gmbh|plc|b\.?v\.?|n\.?v\.?|s\.a\.s?\.?|corp\.?|company|trading|holdings|group|"
    r"partners|supplies|services)\b",
    re.I,
)
TAX_RATE = re.compile(
    r"\b(?:vat|gst|sales\s+tax|ppn|tax)\s*(?:rate)?\s*[:\-(]?\s*(\d{1,2}(?:\.\d{1,2})?)\s*%",
    re.I,
)
CURRENCY_CODE = re.compile(r"\b(USD|EUR|GBP|AUD|CAD|SGD|IDR|JPY|CHF|NZD|HKD|CNY|MYR|THB|PHP|INR)\b")
PARTY_STOP = re.compile(
    r"^(?:invoice\s*(?:no|number|#|date)|due\s*date|bill\s*to|ship\s*to|sold\s*to|"
    r"po\s*(?:no|number|#)|purchase\s+order|payment\s*terms|subtotal|total|"
    r"amount\s*due|description|qty|quantity|item|bank|iban|swift|email|phone|"
    r"tax\s*invoice|gst\s*no|vat\s*no)\b",
    re.I,
)
TOTAL_LABELS = (
    r"amount\s+due",
    r"balance\s+due",
    r"grand\s+total",
    r"invoice\s+total",
    r"total\s+amount\s+due",
    r"total\s+amount",
    r"amount\s+payable",
    r"net\s+payable",
    r"please\s+pay",
    r"total\s+due",
)
SUMMARY_ROW = re.compile(
    r"^(?:subtotal|sub\s*total|total|grand\s+total|amount\s+due|balance\s+due|"
    r"vat|gst|tax|ppn|discount|shipping|freight|delivery|postage|invoice\s+total|"
    r"amount\s+payable|net\s+payable)\b",
    re.I,
)
LINE_HEADER = re.compile(
    r"^(?:description|item|particulars|qty|quantity|unit(?:\s+price)?|rate|amount|price|total)\b",
    re.I,
)
LINE_FOUR = re.compile(
    r"^(?P<desc>.{3,90}?)\s+(?P<qty>\d+(?:[.,]\d{1,3})?)\s+"
    r"(?P<unit>(?:USD|EUR|GBP|SGD|AUD|CAD|IDR|Rp|\$|€|£)?\s*[\d,]+(?:\.\d{2})?)\s+"
    r"(?P<amount>(?:USD|EUR|GBP|SGD|AUD|CAD|IDR|Rp|\$|€|£)?\s*[\d,]+(?:\.\d{2})?)\s*$",
    re.I,
)
LINE_THREE = re.compile(
    r"^(?P<desc>.{3,90}?)\s+(?P<qty>\d+(?:[.,]\d{1,3})?)\s+"
    r"(?P<amount>(?:USD|EUR|GBP|SGD|AUD|CAD|IDR|Rp|\$|€|£)?\s*[\d,]+(?:\.\d{2})?)\s*$",
    re.I,
)
LINE_TIMES = re.compile(
    r"^(?P<desc>.{3,90}?)\s+(?P<qty>\d+(?:[.,]\d{1,3})?)\s*[x×]\s+"
    r"(?P<unit>(?:USD|EUR|GBP|SGD|AUD|CAD|IDR|Rp|\$|€|£)?\s*[\d,]+(?:\.\d{2})?)"
    r"(?:\s+(?P<amount>(?:USD|EUR|GBP|SGD|AUD|CAD|IDR|Rp|\$|€|£)?\s*[\d,]+(?:\.\d{2})?))?\s*$",
    re.I,
)
SKIP_VENDOR = re.compile(
    r"invoice|receipt|statement|page\b|^no\b|^date\b|total|^vat\b|^gst\b|"
    r"amount due|bill to|ship to|email|phone|tel\b|fax|www\.|http",
    re.I,
)


def extract_invoice(text: str, fields: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    result = dict(fields or {})
    lines = [line.strip() for line in (text or "").splitlines() if line.strip()]

    number = invoice_number(text)
    if number:
        result["invoice_number"] = number

    vendor = vendor_name(lines, text) or result.get("vendor")
    if vendor:
        result["vendor"] = vendor

    vendor_addr = party_address(lines, ("from", "supplier", "seller", "issued by"), vendor)
    if vendor_addr:
        result["vendor_address"] = vendor_addr

    bill_name, bill_addr = party_block(lines, ("bill to", "billed to", "sold to", "customer", "client"))
    if bill_name:
        result["bill_to"] = bill_name
    if bill_addr:
        result["bill_to_address"] = bill_addr

    ship_name, ship_addr = party_block(lines, ("ship to", "deliver to", "delivery to"))
    if ship_name:
        result["ship_to"] = ship_name
    if ship_addr:
        result["ship_to_address"] = ship_addr

    result["invoice_date"] = (
        labeled(text, r"invoice\s*date|issue\s*date|date of issue|billing date|date of invoice")
        or result.get("invoice_date")
    )
    result["due_date"] = labeled(text, r"due date|payment due|pay by|due on") or result.get("due_date")
    result["po_number"] = labeled(text, r"po(?:\s*(?:no\.?|number|#))?|purchase\s+order") or result.get("po_number")
    terms = labeled(text, r"payment terms|terms(?:\s+of\s+payment)?") or result.get("payment_terms")
    if not terms:
        found = re.search(r"\b(net\s+\d{1,3}(?:\s+days)?)\b", text or "", re.I)
        terms = found.group(1) if found else None
    if terms:
        result["payment_terms"] = terms

    result["tax_id"] = labeled(text, r"tax\s*id|vat\s*(?:no|number)|gst\s*(?:no|number)|npwp|tax\s*no") or result.get(
        "tax_id"
    )
    rate = TAX_RATE.search(text or "")
    if rate:
        result["tax_rate"] = f"{rate.group(1)}%"

    result["subtotal"] = money_label(text, r"sub[\s-]?total|net amount") or result.get("subtotal")
    result["tax"] = money_label(text, r"(?:vat|gst|sales\s+tax|ppn|tax)(?!\s*id)(?!\s*invoice)") or result.get("tax")
    result["discount"] = money_label(text, r"discount|less\s+discount") or result.get("discount")
    result["shipping"] = money_label(text, r"shipping|freight|delivery(?:\s+fee)?|postage") or result.get("shipping")
    labeled_total = money_label(text, r"|".join(TOTAL_LABELS) + r"|(?<![a-z])total(?!\s+items)")
    if labeled_total:
        result["total"] = labeled_total
    elif result.get("total"):
        result["total"] = polish_money(str(result["total"])) or result["total"]

    currency = CURRENCY_CODE.search(text or "")
    if currency:
        result["currency"] = currency.group(1)
    elif result.get("total"):
        from_total = CURRENCY_CODE.search(str(result["total"]))
        if from_total:
            result["currency"] = from_total.group(1)

    result["iban"] = labeled(text, r"iban") or result.get("iban")
    result["swift"] = labeled(text, r"swift|bic") or result.get("swift")
    result["account_number"] = labeled(text, r"account\s*(?:no|number|#)|acct\s*(?:no|number)|a/c\s*no") or result.get(
        "account_number"
    )
    result["account_name"] = labeled(text, r"account\s*name|beneficiary|acct\s*name") or result.get("account_name")
    result["bank_name"] = labeled(text, r"bank(?:\s*name)?") or result.get("bank_name")
    result["payment_method"] = labeled(text, r"payment\s+method|paid\s+by|payment\s+type") or result.get(
        "payment_method"
    )
    result["reference"] = labeled(text, r"(?:your|our)\s+ref(?:erence)?|reference") or result.get("reference")

    for key, addr_key in (
        ("vendor", "vendor_address"),
        ("bill_to", "bill_to_address"),
        ("ship_to", "ship_to_address"),
    ):
        name, leftover = split_party_name(str(result.get(key) or ""))
        if name:
            result[key] = name
        if leftover and not result.get(addr_key):
            result[addr_key] = leftover

    return {key: value for key, value in result.items() if value not in (None, "", [])}


def split_party_name(value: str) -> Tuple[str, Optional[str]]:
    raw = clip_field_value(value or "")
    if not raw:
        return "", None
    match = LEGAL_SUFFIX.search(raw)
    if match:
        name = clip_field_value(raw[: match.end()])
        leftover = clip_field_value(raw[match.end() :])
        return name, leftover or None
    parts = raw.split()
    for index, part in enumerate(parts):
        if index > 0 and re.match(r"^\d", part):
            name = " ".join(parts[:index])
            leftover = " ".join(parts[index:])
            return name, leftover or None
    if "," in raw:
        name, leftover = raw.split(",", 1)
        return clip_field_value(name), clip_field_value(leftover) or None
    return raw, None


def invoice_number(text: str) -> Optional[str]:
    match = INVOICE_NO.search(text or "")
    if match:
        return clip_field_value(match.group(1))
    if re.search(r"\binvoice\b", text or "", re.I):
        match = INVOICE_CODE.search(text or "")
        if match:
            return clip_field_value(match.group(1).replace(" ", ""))
    return None


def invoice_evidence(text: str) -> Tuple[float, int]:
    """Return (classification score, independent cue count). Zero means do not treat as an invoice."""
    raw = text or ""
    lowered = raw.lower()
    has_invoice_word = bool(re.search(r"\binvoice\b", lowered))
    strong = 0
    medium = 0
    if re.search(r"\b(?:tax|commercial|proforma|pro\s*forma)\s+invoice\b", lowered):
        strong += 1
    if INVOICE_NO.search(raw):
        strong += 1
    elif has_invoice_word and INVOICE_CODE.search(raw):
        strong += 1
    if re.search(r"\binvoice\s*date\b", lowered) and re.search(r"\bdue\s+date\b", lowered):
        medium += 1
    if re.search(r"\b(?:amount due|balance due|grand total)\b", lowered) and MONEY_RE.search(raw):
        medium += 1
    if re.search(r"\bbill\s+to\b", lowered) and has_invoice_word:
        medium += 1
    if re.search(r"\b(?:subtotal|sub[\s-]?total)\b", lowered) and re.search(r"\b(?:vat|gst|sales\s+tax)\b", lowered):
        medium += 1
    if re.search(r"\b(?:qty|quantity)\b", lowered) and re.search(r"\bunit\s+price\b", lowered) and has_invoice_word:
        medium += 1
    cues = strong + medium
    blocked = bool(NOT_INVOICE.search(raw)) and strong == 0
    if blocked or cues == 0:
        return 0.0, cues
    if strong == 0:
        # "Bill to" or "amount due" alone is not an invoice; need two medium cues
        # and the word invoice (as in invoice date / invoice total).
        if medium >= 2 and has_invoice_word:
            return float(3 + min(medium, 2)), cues
        return 0.0, cues
    return float(4 + min(cues, 4)), cues


def vendor_name(lines: List[str], text: str) -> Optional[str]:
    labeled_vendor = labeled(text, r"vendor|supplier|seller|from\s+company|issued\s+by|from(?=\s*:)")
    if labeled_vendor and LEGAL_ENTITY.search(labeled_vendor):
        return clip_field_value(labeled_vendor.split(",")[0])
    if labeled_vendor and 3 < len(labeled_vendor) < 80:
        return clip_field_value(labeled_vendor.split(",")[0])
    heading = re.compile(r"^(?:tax\s+)?(?:invoice|commercial\s+invoice|tax\s+invoice)\b[:\s]*", re.I)
    for line in lines[:14]:
        candidate = heading.sub("", line).strip(" :-")
        if not candidate or SKIP_VENDOR.search(candidate) or ":" in candidate:
            continue
        if PARTY_STOP.match(candidate):
            break
        if re.match(r"^[A-Z]{1,12}[-/]?\d{2,}", candidate):
            continue
        if 3 < len(candidate) < 90 and LEGAL_ENTITY.search(candidate):
            return clip_field_value(candidate)
    for line in lines[:10]:
        candidate = heading.sub("", line).strip(" :-")
        if not candidate or SKIP_VENDOR.search(candidate) or ":" in candidate:
            continue
        if re.search(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", candidate, re.I):
            continue
        if 3 < len(candidate) < 80:
            return clip_field_value(candidate)
    return None


def party_block(lines: List[str], labels: Tuple[str, ...]) -> Tuple[Optional[str], Optional[str]]:
    pattern = re.compile(rf"^(?:{'|'.join(labels)})\s*[:\-]?\s*(.*)$", re.I)
    for index, line in enumerate(lines):
        match = pattern.match(line)
        if not match:
            continue
        block = []
        first = match.group(1).strip()
        if first:
            block.append(first)
        for nxt in lines[index + 1 : index + 6]:
            if PARTY_STOP.match(nxt) or pattern.match(nxt) or ":" in nxt[:24]:
                break
            if MONEY_RE.search(nxt) and SUMMARY_ROW.match(nxt):
                break
            block.append(nxt)
        if not block:
            continue
        name = clip_field_value(block[0])
        address = ", ".join(clip_field_value(part) for part in block[1:] if part)
        return name or None, address or None
    return None, None


def party_address(lines: List[str], labels: Tuple[str, ...], vendor: Optional[str]) -> Optional[str]:
    _, labeled_addr = party_block(lines, labels)
    if labeled_addr:
        return labeled_addr
    if not vendor:
        return None
    for index, line in enumerate(lines[:16]):
        if clip_field_value(line) != clip_field_value(vendor):
            continue
        addr = []
        for nxt in lines[index + 1 : index + 5]:
            if PARTY_STOP.match(nxt) or LEGAL_ENTITY.search(nxt) or ":" in nxt[:24]:
                break
            if re.search(r"\d", nxt) or re.search(r"\b(?:street|st|road|rd|ave|boulevard|blvd|lane|singapore|jakarta)\b", nxt, re.I):
                addr.append(clip_field_value(nxt))
            elif addr:
                addr.append(clip_field_value(nxt))
            else:
                break
        if addr:
            return ", ".join(part for part in addr if part)
    return None


def labeled(text: str, label: str) -> Optional[str]:
    pattern = re.compile(rf"(?:^|\n)\s*(?:{label})\s*[:\-#]\s*([^\n]{{1,240}})", re.I)
    match = pattern.search(text or "")
    if not match:
        pattern = re.compile(rf"(?:^|\n)\s*(?:{label})\s+([A-Z0-9$€£][^\n]{{0,240}})", re.I)
        match = pattern.search(text or "")
    if not match:
        return None
    value = clip_field_value(match.group(1).splitlines()[0])
    return value or None


def money_label(text: str, label: str) -> Optional[str]:
    pattern = re.compile(
        rf"(?:^|\n)\s*(?:{label})\s*[:\-]?\s*(\(?\d{{1,2}}(?:\.\d{{1,2}})?%\s*\)?\s*)?"
        rf"((?:USD|EUR|GBP|SGD|AUD|CAD|IDR|JPY|Rp|\$|€|£)?\s*[\d,]+(?:\.\d{{2}})?)",
        re.I,
    )
    matches = list(pattern.finditer(text or ""))
    if not matches:
        return None
    return polish_money(matches[-1].group(2)) or clip_field_value(matches[-1].group(2))


def parse_invoice_line_items(text: str) -> List[Dict[str, str]]:
    items: List[Dict[str, str]] = []
    for raw in (text or "").splitlines():
        line = raw.strip()
        if not line or LINE_HEADER.match(line) or SUMMARY_ROW.match(line) or PARTY_STOP.match(line):
            continue
        parsed = _parse_item_line(line)
        if not parsed:
            continue
        desc = parsed["description"]
        if SUMMARY_ROW.match(desc) or LINE_HEADER.match(desc):
            continue
        if re.search(r"\b(?:invoice|date|email|phone|iban|swift)\b", desc, re.I) and not re.search(r"\d", desc):
            continue
        items.append(parsed)
        if len(items) >= 50:
            break
    return items


def _parse_item_line(line: str) -> Optional[Dict[str, str]]:
    for pattern in (LINE_TIMES, LINE_FOUR, LINE_THREE):
        match = pattern.match(line)
        if not match:
            continue
        desc = re.sub(r"\s+", " ", match.group("desc")).strip(" .-")
        if len(desc) < 3:
            continue
        item = {
            "description": desc,
            "quantity": match.group("qty"),
            "amount": polish_money(match.group("amount") or match.groupdict().get("unit") or "")
            or (match.group("amount") or match.groupdict().get("unit") or "").strip(),
        }
        unit = match.groupdict().get("unit")
        if unit and match.groupdict().get("amount"):
            item["unit_price"] = polish_money(unit) or unit.strip()
        if not MONEY_RE.search(item["amount"]):
            continue
        return item
    return None
