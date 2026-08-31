# Product Documentation

**Product name:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Document type:** Comprehensive product documentation  
**Surfaces:** Next.js web console, Expo iOS/Android app, FastAPI service  
**Aligned with source:** 31 August 2026

---

## 1. Product overview

Smart Documents Hub is an operations workspace for inbound documents. It accepts the files a desk actually receives — photographs, scans, Word, Excel, PowerPoint, OpenDocument, RTF, CSV, plain text, and PDF — and turns them into:

1. **A converted file** in a chosen target format (PDF, Word, text, RTF, HTML, Excel, PowerPoint, PNG, or JPEG).
2. **A merged PDF packet** with sources kept in the order the operator chose.
3. **A classified OCR result**, including labeled fields, contacts, dates, amounts, sections, leftover unlabeled text, and the full recognized text, exported as JSON (`smartdocs.extraction.v2`).
4. **A language-model brief, question thread, and practice set**, using a per-workspace Groq key, grounded only in the file.
5. **Workspace statistics** for volume, category mix, OCR confidence, completeness, languages, file types, field coverage, and fourteen-day activity.

The product is built as one API with two clients. Authentication is email and password with a JWT. Each operator’s documents, jobs, OCR results, briefs, chat messages, and practice quizzes are isolated by `user_id`.

### 1.1 Positioning statement

For operations, finance, compliance, and field teams who receive mixed document formats and need structured facts without a desktop toolchain, Smart Documents Hub is a document-processing workspace that converts, merges, reads, classifies, and (optionally) answers questions about files — unlike generic file converters, because classification, extraction JSON, operational statistics, and file Q&A live in the same queue.

### 1.2 Product principles

| Principle | How it shows up |
| --- | --- |
| One workspace, two clients | Web and mobile call the same REST API. |
| Jobs, not hidden work | Convert, merge, and OCR are queued jobs with status, duration, and errors. |
| Native text first | Searchable PDFs use embedded text before raster OCR. |
| Classification is explicit | Twelve document categories with scores and a type confidence. |
| Extraction is complete, not sparse | The JSON keeps labeled fields *and* unlabeled leftover text. |
| Language model is opt-in | Groq is per operator, encrypted at rest, and never required for convert/OCR. |
| Grounded answers only | Q&A and practice questions may use only the file; otherwise Q&A must say the file does not say. |
| Operator-grade visual language | Paper, ink, and stamp colors; **Manrope** for titles and body; no decorative chrome. |

---

## 2. Problem and opportunity

Inbound work still arrives as phone photos, email attachments, and mixed office files. Teams then:

- Convert images and Office files to PDF in one tool.
- Merge packets in another.
- Re-type amounts, dates, and names into a spreadsheet.
- Lose track of which files were processed, at what confidence, and in which language.

Smart Documents Hub collapses that chain. An operator uploads once, runs convert/merge/OCR as jobs, downloads a PDF or an extraction JSON, and — when a Groq key is saved — writes a brief or asks about parties, dates, and obligations.

---

## 3. Product benefits

### 3.1 For the desk operator

- **Fewer desktop tools.** Images, Office, and PDF convert and merge in the browser or on a phone.
- **Camera capture.** The mobile app attaches photos and camera shots for the same jobs.
- **Readable extraction.** Categories such as invoice, passport, statement, and receipt produce labeled fields (`Vendor`, `Total`, `Passport number`) rather than a wall of OCR text.
- **Nothing dropped on the floor.** Unlabeled leftover lines stay in `unlabeled` and `recognized_text`.
- **Questions without re-reading.** After OCR (or native text), the operator can ask “What is the due date?” and receive an answer grounded in the file.

### 3.2 For operations leadership

- **A ledger of work.** Jobs show type, status, time, and duration.
- **Quality signals.** Average OCR confidence, completeness, and high/medium/low confidence buckets.
- **Mix and coverage.** Category volume, top extracted fields, languages, and file types.
- **Fourteen-day activity.** Uploads, conversions, merges, and OCR jobs.

### 3.3 For engineering and IT

- **Python where documents live.** FastAPI, Pillow, pypdf, python-docx, openpyxl, python-pptx, Tesseract/RapidOCR, optional LibreOffice.
- **Independent workers.** Redis queue plus a dedicated worker process for CPU-heavy convert and OCR.
- **Swappable storage.** `LocalStorage` methods are the contract for a later S3/MinIO implementation.
- **Postgres when it matters.** SQLite locally; PostgreSQL in Docker and production-shaped deploys.
- **OpenAPI.** `/docs` is generated from the same schemas the clients use.

### 3.4 For risk and compliance reviewers

- **Per-user isolation.** Documents and jobs are scoped to the authenticated operator.
- **No shared language-model key in the database of another user.** Each operator stores an encrypted Groq key.
- **Grounded generation.** Briefs and answers are instructed not to invent facts.
- **Demo data is explicit.** The demo operator is created only when `DEMO_SEED=true`.

---

## 4. Capabilities

A full capability list lives in [Features](./FEATURES.md). The product capabilities in operator language:

### 4.1 Convert documents

Upload one or more supported files, choose a target (`pdf`, `docx`, `txt`, `rtf`, `html`, `xlsx`, `pptx`, `png`, `jpeg`), and download the result. Multiple sources are converted to PDF first, merged if needed, then exported to the target. Multi-page image export becomes a ZIP. LibreOffice is used when installed; Python fallbacks cover `.docx`, `.xlsx`, `.pptx`, `.txt`, and `.rtf`.

### 4.2 Merge packets

Select at least two sources, set order, and produce one merged PDF. Consecutive images are batched into PDF pages; Office files are converted first.

### 4.3 OCR, classify, and extract

Run OCR on any accepted file. Native PDF text is preferred when it is usable. The pipeline then:

1. Cleans and stitches OCR lines.
2. Scores twelve categories using **per-type evidence confirmed against gold examples** (a mention of a type is not enough; unmatched files stay `other`).
3. Extracts fields, entities, key-value pairs, and line items.
4. Builds `smartdocs.extraction.v2` JSON.
5. Computes completeness from token coverage of captured structure versus recognized text.

Operators copy or download `{stem}.extracted.json`.

### 4.4 Ask about a file

With a Groq key in Settings:

- **Write a brief** — a file brief with Key facts (parties, dates, amounts, obligations, contacts) using only supported facts.
- **Ask a question** — threaded Q&A, last twenty messages sent as history, answers stored per document.
- **Practice the file** — generate 4–16 grounded questions (default 8), answer multiple-choice and short questions, reveal a file-based explanation after each attempt, and track topic mastery (latest-attempt accuracy ≥ 0.8).

The language model receives detected type, labeled fields, and clipped plain text (maximum 24,000 characters). Images without OCR cannot be briefed, asked about, or practiced until OCR has run.

### 4.5 Library

List documents (active library only), filter by search / kind / format / type / OCR, open a detail page (web) or Library tab (mobile), **view originals in the workspace** (PDF, images including HEIC/TIFF, Office, CSV, and text), download originals and outputs, **soft-delete** one or many files (blob and preview cache removed; metadata and OCR retained for statistics), see whether OCR exists (`has_ocr`), and the classified document type (`ocr_category`).

### 4.6 Statistics

Workspace-scoped overview with a **scope** of `existing` (default), `deleted`, or `all`: document count, PDF count, OCR job count, storage bytes, average OCR confidence, completeness, and processing time; languages, file types, per-category stats; fourteen-day timeline; top fields and entity types; confidence buckets; job pipeline (volume, success rate, timing by type); library composition (OCR coverage, kinds, pages); OCR text volume; and language-model engagement (briefs, Q&A, practice sets).

### 4.7 Account and settings

Register on the web (email, name, password ≥ 8 characters), sign in on web or mobile, inspect `/auth/me`, **update the display name** (`PATCH /auth/me`), **change the password** after verifying the current one (`POST /auth/password`), save or clear a Groq API key (validated against Groq’s models endpoint), and choose a model. The shipped catalog is GPT-OSS 120B (default), GPT-OSS 20B (faster), and Qwen 3.6 27B (preview). Retired Llama and Gemma ids stored on older rows map through `MODEL_ALIASES`. If the chosen model is rejected, Groq retries `openai/gpt-oss-20b` then `qwen/qwen3.6-27b`.

Web Settings is three hash-routed panels (`#profile`, `#password`, `#model`). Mobile Settings uses the same three segments. The mobile app does **not** ship a register screen; operators register on the web (or via `POST /auth/register`) and then sign in on the phone.

Password fields can reveal or hide the typed value. Settings shows a client-side strength hint for a new password; the API still requires only eight characters.

---

## 5. Document types the product understands

Classification is rule-based: **per-type evidence** plus a **versioned gold-example signature** (`exemplars.py`). Weak keyword hits that do not resemble those examples are dropped. It is not a trained neural classifier. Categories:

| Category (`DocumentCategory`) | Typical evidence |
| --- | --- |
| `passport` | MRZ line, “passport”, nationality, date of birth, surname |
| `invoice` | Tax invoice, invoice number, amount due, bill to |
| `bank_statement` | Statement of account, IBAN, opening/closing balance |
| `receipt` | Receipt, cashier, change due, POS, short text |
| `business_card` | Short text with email/phone and a role word |
| `mail` | Dear / regards / Subject: / From: / To: |
| `training_material` | Learning objectives, module, workshop, lesson |
| `id_card` | Identity card, national ID, driver licence, NRIC |
| `contract` | Agreement, hereinafter, the parties, terms and conditions |
| `medical` | Diagnosis, prescription, patient + clinic/hospital |
| `printed_data` | Job descriptions, tables, reports, residual print |
| `other` | Default when no category scores |

Expected fields per category are listed in [Variables](./VARIABLES.md) and [Extraction schema](./EXTRACTION_SCHEMA.md).

---

## 6. Who it is for

See [User personas](./PERSONAS.md). In short:

- **Amina, document-control operator** — convert, merge, OCR, library.
- **Luis, accounts-payable specialist** — invoices, receipts, line items, totals.
- **Priya, KYC reviewer** — passports, ID cards, completeness, JSON export.
- **Noah, field associate** — mobile camera capture and convert/OCR on the go.
- **Helen, operations lead** — statistics (including Existing / Deleted / All), confidence buckets, pipeline, activity.
- **Jordan, workspace admin / integrator** — API, Docker, keys, CORS.

---

## 7. User journeys (summary)

Detailed stories are in [User stories](./USER_STORIES.md).

1. **Register and enter the workspace** — email, password, JWT in `localStorage` (web) or SecureStore (mobile).
2. **Convert a phone photo to PDF** — upload → Convert → PDF → download.
3. **Export a PDF to Word** — upload PDF → target Word → download `.docx`.
4. **Build a packet** — upload three files → order → Merge → download merged PDF.
5. **Read an invoice** — OCR → category Invoice → labeled Vendor / Invoice number / Total → download JSON.
6. **Ask a question** — save Groq key → open file → Write a brief → ask “When is this due?”
7. **Review the desk** — Statistics → Existing / Deleted / All, 14-day activity, pipeline success, and confidence mix.
8. **Keep the account current** — Settings → Profile (display name) or Password (current + new).

---

## 8. Product logic (how work moves)

```mermaid
flowchart TD
  A[Operator authenticates] --> B[Upload files]
  B --> C{Job type}
  C -->|Convert| D[Normalize to PDF then export target]
  C -->|Merge| E[Order sources into one PDF]
  C -->|OCR| F[Native PDF text or raster OCR]
  D --> G[Output Document]
  E --> G
  G --> H[Classify and extract]
  F --> H
  H --> I[OcrResult + extraction JSON]
  G --> J[Library / download]
  I --> J
  I --> K[Optional Groq brief, Q&A, practice]
  B --> L[Statistics by scope]
  G --> L
  I --> L
  J -->|soft delete| M[deleted_at + blob removed]
  M --> L
```

Jobs start as `queued`, move to `processing`, then `completed` or `failed`. When `WORKER_QUEUE=true` and Redis is reachable, the API pushes `{job_id}` onto `smartdocs:jobs` and the worker process runs `process_job`. Otherwise the API processes the job in-request. Web and mobile poll `/jobs/{id}` for up to ninety seconds.

---

## 9. Business guidelines (summary)

Full rules: [Business guidelines](./BUSINESS_GUIDELINES.md).

- Work is per authenticated operator; there is no cross-user search.
- Convert requires at least one document; merge requires at least two.
- Upload is rejected for unsupported extensions and for files larger than `MAX_UPLOAD_MB` (default 50).
- OCR classification is assistive, not a legal determination of document type.
- Language-model output is assistive, must not invent facts, and is unavailable until a key is saved and the file has readable text.
- The demo account exists only for local and demo deploys (`DEMO_SEED`).

---

## 10. Technical guidelines (summary)

Full rules: [Technical guidelines](./TECH_GUIDELINES.md) and [Architecture](./ARCHITECTURE.md).

| Layer | Choice | Role |
| --- | --- | --- |
| API | FastAPI, Python 3.9+ (3.12 in Docker) | HTTP, jobs, extraction, stats, Groq proxy |
| Worker | Redis list `smartdocs:jobs` + `python -m app.worker` | Convert and OCR off the request thread |
| Data | SQLite local / PostgreSQL 16 Docker | Users, documents (soft delete), jobs, OCR, insights, chat, quizzes |
| Files | Local disk (`STORAGE_DIR`) | Object-key layout `{user_id}/originals|outputs|previews|tmp/` |
| Web | Next.js 15.5, React 19, Tailwind | Operator console |
| Mobile | Expo 52, React Native 0.76, Expo Router | iOS/Android client |
| OCR | Tesseract when present; RapidOCR (ONNX) otherwise; `pdf-text` for native PDFs | Text capture |
| Office | LibreOffice when present; Python fallbacks | High-fidelity conversion |
| LLM | Groq OpenAI-compatible Chat Completions | Briefs, Q&A, and practice questions |
| Auth | bcrypt passwords, HS256 JWT | Bearer token |

---

## 11. Tech stack (versions in repo)

| Component | Version / pin |
| --- | --- |
| FastAPI | 0.115.6 |
| Uvicorn | 0.34.0 |
| SQLAlchemy | 2.0.36 |
| Pydantic | 2.10.4 |
| Next.js | 15.5.x (`^15.5.23`) |
| React (web) | 19 |
| Tailwind CSS | 3.4.17 |
| Recharts | 2.15.0 |
| Expo | ~52.0.46 |
| React Native | 0.76.9 |
| PostgreSQL (compose) | 16-alpine |
| Redis (compose) | 7-alpine |
| RapidOCR | 1.4.4 |
| Pillow | 10.4.0 |

---

## 12. Information architecture

### Web

| Route | Purpose |
| --- | --- |
| `/` | Marketing landing |
| `/login`, `/register` | Authentication |
| `/app` | Overview |
| `/app/convert` | Conversion |
| `/app/merge` | Merge |
| `/app/ocr` | OCR and JSON |
| `/app/ask` | Pick a library file and Q&A |
| `/app/practice` | Generate and answer practice questions from a library file |
| `/app/documents` | Library |
| `/app/documents/[id]` | Document detail, OCR, brief, chat, practice |
| `/app/stats` | Statistics |
| `/app/settings` | Profile, password, Groq key and model |

### Mobile tabs

Home, Convert, Merge, OCR, Q&A (Ask and Practice modes), Library, Stats, Settings (Profile / Password / Model). Mobile has **login only** (no register route). Convert targets on mobile omit RTF; the API still accepts `rtf`.

---

## 13. Success definition

The product is successful when an operator can, in one workspace:

- Convert a mixed batch to the format a downstream system expects.
- Merge a packet without desktop Acrobat.
- Obtain a classified JSON that a human can check against the page.
- Ask a factual question about a file without leaving the workspace.
- Generate practice questions from a training pack or contract and drill weak topics.
- See whether OCR quality and volume are trending in the right direction.

Quantitative targets live in [Metrics and OKRs](./METRICS.md).

---

## 14. Out of scope (current version)

These are not product claims in the current version:

- Multi-workspace organizations, roles, or SSO.
- Shared inboxes or assignment queues.
- Human-in-the-loop correction UI for fields (JSON can be edited outside the app).
- Trained ML document classifiers or layout models (LayoutLM, Donut, etc.).
- Built-in e-signature, payments, or archival retention policies.
- S3/MinIO production storage (interface is ready; implementation is local disk).
- Billing, plans, or usage metering.

See [Guardrails](./GUARDRAILS.md) for the binding list.
