# Changelog

All notable changes to Smart Documents Hub are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Product documentation for the current version lives in [`docs/`](./docs/README.md).

---

## [Unreleased]

### Added

- Practice questions generated from an imported file (Groq JSON, 4–16 questions, default 8). Operators answer multiple-choice and short questions, see a file-grounded explanation after each attempt, and track topic mastery (80% on the latest try). Web: `/app/practice` and document detail. Mobile: Practice mode on the Q&A tab.
- API: `GET/POST /documents/{id}/quiz`, `POST /documents/{id}/quiz/answers`, `POST /documents/{id}/quiz/reset`. Answers stay hidden until attempted. Delete document cascades the quiz row (`document_quizzes`).
- Product documentation refresh (19 August 2026) covering practice formulas, Groq catalog, metrics, guardrails, and traceability.

### Changed

- Groq production catalog is now GPT-OSS 120B (default), GPT-OSS 20B, and Qwen 3.6 27B. Retired Llama 3.x, Llama 4 Scout, and Gemma 2 ids alias to those models. Fallback order after the chosen id: `openai/gpt-oss-20b`, then `qwen/qwen3.6-27b`. JSON-mode practice generation retries without `response_format` if Groq rejects JSON mode.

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

- bcrypt password hashing; JWT bearer authentication.
- CORS allow-list plus localhost/LAN origin regex.
- Encrypted Groq keys; keys never returned in full.
- Guardrails requiring `SECRET_KEY` change and non-public Redis on shared deploys.

---

## Unreleased

Changes after 1.0.0 will be listed here until the next version tag.

### Planned documentation practice

- Every user-facing field or formula change updates `docs/VARIABLES.md` and this changelog in the same change.

---

## Version history summary

| Version | Date | Notes |
| --- | --- | --- |
| 1.0.0 | 2026-08-16 | First documented product baseline |

[1.0.0]: #100--2026-08-16
[Unreleased]: #unreleased
