# Extraction Schema (`smartdocs.extraction.v2`)

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Producer:** `build_extracted_document` in `apps/api/app/services/extract.py`  
**Consumers:** `GET /ocr/{id}`, `GET /ocr/{id}/json`, web OCR page, mobile OCR tab  
**Field dictionary:** [VARIABLES.md](./VARIABLES.md) §7  
**Aligned with source:** 31 August 2026

Empty strings, empty arrays, and empty objects are **dropped** (`_drop_empty`). Clients must tolerate missing keys.

---

## 1. Purpose

The extraction JSON is the operator-facing record of a read file. It is designed so that:

1. A human can file it next to the original (summary + labeled `information`).
2. An integrator can map known keys (`Invoice number`, `Total`) without parsing raw OCR.
3. Nothing important is discarded (`unlabeled`, `recognized_lines`, `recognized_text`).

It is **not** a legal identity record and **not** a guaranteed invoice posting payload (see [Guardrails](./GUARDRAILS.md) BG-01).

---

## 2. Root object

| Key | Type | Required | Meaning |
| --- | --- | --- | --- |
| `schema` | string | yes (when payload non-empty) | Constant `smartdocs.extraction.v2` |
| `summary` | string | if buildable | One-line desk summary |
| `type` | string | yes | Friendly category (`Invoice`, `Passport`, …) |
| `information` | object | if any labels | Friendly label → value |
| `contents` | array | if any | `{ heading, text }` sections |
| `lists` | array | if any | `{ heading, items[] }` |
| `unlabeled` | string[] | if any leftover | Passages not captured elsewhere |
| `recognized_lines` | string[] | if any | Non-empty cleaned lines |
| `line_items` | array | if any | `{ description, quantity, amount }` |
| `contacts` | object | if any | `emails`, `phones`, `urls` arrays |
| `dates` | string[] | if any | Date-like strings |
| `amounts` | string[] | if any | Money-like strings |
| `ibans` | string[] | if any | IBAN strings |
| `recognized_text` | string | if text | Full cleaned text |
| `file` | object | yes when built | Provenance and quality |

---

## 3. `file` object

| Key | Type | Example |
| --- | --- | --- |
| `id` | string (document UUID) | `aa11bb22-…` |
| `name` | string | `inv-4412.jpg` |
| `language` | string (friendly) | `English` |
| `pages` | number | `1` |
| `words` | number | `186` |
| `ocr_confidence` | string percent | `91%` |
| `type_confidence` | string percent | `72%` |
| `completeness` | string percent | `86%` |

Percents are `round(float * 100)` + `%`. Language uses `LANGUAGE_NAMES` (`en` → `English`, `und` → `Unknown`).

---

## 4. `information` labels

Labels are pretty-printed from machine keys (`invoice_number` → `Invoice number`). Order follows `FIELD_ORDER` then remaining keys. Additional key-value pairs from the page that did not map to a machine field are added if they look like form pairs.

See the full key ↔ label table in [VARIABLES.md](./VARIABLES.md) §7.

---

## 5. Example (invoice, abbreviated)

```json
{
  "schema": "smartdocs.extraction.v2",
  "summary": "Invoice · from Northwind Traders · #INV-4412 · $1,240.00",
  "type": "Invoice",
  "information": {
    "Vendor": "Northwind Traders",
    "Invoice number": "INV-4412",
    "Invoice date": "16 Aug 2026",
    "Due date": "30 Aug 2026",
    "Total": "$1,240.00",
    "Currency": "USD",
    "Email": "ap@northwind.example"
  },
  "line_items": [
    {
      "description": "A4 paper, case",
      "quantity": "10",
      "amount": "$400.00"
    }
  ],
  "contacts": {
    "emails": ["ap@northwind.example"]
  },
  "dates": ["16 Aug 2026", "30 Aug 2026"],
  "amounts": ["$400.00", "$1,240.00"],
  "recognized_text": "Tax Invoice\nInvoice No: INV-4412\n…",
  "file": {
    "id": "aa11bb22-cc33-4d44-8e55-ff6677889900",
    "name": "inv-4412.jpg",
    "language": "English",
    "pages": 1,
    "words": 186,
    "ocr_confidence": "91%",
    "type_confidence": "72%",
    "completeness": "86%"
  }
}
```

---

## 6. Versioning

| Schema id | Status |
| --- | --- |
| `smartdocs.extraction.v2` | Current |

Breaking changes (rename/remove keys, change percent encoding) require `v3` and a changelog entry. Additive optional keys may appear in v2 if documented in VARIABLES.md.

The API also returns machine `fields` and `entities` beside `extracted` on `OcrResultOut`. Integrators who want stable **human** labels should prefer `extracted.information`. Integrators who want stable **snake_case** keys should prefer `fields`.
