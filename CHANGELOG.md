# Changelog

All notable changes to Smart Documents Hub are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Product documentation for the current version lives in [`docs/`](./docs/README.md).

---

## [Unreleased]

### Added

- **Account settings:** operators can update the display name (`PATCH /auth/me`) and change the sign-in password (`POST /auth/password`) after verifying the current password. Blank names return 422; the same password is rejected with 400. Web and mobile Settings use three sections — Profile, Password, and Language model (Groq). Web deep-links with `#profile`, `#password`, and `#model`.
- Password fields on login, register, and Settings reveal or hide the typed value (`PasswordField` on web, `SecretField` on mobile). Settings shows a client-side strength meter (stamp / sepia / forest) for the new password; it does not change the API’s eight-character minimum.
- Product credit footer on the web landing, auth, and workspace chrome, and on every mobile `Screen`: “Developed, managed, and maintained by Rifqi Tjahyono,” with LinkedIn and website links.
- API tests for profile update and password change (`apps/api/tests/test_auth.py`).
- Product documentation refresh (31 August 2026) covering account settings, password reveal, credit footer, Next.js 15.5, and alignment of the documentation set with source.
- Practice questions generated from an imported file (Groq JSON, 4–16 questions, default 8). Operators answer multiple-choice and short questions, see a file-grounded explanation after each attempt, and track topic mastery (80% on the latest try). Web: `/app/practice` and document detail. Mobile: Practice mode on the Q&A tab.
- API: `GET/POST /documents/{id}/quiz`, `POST /documents/{id}/quiz/answers`, `POST /documents/{id}/quiz/reset`. Answers stay hidden until attempted.
- Library **filters** on web and mobile: search, kind, format, classified type, OCR presence, and sort (newest, oldest, name, size). Filtering is client-side on the operator’s library list.
- **Statistics scope** toggle: Existing (active library), Deleted (soft-removed files), or All. Query `GET /stats/overview?scope=existing|deleted|all`. Nested job, library, OCR-volume, engagement (brief / Q&A / practice), and top-entity metrics ship on the same payload.
- Product documentation refresh (20 August 2026) covering soft delete, statistics scope, library filters, expanded metrics, design tokens, guardrails, and traceability.

### Changed

- **Settings** is no longer Groq-only: Profile and Password sit beside the language-model panel on web and mobile.
- Root `.env.example` is a single copy of each variable (previously duplicated) and now documents `ALGORITHM` and `WORKER_QUEUE`.
- Next.js console pin documented as **15.5.x** (package `^15.5.23`). Type remains **Manrope** on web and mobile; serif aliases map to the same family.

- **Document preview:** View dialogs portal to `document.body` so they sit above animated workspace sections. Office files (DOC/DOCX, XLS/XLSX, PPT/PPTX, ODT/ODS/ODP, RTF, TXT, CSV) open as a cached PDF via `GET /documents/{id}/preview-pdf`, with an extracted-text fallback and slide/sheet sections. Ask and Practice panels use tighter flex scrolling so chat and practice headers no longer overlap the preview.
- **Convert and merge outputs** are automatically read, classified, and stored with an `OcrResult` (same pipeline as OCR) so library outputs show a document type and work in Q&A and Practice without a manual OCR step.
- **Library delete is a soft delete.** `DELETE /documents/{id}` and `POST /documents/bulk-delete` set `deleted_at`, remove the stored blob and cached preview PDF, and hide the file from the library (subsequent GET is 404). Metadata, OCR, brief, chat, and practice rows remain so Statistics can still report Deleted and All scopes. Confirm dialogs gate destructive actions on web.
- Groq production catalog is now GPT-OSS 120B (default), GPT-OSS 20B, and Qwen 3.6 27B. Retired Llama 3.x, Llama 4 Scout, and Gemma 2 ids alias to those models. Fallback order after the chosen id: `openai/gpt-oss-20b`, then `qwen/qwen3.6-27b`. JSON-mode practice generation retries without `response_format` if Groq rejects JSON mode.
- Web and mobile type is now **Manrope** (same family as [UMKM Hub](https://umkm-hub-web.vercel.app/)), with ~1rem cards, ~0.65rem controls, and soft lift shadows. Q&A, practice, OCR, library, and settings panels share the rounded card system.
- Operators can **view originals in the workspace** without downloading: `GET /documents/{id}/view` streams inline; PDFs and images open in the console or a preview dialog; Word/Excel/text show native extract. Mobile **View original** shows images and text in-app and opens other formats in the device viewer from cache.
- Workspace canvas no longer caps at 1180px. Feature pages use the full width beside the rail, with tighter side padding and a two-column desk (files + actions) from `lg`.
- Workspace chrome groups navigation (Desk / Process / Read / Workspace), shows an operator initial, and a Groq “Model on” chip. File type marks, numbered steps, and denser empty states land on Convert, Merge, OCR, Library, Q&A, Practice, and the landing page. Mobile Home uses action tiles for the same shortcuts.
- Cards now share a **header / body / footer** layout: stamp kicker, title, supporting line, and a paper-tinted head. Stat and shortcut cards lift on hover with a stamp hairline. Mobile cards match (header strip, soft shadow, action-tile mark).
- OCR classification and extraction now use **per-type evidence and extractors** (passport MRZ, bank transactions, receipt lines, ID/NRIC, contract parties, mail headers, training, medical, cards) instead of a single keyword table. Invoices keep the existing gated scorer.
- Classified **document type** is shown in the apps: OCR result title and score mix, library column, Q&A/practice file lists, document detail, overview OCR jobs, and mobile OCR/Q&A. `DocumentOut.ocr_category` carries the type on list and detail.
- Classification is confirmed against a **versioned gold-example set** per type. Weak keyword hits that do not look like those examples are dropped, so a mention of a document type is not treated as that document.
- Library **View** opens every supported original in the workspace: PDFs in-page, images (including HEIC/TIFF via a JPEG still), and Word/Excel/PowerPoint/OpenDocument/CSV/text as native extract. `GET /documents/{id}/preview` serves the image still.
- Library **Details** surfaces file metadata and OCR status from the library list (web Details action; mobile Library tab → detail screen).
- **UI refresh** across web and mobile feature pages: hero headers, animated section stacks, improved upload zones, stat grids, format pickers, file lists, segmented controls, and responsive desk layouts while keeping the documentary palette.
- **Skeleton loaders** on Overview, Library, document detail, Q&A, Practice (web), and Home, Library, Stats, document detail (mobile) while data is fetching.
- **Job completion feedback**: result cards pulse with a forest accent when convert/merge jobs finish; busy states show a subtle pulse label during processing.
- **Tablet desk layout**: two-column process screens from `md` breakpoint with a sticky action rail, before expanding on large desktops.

---

## [1.0.0] — 2026-08-16

Initial product baseline. This version is the first documented release of the workspace: FastAPI core, Next.js console, and Expo iOS/Android client.

### Added

#### Workspace and identity

- Email and password registration and login with bcrypt hashes and HS256 JWT (`sdh_token` on web localStorage and mobile SecureStore).
- `GET /auth/me` including `groq_configured`.
- Optional demo operator (`demo@example.com` / `demo1234`) when `DEMO_SEED=true`.
- Per-operator isolation of documents, jobs, OCR results, briefs, and chat.

#### Documents and jobs

- Multi-file upload with extension allow-list and `MAX_UPLOAD_MB` (default 50).
- Document list, download, and delete (cascade OCR, insight, chat; null output pointers on jobs).
- Job model for `convert`, `merge`, and `ocr` with statuses `queued`, `processing`, `completed`, `failed`, timestamps, `duration_ms`, and `meta`.
- Optional Redis list `smartdocs:jobs` and worker process `python -m app.worker`; in-process fallback when Redis is unavailable.
- Client polling (90 × 1s) for job completion.

#### Convert and merge

- Image to PDF (JPEG, PNG, BMP, TIFF, HEIF/HEIC, WebP, GIF, JFIF) with EXIF orientation and A4-aware page sizing.
- Office to PDF via LibreOffice when installed; Python fallbacks for `.docx`, `.xlsx`/`.csv`, `.pptx`, `.txt`/`.rtf`.
- Export targets: PDF, Word, text, RTF, HTML, Excel, PowerPoint, PNG, JPEG (aliases such as `jpg` → `jpeg`).
- Multi-page image export as ZIP.
- Multi-source convert (normalize to PDF, merge, export).
- Ordered merge of Word / images / PDF into `merged_pdf`.

#### OCR, classification, and extraction

- Native PDF text preferred when usable (`provider=pdf-text`); otherwise Tesseract or RapidOCR (`OCR_PROVIDER=auto|tesseract|rapidocr`).
- Twelve document categories with heuristic scores and type confidence.
- Field extraction, entities, key-value parsing, line items, section/list parse, unlabeled leftover.
- Extraction contract `smartdocs.extraction.v2` with summary, information, contacts, dates, amounts, recognized text, and file metadata.
- Completeness as token coverage of captured structure versus recognized text.
- JSON copy in the web OCR page and download `{stem}.extracted.json`.
- GET OCR re-polishes extraction from stored `raw_text`.

#### Language model (opt-in)

- Per-operator Groq API key, validated live, stored with Fernet derived from `SECRET_KEY`; hint only on read.
- Model choices: Llama 3.3 70B (default), Llama 3.1 8B Instant, Llama 4 Scout, GPT-OSS 20B, Gemma 2 9B; fallback to 8B Instant on model errors.
- File brief (`document_insights`) with operations-desk prompt (Brief + Key facts).
- Grounded Q&A thread (`document_chat_messages`), 24,000-character context, temperature 0.2.
- Settings on web and mobile; Q&A on Overview/Ask/document detail.

#### Statistics

- Workspace overview: document and PDF counts, OCR jobs, storage, average OCR confidence, completeness, processing time, languages, file types, category stats, 14-day timeline, top fields, confidence buckets (high ≥ 0.8, medium ≥ 0.5, low).
- Web charts (Recharts) and mobile stats tab.

#### Clients

- Next.js 15 console: landing, auth, Overview, Convert, Merge, OCR, Q&A, Library, document detail, Statistics, Settings.
- Documentary visual system: paper / ink / stamp / forest; Fraunces + Public Sans; dark sidebar `#221e1a`.
- Expo 52 app: Home, Convert, Merge, OCR, Q&A, Stats, Settings; camera and photo library capture; SecureStore session.

#### Operability

- `GET /health`.
- Docker Compose: PostgreSQL 16, Redis 7, API (Tesseract + LibreOffice), worker, web.
- SQLite for local development; PostgreSQL for Compose.
- Local object storage with `{user_id}/originals|outputs|tmp/` keys.
- Startup additive columns for `ocr_results.extracted` and user Groq fields.
- OpenAPI at `/docs`.
- API tests: classification, conversion targets, OCR layout, LLM router.

#### Documentation

- Product documentation set under `docs/` (product, PRD, personas, stories, variables with relationship charts, metrics and OKRs, design guidelines, traceability matrix, guardrails, architecture, API, data model, extraction schema, features, business and technical guidelines, glossary, documentation standard).
- This changelog.

### Security

- bcrypt password hashing; JWT bearer authentication; profile update and password change with current-password verification.
- CORS allow-list plus localhost/LAN origin regex.
- Encrypted Groq keys; keys never returned in full.
- Guardrails requiring `SECRET_KEY` change and non-public Redis on shared deploys.

---

## Version history summary

| Version | Date | Notes |
| --- | --- | --- |
| 1.0.0 | 2026-08-16 | First documented product baseline |

[1.0.0]: #100--2026-08-16
[Unreleased]: #unreleased
