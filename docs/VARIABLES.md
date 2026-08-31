# Variables Catalog

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Purpose:** Canonical dictionary of product, domain, and configuration variables. Every row includes the identifier used in code, a friendly name for stakeholders, a definition, a formula (or assignment rule), where the value appears, and a realistic example.  
**Aligned with source:** 31 August 2026

Related: [Extraction schema](./EXTRACTION_SCHEMA.md), [Data model](./DATA_MODEL.md), [Metrics](./METRICS.md), [API](./API.md).

---

## How to read this catalog

| Column | Meaning |
| --- | --- |
| **Variable name** | Identifier in code, JSON, SQL, or environment. Use this name in tickets and schemas. |
| **Friendly name** | Phrase used in the UI or in conversation. |
| **Definition** | What the value represents. |
| **Formula** | How it is produced. “Assigned” means set directly. “User input” means the operator types or selects it. “System generated” means the platform assigns it. |
| **Location in the apps** | Persistence, API, and screens. |
| **Example** | A realistic value from a working workspace. |

Numeric ratios in the database are stored as **0–1 floats**. The UI and extraction JSON often display them as **percentages**.

---

## 1. Relationship charts

### 1.1 How core records connect

```mermaid
flowchart LR
  User -->|owns| Document
  User -->|owns| Job
  User -->|optional encrypted| groq_api_key_encrypted
  Document -->|input of| Job
  Job -->|output_document_id| OutputDoc[Document kind pdf / merged_pdf / converted]
  Job -->|ocr_result_id| OcrResult
  Document -->|has at most one| OcrResult
  OcrResult -->|extracted JSON| ExtractionV2[smartdocs.extraction.v2]
  Document -->|optional| DocumentInsight
  Document -->|thread| DocumentChatMessage
  Document -->|optional| DocumentQuiz
  Document -->|soft delete| deleted_at
  deleted_at -->|hides from| LibraryList[Library list]
  deleted_at -->|still counted in| StatsOverview
  groq_api_key_encrypted -->|required for| DocumentInsight
  groq_api_key_encrypted -->|required for| DocumentChatMessage
  groq_api_key_encrypted -->|required for| DocumentQuiz
  OcrResult -->|raw_text and fields| DocumentInsight
  Document -->|size_bytes, extension| StatsOverview
  Job -->|type, duration_ms| StatsOverview
  OcrResult -->|confidence, completeness, category| StatsOverview
```

### 1.2 How extraction variables are derived

```mermaid
flowchart TD
  FileBytes[Document bytes on disk] --> OCREngine[run_ocr]
  OCREngine --> raw_text
  OCREngine --> ocr_confidence[confidence]
  OCREngine --> page_count
  OCREngine --> provider[job.meta.provider]
  raw_text --> clean_ocr_text
  clean_ocr_text --> classify_and_extract
  classify_and_extract --> category
  classify_and_extract --> category_scores
  classify_and_extract --> category_confidence
  classify_and_extract --> fields
  classify_and_extract --> entities
  classify_and_extract --> key_values
  classify_and_extract --> line_items
  fields --> information
  entities --> contacts
  entities --> dates
  entities --> amounts
  entities --> ibans
  key_values --> information
  clean_ocr_text --> contents
  clean_ocr_text --> lists
  clean_ocr_text --> unlabeled
  information --> completeness
  contents --> completeness
  lists --> completeness
  unlabeled --> completeness
  raw_text --> completeness
  category --> type[extracted.type]
  fields --> summary[extracted.summary]
  completeness --> file.completeness
  ocr_confidence --> file.ocr_confidence
  category_confidence --> file.type_confidence
```

### 1.3 How statistics variables are derived

```mermaid
flowchart TD
  Documents[Document rows for user_id] --> Scope{stats.scope}
  Scope -->|existing| Active[deleted_at is null]
  Scope -->|deleted| Removed[deleted_at set plus orphan job ids]
  Scope -->|all| Combined[Active plus Removed]
  Active --> total_documents
  Removed --> total_documents
  Combined --> total_documents
  Documents --> total_storage_bytes
  Documents --> file_types
  Documents --> timeline.uploads
  Documents --> total_pdfs
  Documents --> library.kinds
  Jobs[Job rows for user_id] --> jobs.total
  Jobs --> jobs.success_rate
  Jobs --> avg_processing_ms
  Jobs --> timeline.conversions
  Jobs --> timeline.merges
  Jobs --> timeline.ocr_jobs
  OCR[OcrResult rows in scope] --> avg_ocr_confidence
  OCR --> avg_completeness
  OCR --> languages
  OCR --> categories
  OCR --> top_fields
  OCR --> top_entity_types
  OCR --> confidence_buckets
  OCR --> ocr_volume
  Insights[DocumentInsight in scope] --> engagement.documents_with_brief
  Chat[DocumentChatMessage in scope] --> engagement.documents_with_chat
  Quiz[DocumentQuiz in scope] --> engagement.documents_with_quiz
```

### 1.4 Language-model variable flow

```mermaid
flowchart LR
  User --> groq_api_key_encrypted
  User --> groq_model
  groq_api_key_encrypted --> configured[groq_configured]
  Document --> document_plain_text
  OcrResult --> document_plain_text
  document_plain_text --> MAX_CONTEXT_CHARS
  groq_model --> resolve_model
  resolve_model --> chat_completion
  groq_api_key_encrypted --> chat_completion
  chat_completion --> summary
  chat_completion --> answer
  chat_completion --> DocumentQuiz
  AskRequest.question --> DocumentChatMessage
  answer --> DocumentChatMessage
  DocumentQuiz --> public_question
  public_question --> mastery[compute_mastery]
  QuizAnswerRequest --> apply_answer
  apply_answer --> DocumentQuiz
```

### 1.5 How identity variables connect

```mermaid
flowchart LR
  UserCreate --> User
  UserLogin --> access_token
  User --> access_token
  UserProfileUpdate --> User.name
  PasswordChange --> User.hashed_password
  User.hashed_password --> verify_password
  verify_password --> access_token
  User --> groq_configured
  User.name --> Chrome[Workspace chrome / rail]
  groq_configured --> ModelChip[Model on chip]
```

---

## 2. Identity and session

| Variable name | Friendly name | Definition | Formula | Location in the apps | Example |
| --- | --- | --- | --- | --- | --- |
| `User.id` | Operator ID | Stable unique identifier for the workspace operator. | System generated UUID v4 string. | Table `users.id`; JWT `sub`; web/mobile `User.id`. | `3f2c1a90-8b44-4c1e-9d77-0a1b2c3d4e5f` |
| `User.email` | Email | Login identifier. Stored lowercase. Unique. | User input, normalized with `.lower()`. | `users.email`; `/auth/register`; `/auth/login`; `/auth/me`; sidebar. | `amina@sharedservices.example` |
| `User.name` | Display name | Name shown in the workspace chrome. | User input at register; updatable via `PATCH /auth/me`. Trimmed; length 1–120 after strip. Blank after trim → 422. | `users.name`; `/auth/me`; `PATCH /auth/me`; Settings Profile; web sidebar / mobile signed-in card. | `Amina Okonkwo` |
| `User.hashed_password` | Password hash | bcrypt hash of the password. Never returned by the API. | `hash_password(password)` via passlib bcrypt. Replaced on `POST /auth/password`. | `users.hashed_password` only. | `$2b$12$…` (not displayed) |
| `password` | Password | Secret used at register and login. | User input; minimum 8 characters. | Register and login forms; `UserCreate.password`. | `correct-horse` (never logged) |
| `current_password` | Current password | Existing secret supplied to authorize a password change. | User input; verified with `verify_password`. Wrong value → 401. | Settings Password; `PasswordChange.current_password`. | (never logged) |
| `new_password` | New password | Replacement sign-in secret. | User input; minimum 8 characters. Must differ from `current_password` (400 if equal). Stored as bcrypt only. | Settings Password; `PasswordChange.new_password`. | (never logged) |
| `passwordStrength` | Password strength score | Client-only hint for the new-password field. | `0` empty; `1` length < 8; `2` length 8–11; `3` length ≥ 12. Does not change API validation. | Web and mobile Settings Password meter (stamp / sepia / forest). | `2` |
| `PROFILE_UPDATED_EVENT` | Profile updated event | Browser event so the rail refreshes after a name save. | Assigned `"sdh-profile-updated"`; `emitProfileUpdated()` after successful `PATCH /auth/me`. | `apps/web/src/lib/api.ts`; app layout. | `sdh-profile-updated` |
| `User.created_at` | Account created | Timestamp when the operator row was inserted. | Database `now()` on insert. | `users.created_at`; `/auth/me`. | `2026-08-16T09:12:00+00:00` |
| `access_token` | Access token | JWT authorizing API calls. | `jwt.encode({sub: User.id, exp}, SECRET_KEY, HS256)`. | `/auth/register`, `/auth/login`; web `localStorage.sdh_token`; mobile SecureStore `sdh_token`. | `eyJhbGciOiJIUzI1NiJ9…` |
| `token_type` | Token type | OAuth-style type for the access token. | Assigned `"bearer"`. | `TokenResponse.token_type`. | `bearer` |
| `exp` | Token expiry | Instant after which the JWT is rejected. | `now_utc + ACCESS_TOKEN_EXPIRE_MINUTES`. | JWT claim; default 10,080 minutes (7 days). | Unix timestamp 7 days ahead |
| `groq_configured` | Language model connected | Whether the operator has a stored Groq key. | `bool(User.groq_api_key_encrypted)`. | `/auth/me`; Settings status; Q&A gate. | `true` |
| `DEMO_EMAIL` | Demo email | Seeded evaluation account. | Assigned `demo@example.com` when `DEMO_SEED=true`. | `apps/api/app/seed.py`; landing page; README. | `demo@example.com` |
| `DEMO_PASSWORD` | Demo password | Seeded evaluation password. | Assigned `demo1234` when seeding. | Seed module; landing; README. Local/demo only. | `demo1234` |

---

## 3. Documents

| Variable name | Friendly name | Definition | Formula | Location in the apps | Example |
| --- | --- | --- | --- | --- | --- |
| `Document.id` | Document ID | Identifier of an original or generated file. | System generated UUID v4. | `documents.id`; `/documents`; job `input_document_ids`. | `aa11bb22-…` |
| `Document.user_id` | Owner | Operator who owns the file. | Assigned from authenticated `User.id`. | `documents.user_id` (indexed). | Same as `User.id` |
| `Document.filename` | File name | Stored display name. | Assigned from upload filename or job output name. | Library, convert, merge, OCR lists. | `tax-invoice-4412.pdf` |
| `Document.original_filename` | Original file name | Name used for downloads. | Assigned at upload or output creation. | Download `Content-Disposition`; library. | `tax-invoice-4412.pdf` |
| `Document.mime_type` | Media type | MIME type of the bytes. | Upload `content_type` or `MIME_BY_EXT[extension]`, else `application/octet-stream`. | `documents.mime_type`; download `media_type`. | `application/pdf` |
| `Document.extension` | File extension | Lowercase suffix including the dot. | `normalize_ext(filename)`. | `documents.extension`; stats `file_types`. | `.pdf` |
| `Document.size_bytes` | File size | Byte length of the stored object. | `len(upload bytes)` or `dest.stat().st_size`. | Library; stats `total_storage_bytes`. | `248833` |
| `Document.storage_key` | Storage key | Object path inside `STORAGE_DIR`. | `{user_id}/originals/{id}{ext}` or `{user_id}/outputs/{job_id}{ext}`. | `documents.storage_key`; `LocalStorage`. | `3f2c…/originals/aa11….jpg` |
| `Document.kind` | Document kind | Role of the file in the pipeline. | Enum: `original`, `pdf`, `merged_pdf`, `ocr_source`, `converted`. | `documents.kind`; convert/merge outputs. | `merged_pdf` |
| `Document.page_count` | Page count | Number of PDF pages when known. | `pdf_page_count` or image-frame count; nullable for some originals. | Document detail; job `meta.page_count`. | `3` |
| `Document.source_job_id` | Source job | Job that produced this output, if any. | Assigned to `Job.id` on convert/merge output. | `documents.source_job_id`. | `job-uuid` |
| `Document.created_at` | Uploaded / created | When the row was created. | Database `now()`. | Library dates; timeline `uploads`. | `2026-08-16T10:01:00+00:00` |
| `Document.deleted_at` | Deleted at | When the file was soft-deleted. Null while the file is in the active library. | Assigned `now_utc` on delete. | `documents.deleted_at` (indexed); not on `DocumentOut`. | `2026-08-20T12:04:00+00:00` |
| `has_ocr` | Has OCR | Whether extraction exists for this document. | `exists(OcrResult where document_id = Document.id)`. | `DocumentOut.has_ocr`; library badges. | `true` |
| `ocr_category` | Document type | Classified type after OCR. | `OcrResult.category` for this document, else null. | `DocumentOut.ocr_category`; library, OCR, Q&A lists. | `invoice` |
| `max_upload_mb` | Maximum upload size | Largest accepted upload, in mebibytes. | Configuration; default `50`. Reject if `len(data) > max_upload_mb * 1024 * 1024`. | `.env` `MAX_UPLOAD_MB`; upload API 413. | `50` |

### 3.1 Document kind values

| Variable name | Friendly name | Definition | Formula | Location | Example use |
| --- | --- | --- | --- | --- | --- |
| `original` | Original | File the operator uploaded. | Assigned on upload. | Library | Phone JPEG |
| `pdf` | PDF output | Convert job wrote a PDF. | Assigned when export extension is `.pdf`. | Convert download | `invoice.pdf` |
| `merged_pdf` | Merged packet | Merge job wrote a PDF. | Assigned in `_run_merge`. | Merge download | `packet.pdf` |
| `converted` | Converted export | Non-PDF convert output (Word, ZIP of images, …). | Assigned when extension is not `.pdf`. | Convert download | `invoice.docx` |
| `ocr_source` | OCR source | Reserved kind for OCR working copies. | Enum member; not always written in 1.0.0. | Model enum | — |

---

## 4. Jobs

| Variable name | Friendly name | Definition | Formula | Location in the apps | Example |
| --- | --- | --- | --- | --- | --- |
| `Job.id` | Job ID | Identifier of a convert, merge, or OCR run. | System generated UUID v4. | `/jobs`, `/jobs/{id}`; Overview table. | `c0ffee00-…` |
| `Job.type` | Job type | Work requested. | Enum: `convert`, `merge`, `ocr`. | Overview; stats timeline. | `ocr` |
| `Job.status` | Job status | Lifecycle state. | Starts `queued`; set `processing` when started; `completed` or `failed` when finished. | Overview; client poller. | `completed` |
| `Job.input_document_ids` | Input documents | Ordered document IDs consumed by the job. | Convert: list length ≥ 1. Merge: length ≥ 2. OCR: single ID list. | Job payload; merge order. | `["id-a","id-b"]` |
| `Job.output_document_id` | Output document | Document produced by convert or merge. | Assigned after `_save_output`. Null for OCR. | Job response; download button. | `out-uuid` |
| `Job.ocr_result_id` | OCR result | Extraction row produced by OCR, or by convert/merge auto-classify. | Assigned after `OcrResult` insert. | Job response. | `ocr-uuid` |
| `Job.error_message` | Error message | Failure reason, if any. | `str(exception)` on failure. | Overview; convert/OCR error text. | `Unsupported file type: .exe` |
| `Job.meta` | Job metadata | JSON bag of extra facts. | Convert: `filename`, `target`, `page_count`, `output_filename`. Merge: `page_count`, `source_count`. OCR: `provider`, `category`, `confidence`, `word_count`, `page_count`. | Job JSON; convert download name. | `{"target":"docx","page_count":2}` |
| `Job.started_at` | Started | When processing began. | `datetime.now(timezone.utc)` when status becomes `processing`. | Job JSON. | `2026-08-16T10:02:01+00:00` |
| `Job.completed_at` | Completed | When processing ended (success or failure). | `datetime.now(timezone.utc)` in both success and except paths. | Job JSON. | `2026-08-16T10:02:04+00:00` |
| `Job.created_at` | Enqueued | When the job row was created. | Database `now()`. | Timeline buckets. | `2026-08-16T10:02:00+00:00` |
| `duration_ms` | Duration | Processing time in milliseconds. | If both timestamps set: `int((completed_at - started_at).total_seconds() * 1000)`, else `null`. | `Job.duration_ms`; Overview; `avg_processing_ms`. | `2840` |
| `target` | Output format | Convert export format. | User selection; default `pdf`; aliases via `TARGET_ALIASES`. | Convert UI; `ConvertRequest.target`; `job.meta.target`. | `docx` |
| `convert_if_needed` | Convert before OCR | Request flag accepted on OCR enqueue. | Default `true` on `OcrRequest`; stored in job `meta`. The OCR pipeline **always** converts non-PDF/non-image sources; the worker does not currently read this flag. | `POST /jobs/ocr`. | `true` |
| `QUEUE_KEY` | Worker queue | Redis list the worker blocks on. | Assigned `smartdocs:jobs`. | `apps/api/app/worker.py`. | `smartdocs:jobs` |

---

## 5. OCR result (database and API)

| Variable name | Friendly name | Definition | Formula | Location in the apps | Example |
| --- | --- | --- | --- | --- | --- |
| `OcrResult.id` | OCR result ID | Identifier of the extraction row. | System generated UUID v4. | `ocr_results.id`; `Job.ocr_result_id`. | `e111…` |
| `OcrResult.document_id` | OCR document | Document that was read. Unique per result. | Assigned from the OCR job’s input document. | `/ocr/{document_id}`. | Same as `Document.id` |
| `raw_text` | Recognized text (stored) | Cleaned text used for classification and JSON. | OCR engine output passed through `clean_ocr_text`. | `ocr_results.raw_text`; feeds `recognized_text`. | `Tax Invoice\nInvoice No: INV-4412\n…` |
| `language` | Language code | Detected language of the text. | `langdetect` via `_detect_language`; default `en`; unknown `und`. | OCR result; stats `languages`; JSON `file.language` as friendly name. | `en` |
| `confidence` | OCR confidence | Engine confidence that characters were read correctly. | Mean of per-page engine scores, 0–1. Native PDF text path may assign `0.99` or `0.85`. | OCR UI; stats `avg_ocr_confidence`; buckets. | `0.91` |
| `word_count` | Word count | Number of whitespace-separated tokens in cleaned text. | `len([part for part in text.split() if part])`. | OCR result; category `avg_word_count`. | `186` |
| `char_count` | Character count | Length of cleaned text. | `len(extraction.text)`. | `ocr_results.char_count`. | `1240` |
| `OcrResult.page_count` | OCR pages | Pages actually read. | Image/PDF page count from `run_ocr`. | OCR result; JSON `file.pages`. | `2` |
| `category` | Document type | Proposed class of the file. | Argmax of heuristic `category_scores`; default `other`. | OCR heading; stats categories; JSON `type`. | `invoice` |
| `category_confidence` | Type confidence | How dominant the winning category is. | If more than one score: `min(top_score / total, 0.99)`. If a single score: `min(0.55 + top_score / 10, 0.92)`. Rounded to 3 decimals. | OCR UI; JSON `file.type_confidence`. | `0.72` |
| `category_scores` | Type score mix | Normalized contribution of each category that scored. | `score / sum(scores)` per category that received a bump. | OCR JSON (internal); not always shown in UI. | `{"invoice": 0.8, "receipt": 0.2}` |
| `fields` | Labeled fields | Machine keys and values after polish. | `extract_fields` + `apply_key_values` + `polish_fields`, filtered by allowed fields for the category. | API `OcrResult.fields`; stats `top_fields`. | `{"vendor":"Northwind","total":"$1,240.00"}` |
| `entities` | Entities | Typed spans found in text. | Regex extractors for email, phone, date, amount, IBAN, URL. | API `entities`; grouped into JSON contacts/dates/amounts. | `[{"type":"email","value":"ap@northwind.example","label":"email"}]` |
| `extracted` | Extraction payload | Complete operator-facing JSON. | `build_extracted_document(...)`; schema `smartdocs.extraction.v2`. | `/ocr/{id}`; `/ocr/{id}/json`; OCR page. | See [Extraction schema](./EXTRACTION_SCHEMA.md) |
| `completeness` | Completeness | Share of recognized tokens captured in structured output. | See §5.1. Empty text → `0`. Coverage ≥ 0.99 → `1.0`. | OCR UI; stats `avg_completeness`; JSON `file.completeness`. | `0.86` |

### 5.1 Completeness formula

Let \( T \) be the set of alphanumeric tokens (length > 1) in recognized text.

Let \( C \) be the union of tokens in `information`, `contents`, `lists`, grouped entities, `line_items`, `unlabeled`, and recognized lines as assembled in `document_completeness`.

\[
\text{text\_coverage} = \frac{|C \cap T|}{|T|}
\]

\[
\text{completeness} =
\begin{cases}
0 & \text{if text is empty} \\
1 & \text{if coverage} \ge 0.99 \\
\text{coverage} & \text{otherwise}
\end{cases}
\]

**Example:** 200 tokens in `raw_text`, 172 of those tokens appear in structured JSON → completeness `0.86` → UI `86%`.

This is **coverage of captured structure**, not “field recall against a gold template.” A document can score high completeness with few labeled invoice fields if leftover text is stored in `unlabeled`.

### 5.2 OCR confidence buckets (statistics)

| Bucket | Friendly name | Formula | Example |
| --- | --- | --- | --- |
| `high` | High confidence | Count of OCR rows with `confidence >= 0.8` | `12` |
| `medium` | Medium confidence | Count with `0.5 <= confidence < 0.8` | `4` |
| `low` | Low confidence | Count with `confidence < 0.5` | `1` |

---

## 6. Document categories and expected fields

| Variable name | Friendly name | Definition | Formula | Location | Example |
| --- | --- | --- | --- | --- | --- |
| `passport` | Passport | Travel document with identity MRZ. | MRZ or passport identity fields, confirmed against gold examples. Mentions/copies do not count. | Category enum; OCR UI. | Passport scan |
| `invoice` | Invoice | Supplier bill. | Gated invoice cues (number / tax invoice / amount due), not the word alone. | Category enum. | `INV-4412` |
| `bank_statement` | Bank statement | Account statement. | Opening/closing balance, IBAN, statement heading. | Category enum. | Monthly PDF |
| `receipt` | Receipt | Point-of-sale receipt. | Receipt heading or till language (cashier, change due), not “Visa” alone. | Category enum. | Till JPEG |
| `business_card` | Business card | Short contact card. | Short text + email/phone + role; not job-like or letters. | Category enum. | Card photo |
| `mail` | Mail | Correspondence. | Dear / regards / Subject / From / To. | Category enum. | Letter PDF |
| `training_material` | Training material | Learning content. | Workshop agenda / lesson plan / module + audience. | Category enum. | Slide deck |
| `id_card` | ID card | National or driver identity card. | Identity card / driving licence plus NRIC or licence number. | Category enum. | NRIC scan |
| `contract` | Contract | Agreement. | Hereinafter / the parties / governing law. | Category enum. | MSA PDF |
| `medical` | Medical | Clinical document. | Diagnosis or patient + clinic; not the word medication alone. | Category enum. | Clinic note |
| `printed_data` | Printed data | Residual print, including job posts. | Job-like language; quotation / PO / appendix. | Category enum. | Job description |
| `other` | Other | Default class. | No confirmed category scores, or max score below the claim floor. | Category enum. | Unmatched memo |

### 6.1 Expected field keys by category

These keys are the **assistive template** (`EXPECTED_FIELDS` / `CATEGORY_FIELDS`). They are not a completeness checklist in 1.0.0 (completeness uses token coverage). Universal keys such as `email`, `phone`, `date`, `title` may also appear.

| Category | Expected field keys (machine names) | Friendly names |
| --- | --- | --- |
| Passport | `full_name`, `passport_number`, `nationality`, `date_of_birth`, `expiry_date`, `mrz`, `sex`, `place_of_birth`, `issuing_country` | Full name, Passport number, Nationality, Date of birth, Expiry date, MRZ |
| Invoice | `vendor`, `invoice_number`, `invoice_date`, `due_date`, `total`, `currency` (+ bill_to, tax, subtotal, PO, …) | Vendor, Invoice number, Invoice date, Due date, Total, Currency |
| Bank statement | `bank_name`, `account_number`, `iban`, `period`, `opening_balance`, `closing_balance`, `account_holder` | Bank, Account number, IBAN, Period, Opening/closing balance |
| Receipt | `merchant`, `date`, `total`, `payment_method`, `receipt_number`, `change_due` | Merchant, Date, Total, Payment method |
| Business card | `full_name`, `title`, `company`, `email`, `phone`, `website` | Full name, Title, Company, Email, Phone |
| Mail | `sender`, `recipient`, `subject`, `date`, `cc` | Sender, Recipient, Subject, Date |
| Training material | `title`, `module`, `audience`, `instructor`, `duration` | Title, Module, Audience |
| ID card | `full_name`, `id_number`, `date_of_birth`, `expiry_date`, `nationality` | Full name, ID number, Date of birth |
| Contract | `parties`, `effective_date`, `title`, `governing_law`, `contract_number` | Parties, Effective date, Title |
| Medical | `patient`, `provider`, `date`, `diagnosis`, `medication` | Patient, Provider, Date, Diagnosis |
| Printed data / Other | `title`, `email`, `date` (plus generic company/job fields) | Title, Email, Date |

---

## 7. Extraction field dictionary (machine key → UI)

Each row is a field that may appear in `OcrResult.fields` and, with a friendly label, in `extracted.information`.

| Variable name | Friendly name | Definition | Formula | Location in the apps | Example |
| --- | --- | --- | --- | --- | --- |
| `title` | Title | First substantial line, or document title. | First non-empty line unless it is a generic heading (`Invoice`, `Receipt`, …). | JSON `information.Title`; fields. | `Statement of Work` |
| `full_name` | Full name | Person name. | MRZ names, labeled Name/Surname, or email-local-part guess. | Passport, card, ID. | `Priya Mehta` |
| `company` | Company | Organisation name. | Labeled Company/Organisation or `_guess_org` on early lines. | Card, other. | `Northwind Traders` |
| `job_title` | Job title | Role line. | Line containing CEO/Manager/Engineer/… | Card; may copy to `title`. | `Accounts Manager` |
| `vendor` | Vendor | Invoice supplier. | `_guess_org` or labeled Vendor/Supplier. | Invoice JSON. | `Northwind Traders` |
| `merchant` | Merchant | Receipt store. | `_guess_org` or labeled Merchant/Store. | Receipt JSON. | `Harbor Cafe` |
| `bank_name` | Bank | Bank brand on a statement. | `_guess_org` or labeled Bank. | Statement JSON. | `Example National Bank` |
| `invoice_number` | Invoice number | Supplier invoice identifier. | Regex `invoice/inv/bill` + number, or labeled alias. | Invoice JSON. | `INV-4412` |
| `po_number` | PO number | Purchase order identifier. | Labeled PO / purchase order. | Invoice JSON. | `PO-7781` |
| `passport_number` | Passport number | Travel document number. | Labeled passport no, or MRZ positions 0–9 of line 2. | Passport JSON. | `X12345678` |
| `id_number` | ID number | National or card number. | Labeled ID / NRIC. | ID card JSON. | `S1234567A` |
| `account_number` | Account number | Bank account number. | Regex after Account/Acct, 6–18 digits. | Statement JSON. | `001234567890` |
| `iban` | IBAN | International bank account number. | Regex `[A-Z]{2}\d{2}[A-Z0-9]{10,30}`. | Statement; entities. | `DE89370400440532013000` |
| `invoice_date` | Invoice date | Date the invoice was issued. | Labeled invoice/issue date, else first date. | Invoice JSON. | `16 Aug 2026` |
| `due_date` | Due date | Payment due date. | Labeled due date / payment due. | Invoice JSON. | `30 Aug 2026` |
| `date` | Date | Generic date when no more specific date field won. | First date regex match; dropped if duplicate of invoice_date. | Receipt, mail, other. | `16/08/2026` |
| `date_of_birth` | Date of birth | Birth date. | Labeled DOB / MRZ YYMMDD with century heuristic (>30 → 1900 else 2000). | Passport, ID. | `1991-04-12` |
| `expiry_date` | Expiry date | Document expiry. | Labeled expiry / MRZ expiry. | Passport. | `2031-04-12` |
| `effective_date` | Effective date | Contract start. | Labeled effective date / commencement. | Contract JSON. | `1 January 2026` |
| `period` | Period | Statement period. | `" — ".join(first two dates)` when present. | Statement JSON. | `01/07/2026 — 31/07/2026` |
| `bill_to` | Bill to | Invoice customer block. | Labeled Bill to / Customer. | Invoice JSON. | `Contoso Ltd` |
| `ship_to` | Ship to | Delivery address. | Labeled Ship to / Deliver to. | Invoice JSON. | `12 Harbor Road` |
| `patient` | Patient | Clinical subject. | Labeled Patient or person-name guess. | Medical JSON. | `Noah Brandt` |
| `provider` | Provider | Clinic, hospital, or physician. | Labeled clinic/hospital/doctor or org guess. | Medical JSON. | `Harbor Clinic` |
| `diagnosis` | Diagnosis | Clinical assessment. | Labeled diagnosis / assessment. | Medical JSON. | `Sprain, left ankle` |
| `sender` | Sender | Mail from. | Labeled From, else first email. | Mail JSON. | `ops@northwind.example` |
| `recipient` | Recipient | Mail to. | Labeled To, else second email. | Mail JSON. | `amina@sharedservices.example` |
| `subject` | Subject | Mail or document subject. | Labeled Subject / Re. | Mail JSON. | `Q3 packing list` |
| `nationality` | Nationality | Citizenship. | Labeled nationality or MRZ positions 2–5 of line 1. | Passport JSON. | `SGP` |
| `sex` | Sex | MRZ sex field. | MRZ character mapped `M`→`male`, `F`→`female`. | Passport JSON. | `female` |
| `module` | Module | Training unit. | Labeled module / lesson / unit. | Training JSON. | `Module 1` |
| `audience` | Audience | Training audience. | Labeled audience / participants. | Training JSON. | `New joiners` |
| `parties` | Parties | Contract parties. | First four emails, else early lines. | Contract JSON. | `["ap@a.example","legal@b.example"]` |
| `subtotal` | Subtotal | Amount before tax. | Labeled subtotal; money polished. | Invoice/receipt. | `$1,120.00` |
| `tax` | Tax | Tax amount. | Labeled VAT/GST/PPN/tax; money polished. | Invoice/receipt. | `$120.00` |
| `total` | Total | Amount payable. | Last currency/money match on invoices/receipts, or labeled total; must look like money. | Invoice/receipt JSON. | `$1,240.00` |
| `currency` | Currency | ISO or symbol-derived code. | ISO code in text, else `$`→USD, `€`→EUR, `£`→GBP, `Rp`→IDR. | Invoice JSON. | `USD` |
| `opening_balance` | Opening balance | Statement brought-forward amount. | Labeled opening balance. | Statement JSON. | `$2,400.00` |
| `closing_balance` | Closing balance | Statement closing amount. | Labeled closing balance, else last amount. | Statement JSON. | `$1,160.00` |
| `payment_method` | Payment method | How the amount was paid. | Visa/Mastercard/cash/PayPal/… regex or labeled. | Receipt/invoice. | `Visa` |
| `payment_terms` | Payment terms | Net terms text. | Labeled payment terms / net terms. | Invoice JSON. | `Net 14` |
| `reference` | Reference | Generic reference. | Labeled reference / ref. | Invoice/other. | `REF-90` |
| `tax_id` | Tax ID | Tax registration number. | Labeled VAT no / GST / NPWP. | Invoice JSON. | `GB123456789` |
| `swift` | SWIFT | Bank SWIFT/BIC. | Labeled SWIFT / BIC. | Statement/invoice. | `EXAMPGB2L` |
| `email` | Email | First email address. | Email regex; also listed under contacts. | Universal. | `ap@northwind.example` |
| `phone` | Phone | First plausible phone. | 8–15 digits with separators or `+`. | Universal. | `+65 6123 4567` |
| `address` | Address | Postal address. | Labeled address; continuation lines may join. | Universal. | `12 Harbor Road, Singapore` |
| `website` | Website | URL. | First `http(s)` or `www.` match. | Universal. | `https://northwind.example` |
| `location` | Location | City-style line. | `City, Region` regex on its own line. | JSON information. | `Lisbon, Portugal` |
| `department` | Department | Team or division. | Labeled department / team. | Other/printed data. | `Accounts Payable` |
| `mrz` | MRZ | Passport machine-readable zone. | Lines of length ≥ 30 containing `<`, or `P[A-Z<]…` search. | Passport JSON. | `P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<` |
| `schema` | Extraction schema | Version tag of the JSON contract. | Assigned `"smartdocs.extraction.v2"`. | Root of extracted JSON. | `smartdocs.extraction.v2` |
| `summary` | Extraction summary | One-line operator summary. | `build_summary`: category title · source · name · invoice # · total · email as applicable. | JSON `summary`; OCR page. | `Invoice · from Northwind Traders · #INV-4412 · $1,240.00` |
| `type` | Type (JSON) | Friendly category title. | `humanize(category).title()`. | JSON `type`. | `Invoice` |
| `information` | Information | Ordered labeled map for humans. | `build_information` using `FIELD_ORDER` and pretty labels. | OCR JSON pane. | `{"Vendor":"Northwind","Total":"$1,240.00"}` |
| `contents` | Contents | Headed prose sections. | `parse_contents` headings + paragraphs. | JSON `contents`. | `[{"heading":"Notes","text":"Deliver to dock 3"}]` |
| `lists` | Lists | Headed bullet lists. | Bullet/number runs under a heading. | JSON `lists`. | `[{"heading":"Items","items":["Box A","Box B"]}]` |
| `unlabeled` | Unlabeled text | Leftover lines not captured as fields or sections. | `collect_unlabeled` plus leftover tokens. | JSON `unlabeled`. | `["Warehouse stamp illegible"]` |
| `recognized_lines` | Recognized lines | Non-empty lines of cleaned text. | Split `raw_text` on newlines. | JSON `recognized_lines`. | `["Tax Invoice","Invoice No: INV-4412"]` |
| `line_items` | Line items | Tabular item rows. | Regex `description qty amount`. Max 50. | JSON `line_items`. | `[{"description":"Paper A4","quantity":"10","amount":"$40.00"}]` |
| `contacts.emails` | Emails | Unique emails. | Grouped from `entities` type `email`. | JSON `contacts`. | `["ap@northwind.example"]` |
| `contacts.phones` | Phones | Unique phones. | Grouped from `entities` type `phone`. | JSON `contacts`. | `["+65 6123 4567"]` |
| `contacts.urls` | URLs | Unique URLs. | Grouped from `entities` type `url`. | JSON `contacts`. | `["https://northwind.example"]` |
| `dates` | Dates | Unique date strings. | Grouped from `entities` type `date`. | JSON `dates`. | `["16 Aug 2026","30 Aug 2026"]` |
| `amounts` | Amounts | Unique money strings. | Grouped from `entities` type `amount`. | JSON `amounts`. | `["$1,120.00","$1,240.00"]` |
| `ibans` | IBANs | Unique IBANs. | Grouped from `entities` type `iban`. | JSON `ibans`. | `["DE89…"]` |
| `recognized_text` | Recognized text | Full cleaned text in the JSON. | Same as stored `raw_text` after clean. | JSON download. | Multi-line string |
| `file.id` | File ID (JSON) | Document id repeated in the payload. | `document_id`. | JSON `file`. | Document UUID |
| `file.name` | File name (JSON) | Original filename. | `Document.original_filename`. | JSON `file`. | `inv-4412.jpg` |
| `file.language` | Language (JSON) | Friendly language name. | `language_name(code)` e.g. `en` → `English`. | JSON `file`. | `English` |
| `file.pages` | Pages (JSON) | Page count. | OCR `page_count`. | JSON `file`. | `1` |
| `file.words` | Words (JSON) | Word count. | `word_count` or split of text. | JSON `file`. | `186` |
| `file.ocr_confidence` | OCR confidence (JSON) | Confidence as percent string. | `as_percent(confidence)` → rounded integer + `%`. | JSON `file`. | `91%` |
| `file.type_confidence` | Type confidence (JSON) | Category confidence as percent string. | `as_percent(category_confidence)`. | JSON `file`. | `72%` |
| `file.completeness` | Completeness (JSON) | Completeness as percent string. | `as_percent(completeness)`. | JSON `file`. | `86%` |

`as_percent(x) = round(x * 100)` formatted as `{n}%`. Example: `0.914` → `91%`.

---

## 8. Statistics overview

All statistics are **per authenticated operator**. Empty collections yield `0` averages. Most totals are limited to the active **scope** (`existing` by default).

| Variable name | Friendly name | Definition | Formula | Location in the apps | Example |
| --- | --- | --- | --- | --- | --- |
| `scope` | Statistics scope | Which library slice the overview describes. | Query param; assigned `existing`, `deleted`, or `all`. Default `existing`. | `GET /stats/overview?scope=`; StatsToolbar; mobile Stats. | `existing` |
| `scope_counts.existing` | Existing count | Active documents (`deleted_at` is null). | `count(Document where user_id and deleted_at is null)` | Scope chip count. | `42` |
| `scope_counts.deleted` | Deleted count | Soft-deleted documents plus orphan ids still referenced by jobs. | `count(deleted_at set) + count(orphan job document ids)` | Scope chip count. | `3` |
| `scope_counts.all` | All count | Existing plus deleted (including orphans). | `existing + deleted` | Scope chip count. | `45` |
| `total_documents` | Documents | Count of document rows in the active scope. For `deleted`/`all`, orphan ids are added. | See `build_overview` `removed_total`. | Overview card; Stats; `/stats/overview`. | `42` |
| `total_pdfs` | PDFs produced | Documents whose extension is `.pdf` or MIME ends with `pdf`. | Count matching that predicate in scope (includes uploads that were already PDF). | Overview “PDFs produced”. | `28` |
| `total_ocr_jobs` | OCR jobs | Jobs of type `ocr` in the job scope. | Count of scoped jobs where `type=ocr`. | Overview; Stats. | `17` |
| `total_storage_bytes` | Storage | Sum of file sizes in scope. Soft-deleted rows keep `size_bytes` even after the blob is gone. | `sum(Document.size_bytes)` | Overview footer; Stats Storage card (`formatBytes`). | `12582912` → `12.0 MB` |
| `avg_ocr_confidence` | Average OCR confidence | Mean engine confidence. | `mean(OcrResult.confidence)` in scope | Overview; Stats. | `0.88` → `88%` |
| `avg_completeness` | Average completeness | Mean completeness. | `mean(OcrResult.completeness)` in scope | Stats card. | `0.81` → `81%` |
| `avg_processing_ms` | Average processing | Mean job duration. | `mean(Job.duration_ms where not null)` in scope | Stats “Avg processing”. | `3120.5` |
| `languages` | Languages | Histogram of language codes. | Count rows per `OcrResult.language`. | Stats language chart. | `{"en": 14, "id": 3}` |
| `file_types` | File types | Histogram of extensions. | Count per `Document.extension` (or `unknown`). | Stats file-type chart. | `{".pdf": 20, ".jpg": 12}` |
| `categories[].category` | Category | Category key. | `OcrResult.category.value` | Stats bar chart. | `invoice` |
| `categories[].count` | Category volume | Rows in that category. | Count. | Stats. | `9` |
| `categories[].avg_confidence` | Category OCR confidence | Mean engine confidence in the category. | Mean of those rows’ `confidence`, 4 decimals. | Stats. | `0.9012` |
| `categories[].avg_completeness` | Category completeness | Mean completeness in the category. | Mean of `completeness`, 4 decimals. | Stats. | `0.8440` |
| `categories[].avg_word_count` | Category word count | Mean word count in the category. | Mean of `word_count`, 2 decimals. | API (web uses count/confidence in the bar). | `210.5` |
| `timeline[].date` | Activity date | UTC calendar day in the last 14 days. | `YYYY-MM-DD` from `today_utc - 13` through today. | Stats line chart. | `2026-08-16` |
| `timeline[].uploads` | Uploads | Documents created that day (in scope). | Count `Document.created_at` on that date. | Chart series ink. | `6` |
| `timeline[].conversions` | Conversions | Convert jobs created that day. | Count `Job.type=convert` on `created_at`. | Chart series stamp. | `4` |
| `timeline[].merges` | Merges | Merge jobs created that day. | Count `Job.type=merge`. | Chart series forest. | `1` |
| `timeline[].ocr_jobs` | OCR jobs (daily) | OCR jobs created that day. | Count `Job.type=ocr`. | Chart series brown. | `3` |
| `top_fields[].field` | Top field | Machine field key. | Keys of `OcrResult.fields`. | Stats list. | `invoice_number` |
| `top_fields[].count` | Field occurrence | How many OCR rows contain that key. | Count; top 12 by count. | Stats. | `8` |
| `confidence_buckets` | Confidence mix | High / medium / low counts. | See §5.2. | Stats. | `{"high":12,"medium":4,"low":1}` |
| `jobs.total` | Jobs | Convert, merge, and OCR jobs linked to the scope. | Count of scoped jobs. | Stats Pipeline. | `30` |
| `jobs.convert` | Convert jobs | Jobs of type convert. | Count. | Stats Pipeline. | `12` |
| `jobs.merge` | Merge jobs | Jobs of type merge. | Count. | Stats Pipeline. | `5` |
| `jobs.ocr` | OCR jobs (nested) | Jobs of type ocr. | Count; same idea as `total_ocr_jobs`. | Stats Pipeline. | `13` |
| `jobs.completed` | Completed jobs | Jobs with status completed. | Count. | Stats Pipeline. | `28` |
| `jobs.failed` | Failed jobs | Jobs with status failed. | Count. | Stats Pipeline. | `2` |
| `jobs.queued` | Queued jobs | Jobs still queued. | Count. | Stats Pipeline. | `0` |
| `jobs.processing` | Processing jobs | Jobs still processing. | Count. | Stats Pipeline. | `0` |
| `jobs.success_rate` | Job success rate | Share of finished jobs that completed. | `completed / (completed + failed)`, or `0` if none finished. 4 decimals. | Stats Pipeline. | `0.9333` → `93%` |
| `jobs.avg_convert_ms` | Average convert time | Mean duration of completed convert jobs. | Mean of `duration_ms` where type convert and completed. | Stats Pipeline. | `1840.0` |
| `jobs.avg_merge_ms` | Average merge time | Mean duration of completed merge jobs. | Same for merge. | Stats Pipeline. | `2210.0` |
| `jobs.avg_ocr_ms` | Average OCR time | Mean duration of completed OCR jobs. | Same for ocr. | Stats Pipeline. | `4100.0` |
| `library.with_ocr` | Files with OCR | Documents in scope that have an OCR row. | Count of OCR rows whose `document_id` is in scope. | Stats Library. | `17` |
| `library.ocr_coverage` | OCR coverage | Share of documents that have OCR. | `with_ocr / total_docs` in scope, or `0` if empty. 4 decimals. | Stats Library. | `0.4048` → `40%` |
| `library.avg_size_bytes` | Average file size | Mean document size. | `total_storage_bytes / total_docs`, or `0`. | Stats Library. | `299593.1` |
| `library.total_pages` | Pages | OCR page counts plus `Document.page_count` on files without OCR. | Sum as in `build_overview`. | Stats Library. | `86` |
| `library.kinds` | Kind mix | Histogram of `DocumentKind`. Orphan ids appear as `removed` in deleted/all. | Count per kind. | Stats Library. | `{"original": 30, "merged_pdf": 5}` |
| `ocr_volume.total_words` | Words extracted | Sum of OCR word counts. | `sum(OcrResult.word_count)` | Stats Quality. | `12480` |
| `ocr_volume.total_chars` | Characters extracted | Sum of OCR character counts. | `sum(OcrResult.char_count)` | Stats Quality. | `81200` |
| `ocr_volume.avg_words` | Average words | Mean word count per OCR row. | Mean of `word_count`. | Stats Quality. | `186.4` |
| `ocr_volume.avg_pages` | Average OCR pages | Mean pages per OCR row. | Mean of OCR `page_count`. | Stats Quality. | `1.42` |
| `ocr_volume.avg_category_confidence` | Average type confidence | Mean category dominance. | Mean of `category_confidence`. | Stats Quality. | `0.71` |
| `engagement.documents_with_brief` | Files with a brief | Documents in scope that have a stored brief. | Count of `DocumentInsight` in scope. | Stats engagement. | `8` |
| `engagement.documents_with_chat` | Files with Q&A | Distinct documents in scope with at least one chat message. | Distinct `document_id` on chat rows. | Stats engagement. | `6` |
| `engagement.documents_with_quiz` | Files with practice | Documents in scope with a practice set. | Count of `DocumentQuiz` in scope. | Stats engagement. | `4` |
| `engagement.chat_messages` | Q&A messages | Total chat turns in scope. | Count of `DocumentChatMessage`. | Stats engagement. | `22` |
| `top_entity_types[].type` | Entity type | Entity kind, for example `amount`. | `entities[].type` | Stats list. | `email` |
| `top_entity_types[].count` | Entity occurrence | How often that type appears. | Sum across OCR rows; top 10. | Stats list. | `14` |

Web display helpers:

| Variable name | Friendly name | Formula | Location | Example |
| --- | --- | --- | --- | --- |
| `formatBytes(n)` | Human size | Log1024 with units B/KB/MB/GB. | Stats, Overview. | `248833` → `243.0 KB` |
| `pct(x)` | Percent | `round(x * 100) + '%'` | Overview, Stats, OCR. | `0.91` → `91%` |
| `prettyCategory(s)` | Category label | Replace `_` with space. | OCR, Stats. | `bank_statement` → `bank statement` |
| `formatDate(iso)` | Short datetime | Locale month, day, hour, minute. | Jobs, chat. | `Aug 16, 10:02 AM` |

---

## 9. Language-model settings, Q&A, and practice

| Variable name | Friendly name | Definition | Formula | Location in the apps | Example |
| --- | --- | --- | --- | --- | --- |
| `groq_api_key_encrypted` | Stored Groq key | Fernet ciphertext of the operator’s Groq key. | `encrypt_secret(api_key)` after live validation. | `users.groq_api_key_encrypted`; never returned. | Ciphertext string |
| `api_key` (input) | Groq API key | Operator-supplied Groq secret. | User input; validated `GET https://api.groq.com/openai/v1/models`. | Settings form; `GroqSettingsIn.api_key`. | `gsk_…` (not logged) |
| `hint` | Key hint | Masked reminder that a key is saved. | First 4 + `…` + last 4 characters; or `"saved"` if shorter than 8. | Settings. | `gsk_…ab12` |
| `groq_model` | Language model | Groq model id used for briefs, questions, and practice. | User selection; `resolve_model` applies aliases; default `openai/gpt-oss-120b`. | `users.groq_model`; Settings select. | `openai/gpt-oss-120b` |
| `configured` | Key saved | Same idea as `groq_configured`. | `bool(encrypted key)`. | `GET /settings/groq`. | `true` |
| `models` | Model ids | Allowed model identifiers. | List from `GROQ_MODELS`. | Settings. | `["openai/gpt-oss-120b","openai/gpt-oss-20b","qwen/qwen3.6-27b"]` |
| `choices[].id` | Model id | Machine id. | Assigned in `GROQ_MODEL_OPTIONS`. | Settings. | `openai/gpt-oss-20b` |
| `choices[].label` | Model label | Friendly model name. | Assigned. | Settings. | `GPT-OSS 20B` |
| `choices[].note` | Model note | Short guidance. | Assigned. | Settings. | `Faster replies` |
| `MODEL_ALIASES` | Retired model map | Stored Llama/Gemma ids mapped to the current catalog. | Assigned in `groq.py`. | `resolve_model`. | `llama-3.3-70b-versatile` → `openai/gpt-oss-120b` |
| `summary` (insight) | File brief | Language-model brief of one file. | Groq chat completion with the operations-desk prompt. | `document_insights.summary`; document detail; Q&A. | `Brief\nThis file is a tax invoice…` |
| `DocumentInsight.model` | Brief model | Model that wrote the stored brief. | Assigned from the completion call after `resolve_model`. | Insight row; UI caption. | `openai/gpt-oss-120b` |
| `question` | Question | Operator question about one file. | User input; 1–4000 characters. | Q&A composer; `AskRequest.question`. | `What is the due date?` |
| `answer` | Answer | Model reply. | Groq completion; grounded prompt. | Q&A thread; `AskResponse.answer`. | `30 August 2026.` |
| `DocumentChatMessage.role` | Message role | `user` or `assistant`. | Assigned on insert. | Chat thread. | `user` |
| `DocumentChatMessage.content` | Message text | Question or answer body. | Assigned. | Thread. | `What is the due date?` |
| `MAX_CONTEXT_CHARS` | Context budget | Maximum characters sent to Groq from the file. | Assigned `24000`; clipped with a truncation notice. | `document_text.py`. | `24000` |
| `temperature` | Sampling temperature | Groq decoding temperature for brief and Q&A. | Assigned `0.2`. | `chat_completion`. | `0.2` |
| `temperature` (quiz) | Practice temperature | Groq decoding temperature for question generation. | Assigned `0.35`. | `create_quiz`. | `0.35` |
| `json_mode` | JSON response format | Whether Groq is asked for `response_format: json_object`. | `true` for practice generation; if rejected, same model is retried without it. | `groq.py` `chat_completion`. | `true` |
| `FALLBACK_MODELS` | Fallback catalog | Models tried after the chosen id fails a retryable error. | Assigned `["openai/gpt-oss-20b","qwen/qwen3.6-27b"]`. Chosen id is tried first. | `groq.py` `_candidates`. | `openai/gpt-oss-20b` |
| `DEFAULT_GROQ_MODEL` | Default model | Model used when none is stored. | Assigned `openai/gpt-oss-120b`. | `users.groq_model` default; Settings. | `openai/gpt-oss-120b` |
| `DocumentQuiz.topics` | Practice topics | Topic names covered by the current practice set. | Groq JSON `topics`, else unique question topics. | `document_quizzes.topics`; Practice UI chips. | `["Parties","Dates"]` |
| `DocumentQuiz.questions` | Practice questions | Stored questions plus attempts. | Groq JSON, then operator attempts appended. | `document_quizzes.questions`. | See API.md |
| `kind` (quiz) | Question kind | `multiple_choice` or `short_answer`. | Assigned from the model output. | Practice card. | `multiple_choice` |
| `prompt` (quiz) | Question text | Practice question grounded in the file. | Groq JSON. | Practice card. | `Who is the buyer?` |
| `choices` | Answer options | Four (or fewer) options for multiple choice. | Groq JSON. | Practice card buttons. | `["Acme Ltd", …]` |
| `answer` (quiz) | Correct answer | Stored key; omitted from GET until `revealed`. | Groq JSON, normalized to choice text when MC. | After an attempt. | `Contoso plc` |
| `explanation` | Answer explanation | Why the answer is correct, from the file. | Groq JSON. Null until revealed. | Practice feedback. | `The opening names Contoso as the buyer.` |
| `revealed` | Answer visible | Whether the operator has attempted this question. | `times_attempted > 0`. | `QuizQuestionOut`. | `true` |
| `times_attempted` | Attempts | How many times this question was answered. | Length of `attempts`. | Practice progress. | `2` |
| `last_correct` | Latest result | Whether the latest attempt was correct. | Last `attempts[].correct`. | Practice feedback. | `true` |
| `mastery.overall` | Set accuracy | Share of answered questions whose latest attempt is correct. | `correct_last / answered`, or 0. | Practice summary. | `0.75` |
| `mastery.by_topic[].score` | Topic accuracy | Latest-attempt accuracy in that topic. | `correct / attempts` among questions in the topic. | Practice summary bars. | `0.8` |
| `mastered` | Topic mastered | Topic has attempts and score ≥ 0.8. | `attempts > 0 and score >= 0.8`. | Practice summary. | `true` |
| `weak_topics` | Topics to drill | Topics not yet mastered. | Unanswered or score < 0.8. | “Drill weak topics”. | `["Dates"]` |
| `count` (quiz) | Question count | How many questions to generate. | User input; 4–16, default 8. Web chips 6 / 8 / 12. | Practice chips; `QuizGenerateRequest.count`. | `8` |
| `focus_topics` | Focus topics | Topics to emphasize on regenerate. | User input from `weak_topics`; prompt includes first 8. | Drill weak topics. | `["Dates"]` |
| `MIN_QUESTIONS` | Minimum usable questions | Parser rejects a completion with fewer usable questions. | Assigned `4`. | `parse_quiz_completion`; HTTP 502. | `4` |
| `MAX_QUESTIONS` | Maximum questions | Schema upper bound. | Assigned `16`; `QuizGenerateRequest.count` `le=16`. | API validation. | `16` |
| `DEFAULT_QUESTION_COUNT` | Default question count | Count when the client omits it. | Assigned `8`. | `QuizGenerateRequest`; UI. | `8` |
| `MASTERY_THRESHOLD` | Mastery bar | Score at which a topic is mastered. | Assigned `0.8`. | `quiz.py` `compute_mastery`. | `0.8` |
| `QuizAnswerRequest.answer` | Submitted answer | Operator’s choice text or short phrase. | User input; 1–2000 characters. | Practice card; `POST .../quiz/answers`. | `Contoso plc` |

### 9.1 Practice grading formulas

**Fold.** Lowercase, strip punctuation, drop articles `a` / `an` / `the`, collapse whitespace. Used for comparison only.

**Multiple choice.** Resolve the given text to a choice (exact fold, letter `a`–`d`, or index). Correct when the resolved fold equals the stored answer fold.

**Short answer.** Correct if any of:

1. Folded given equals folded expected.
2. One folded string contains the other, both length ≥ 3, and the shorter is at least 50% of the longer.
3. Token overlap: \( |expected \cap given| / |expected| \ge 0.7 \) and at least one shared token.

**Topic score.** Among questions in the topic that have at least one attempt:

\[
score = \frac{\text{count of those whose latest attempt is correct}}{\text{count attempted in the topic}}
\]

**Mastered.** `attempts > 0` and `score ≥ 0.8`.

**Overall.** `correct_last / answered` among questions with at least one attempt; `0` if none answered.

**Complete.** Every question in the set has `times_attempted > 0`.

---

## 10. Configuration (environment)

These names are environment variables consumed by `Settings` (case-insensitive) unless noted as client-only.

| Variable name | Friendly name | Definition | Formula | Location in the apps | Example |
| --- | --- | --- | --- | --- | --- |
| `APP_NAME` | Application name | Product title. | Assigned; default `Smart Documents Hub`. | FastAPI title; `/health`. | `Smart Documents Hub` |
| `SECRET_KEY` | Signing secret | HMAC key for JWT and Fernet wrapping of Groq keys. | Operator-assigned; **must change in production**. | `.env`; `create_access_token`; `secrets.py`. | Long random string |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Session length | Minutes until JWT expiry. | Default `10080` (7 days). | Auth tokens. | `10080` |
| `ALGORITHM` | JWT algorithm | Signing algorithm. | Assigned `HS256`. | `.env` `ALGORITHM`; `security.py`. | `HS256` |
| `DEMO_SEED` | Seed demo operator | Whether to create the demo user on startup. | Boolean; default `true` locally; Compose API `true`, worker `false`. | `main.py` startup. | `true` |
| `DATABASE_URL` | Database URL | SQLAlchemy URL. | Default SQLite `./data/smartdocs.db`; Compose Postgres. | `db.py`. | `postgresql+psycopg://smartdocs:smartdocs@postgres:5432/smartdocs` |
| `REDIS_URL` | Redis URL | Queue connection. | Default `redis://localhost:6379/0`. | Worker; `enqueue_job`. | `redis://redis:6379/0` |
| `STORAGE_DIR` | Storage directory | Root for object bytes. | Default `./data/storage`; Compose `/data/storage`. | `LocalStorage`. | `/data/storage` |
| `preview_pdf` | Preview PDF key | Cached Office-to-PDF still for in-app view. | `{user_id}/previews/{document_id}.pdf`. | `preview_pdf.py`; deleted with the document blob. | `3f2c…/previews/aa11….pdf` |
| `MAX_UPLOAD_MB` | Upload cap | Max upload size in MB. | Default `50`. | Upload router. | `50` |
| `CORS_ORIGINS` | Allowed web origins | Comma-separated origins. | Split to list; plus regex for localhost/LAN. | FastAPI CORS. | `http://localhost:3000,…` |
| `OCR_PROVIDER` | OCR engine | Which engine to use. | `auto` (Tesseract if binary present else RapidOCR), `tesseract`, or `rapidocr`. | `run_ocr`. | `auto` |
| `OCR_LANGUAGES` | Tesseract languages | Language packs requested. | Default `eng`. | Tesseract invocation. | `eng` |
| `WORKER_QUEUE` | Use Redis queue | Push jobs to Redis instead of in-process. | Boolean; Compose API `true`. | `enqueue_job`. | `true` |
| `NEXT_PUBLIC_API_URL` | Web API base | Browser API origin. | Default `http://localhost:8000`. | `apps/web/src/lib/api.ts`. | `http://localhost:8000` |
| `EXPO_PUBLIC_API_URL` | Mobile API base | App API origin. | Default `http://localhost:8000`. | `apps/mobile/lib/api.ts`. | `http://192.168.1.10:8000` |
| `TOKEN_KEY` | Client token key | Storage key for the JWT. | Assigned `sdh_token`. | Web localStorage; mobile SecureStore. | `sdh_token` |
| `API_URL` | Resolved API base | Client constant. | Env or localhost default. | Web and mobile `api.ts`. | `http://localhost:8000` |

---

## 11. Conversion and format variables

| Variable name | Friendly name | Definition | Formula | Location | Example |
| --- | --- | --- | --- | --- | --- |
| `EXPORT_TARGETS` | Export targets | Map of target id → extension. | Assigned in `conversion.py`. | Convert UI. | `pdf → .pdf` |
| `TARGET_ALIASES` | Target aliases | Alternate names. | Assigned (`jpg`→`jpeg`, `word`→`docx`, …). | `normalize_target`. | `jpg` |
| `IMAGE_EXTENSIONS` | Image types | Accepted image suffixes. | Assigned set. | Upload allow-list. | `.heic` |
| `OFFICE_EXTENSIONS` | Office types | Accepted office suffixes. | Assigned set. | Upload allow-list. | `.docx` |
| `PDF_EXTENSIONS` | PDF types | Accepted PDF suffixes. | `{".pdf"}`. | Upload; OCR native path. | `.pdf` |
| `SUPPORTED_EXTENSIONS` | Accepted types | Union of image, office, PDF. | Set union. | Upload 400 if not in set. | `.png` |
| `PAGE_MARGIN` | PDF image margin | Points of margin when drawing images to PDF. | Assigned `16`. | `images_to_pdf`. | `16` |
| `Image.MAX_IMAGE_PIXELS` | Pixel cap | Decompression-bomb limit. | Assigned `80_000_000`. | `conversion.py`. | `80000000` |
| `output_filename` | Output file name | Name of the convert result. | Job meta or `{stem}{extension}`. | Convert download. | `scan.docx` |

---

## 12. Health and application

| Variable name | Friendly name | Definition | Formula | Location | Example |
| --- | --- | --- | --- | --- | --- |
| `status` (health) | Health status | Liveness flag. | Assigned `"ok"`. | `GET /health`. | `ok` |
| `app` (health) | App name | From settings. | `settings.app_name`. | `GET /health`. | `Smart Documents Hub` |
| `version` (OpenAPI) | API version | OpenAPI version string. | Assigned `"1.0.0"` on FastAPI app. | `/docs`. | `1.0.0` |

---

## 13. Client UI state (not persisted)

These names appear in React/Expo screens. They are session UI state, not database columns.

| Variable name | Friendly name | Definition | Formula | Location | Example |
| --- | --- | --- | --- | --- | --- |
| `selected` | Selected documents | IDs chosen for convert/OCR/bulk delete. | User toggles. | Convert, OCR, Library. | `["id-a"]` |
| `order` | Merge order | Ordered IDs for merge. | User toggles and move up/down. | Merge page. | `["id-b","id-a"]` |
| `busy` | In progress | Local waiting flag. | Set true around API calls. | Convert, OCR, Settings, Q&A. | `true` |
| `error` | Error text | Last failed request message. | `err.message` from API `detail`. | Most screens, stamp color. | `Invalid credentials` |
| `copied` | Copied | Clipboard confirmation. | True for 1.5s after copy JSON. | OCR page. | `true` |
| `pending` | Pending question | Question shown while waiting for Groq. | Set to the sent question text. | `DocumentAi`. | `What is the due date?` |
| `LibraryFilters.query` | Library search | Free-text match on name, extension, kind, or type. | User input; case-insensitive substring. | Library toolbar (web and mobile). | `invoice` |
| `LibraryFilters.kind` | Kind filter | Restrict to one `DocumentKind`, or `all`. | User selection. | Library filters. | `merged_pdf` |
| `LibraryFilters.format` | Format filter | Restrict to one extension, or `all`. | User selection. | Library filters. | `.pdf` |
| `LibraryFilters.category` | Type filter | Restrict to a classified type, `unclassified`, or `all`. | User selection. | Library filters. | `invoice` |
| `LibraryFilters.ocr` | OCR filter | `all`, `yes` (`has_ocr`), or `no`. | User selection. | Library filters. | `yes` |
| `LibraryFilters.sort` | Library sort | `newest`, `oldest`, `name_asc`, `name_desc`, `size_desc`, `size_asc`. | User selection; default `newest`. | Library filters. | `size_desc` |
| `settingsSection` | Settings section | Which Settings panel is visible. | User selection; web hash `#profile` \| `#password` \| `#model`; mobile segmented control. | Settings. | `password` |
| `passwordVisible` | Password revealed | Whether a secret field is showing clear text. | User toggle; default hidden. | `PasswordField` (web), `SecretField` (mobile). | `false` |

---

## 14. Naming conventions

1. **Database and API** use `snake_case` (`invoice_number`, `avg_ocr_confidence`).
2. **JSON information labels** use sentence case (`Invoice number`).
3. **Environment variables** use `SCREAMING_SNAKE_CASE`.
4. **Enums** use lowercase string values (`invoice`, `completed`).
5. Do not introduce a second name for an existing field. If the UI needs a phrase, add it as the friendly name here, not as a new API key.
