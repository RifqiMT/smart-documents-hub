# Product Requirements Document (PRD)

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Status:** Implemented (describes the shipped product and the requirements it satisfies)  
**Owner:** Product team  
**Aligned with source:** 31 August 2026  
**Related:** [Product documentation](./PRODUCT.md), [User stories](./USER_STORIES.md), [Traceability](./TRACEABILITY.md), [Guardrails](./GUARDRAILS.md)

---

## 1. Summary

Smart Documents Hub is a document-processing workspace with a FastAPI core, a Next.js console, and an Expo mobile client. Operators authenticate, upload supported files, run convert / merge / OCR jobs, inspect classified extraction JSON, optionally brief and question a file with Groq, and review workspace statistics.

This PRD is the requirements baseline for 1.0.0 plus Unreleased work that is already in source (practice, statistics scope, soft delete, account settings). New work must either fit these requirements or explicitly amend them in a later version.

---

## 2. Problem statement

Operations desks receive mixed inbound files (photos, Office, PDF) and need to:

1. Produce a PDF or an office/image export without a desktop conversion toolchain.
2. Assemble ordered packets from heterogeneous sources.
3. Read text from scans and photos, classify the document, and capture labeled facts.
4. Ask factual questions about a file after it is imported, and generate practice questions to master its topics.
5. Observe processing volume and quality without exporting a spreadsheet.

Generic converters do not classify, do not emit a complete extraction JSON, do not keep a job ledger, and do not offer grounded file Q&A or practice in the same workspace.

---

## 3. Goals and non-goals

### 3.1 Goals

| ID | Goal | Success signal |
| --- | --- | --- |
| G-1 | One API for web and mobile document jobs | Both clients complete convert, merge, and OCR against `/jobs/*` |
| G-2 | High-fidelity conversion when LibreOffice is present, usable fallbacks when it is not | Office files produce PDF in Docker; `.docx`/`.xlsx`/`.pptx` still convert locally |
| G-3 | OCR that prefers native PDF text and otherwise rasters pages | Searchable PDFs skip raster when text is usable |
| G-4 | Deterministic classification into twelve categories with extracted fields | Invoice, passport, and similar fixtures classify correctly in tests |
| G-5 | Complete extraction JSON (`smartdocs.extraction.v2`) | JSON includes `information`, leftover `unlabeled`, and `recognized_text` |
| G-6 | Opt-in language-model brief, Q&A, and practice questions, grounded in the file | No Groq key → convert/OCR still work; with key → brief/Q&A/quiz require readable text |
| G-7 | Operator statistics for the authenticated workspace only | `/stats/overview` never includes another user’s rows |
| G-8 | Safe-enough local demo, explicit production hardening | Demo user only if `DEMO_SEED=true`; `SECRET_KEY` documented as mandatory |

### 3.2 Non-goals (1.0.0)

| ID | Non-goal |
| --- | --- |
| NG-1 | Organization accounts, roles, SSO, SCIM |
| NG-2 | Multi-tenant admin console |
| NG-3 | Trained neural document classification or layout parsing as a service |
| NG-4 | In-app field correction, annotation, or redaction editor |
| NG-5 | Long-term records management, legal hold, or retention schedules |
| NG-6 | Metered billing |
| NG-7 | Real-time collaborative editing of PDFs |
| NG-8 | Storing Groq keys in environment variables as the product path (keys are per user) |

---

## 4. Users and contexts

Primary personas (see [PERSONAS.md](./PERSONAS.md)):

- **P-OPS** Amina — document-control operator  
- **P-AP** Luis — accounts payable  
- **P-KYC** Priya — identity reviewer  
- **P-FLD** Noah — field associate (mobile)  
- **P-LEAD** Helen — operations lead  
- **P-IT** Jordan — integrator / admin  

Contexts: office browser (desktop/tablet), iOS/Android with camera, local development, Docker production-shaped stack.

---

## 5. Scope

### 5.1 In scope

- Email/password registration (web and API) and login (web and mobile); JWT bearer auth; display-name update; password change with current-password verification.
- Multi-file upload with extension allow-list and size cap.
- Convert job with selectable export target.
- Merge job with operator-defined order.
- OCR job with classification, field extraction, completeness, JSON export.
- Document library: list, get, view originals in-app, native text, download, filter (client), soft-delete one or many (blob removed; metadata retained for stats).
- Groq settings: save (validated), clear, model choice.
- Document brief create/get; document chat list/ask; practice quiz generate/answer/reset.
- Health endpoint; stats overview with existing / deleted / all scope and nested job, library, OCR-volume, and engagement metrics.
- Web console matching the journeys above.
- Mobile tabs: Home, Convert, Merge, OCR, Q&A (Ask / Practice), Library, Stats, Settings.
- SQLite and PostgreSQL; optional Redis worker; local object storage.
- Demo seed user.

### 5.2 Out of scope

Listed in §3.2 and [Guardrails](./GUARDRAILS.md).

---

## 6. Functional requirements

Requirements use MoSCoW. **M** = must (shipped), **S** = should (shipped if noted), **C** = could (future), **W** = won’t (1.0.0).

### 6.1 Identity and session

| ID | Requirement | Priority | Acceptance |
| --- | --- | --- | --- |
| FR-AUTH-01 | An operator can register with email, name, and password of at least 8 characters | M | `POST /auth/register` returns a bearer token; duplicate email returns 409 |
| FR-AUTH-02 | An operator can sign in with email and password | M | Invalid credentials return 401 |
| FR-AUTH-03 | Protected routes require `Authorization: Bearer` | M | Missing/invalid token returns 401 |
| FR-AUTH-04 | Tokens expire according to `ACCESS_TOKEN_EXPIRE_MINUTES` (default 10,080 minutes) | M | JWT `exp` is set; expired tokens are rejected |
| FR-AUTH-05 | `/auth/me` returns id, email, name, created_at, and whether Groq is configured | M | `groq_configured` is true only if an encrypted key exists |
| FR-AUTH-06 | Web stores the token in `localStorage` key `sdh_token`; mobile uses SecureStore | M | Sign-out clears the token and returns to login |
| FR-AUTH-07 | Optional demo operator `demo@example.com` / `demo1234` when `DEMO_SEED=true` | S | Seed is idempotent and skipped when the email exists |
| FR-AUTH-08 | An operator can update the display name (1–120 characters after trim) | M | `PATCH /auth/me`; blank/whitespace name returns 422; response is `UserOut` |
| FR-AUTH-09 | An operator can change the password by supplying the current password and a new password of at least 8 characters | M | `POST /auth/password` returns 204; wrong current → 401; same password → 400; subsequent login uses the new password |

### 6.2 Documents

| ID | Requirement | Priority | Acceptance |
| --- | --- | --- | --- |
| FR-DOC-01 | Upload one or more files to `/documents/upload` | M | Each file becomes a `Document` of kind `original` |
| FR-DOC-02 | Reject unsupported extensions | M | HTTP 400 with filename |
| FR-DOC-03 | Reject files larger than `MAX_UPLOAD_MB` | M | HTTP 413 |
| FR-DOC-04 | List documents for the current operator only, newest first | M | Another user’s files never appear |
| FR-DOC-05 | Download streams the stored bytes with original filename | M | 404 if the blob is missing |
| FR-DOC-06 | Delete is a **soft delete**: set `deleted_at`, remove the blob and cached preview PDF, hide the row from the library | M | HTTP 204; subsequent GET/list is 404; OCR, brief, chat, and quiz rows remain for statistics |
| FR-DOC-07 | `has_ocr` is true when an `OcrResult` exists for the document | M | Library and detail reflect OCR state |
| FR-DOC-08 | Operators can view the original file in the workspace without downloading it | M | `GET /documents/{id}/view` is inline; `/preview` JPEG for images; `/preview-pdf` for Office pages; web/mobile show PDF, images, and native office/text |
| FR-DOC-09 | Operators can soft-delete one or many owned documents in one request | M | `POST /documents/bulk-delete` returns `{ deleted: N }`; unknown ids 404 |
| FR-DOC-10 | Operators can read native text of an office or text original without running OCR | M | `GET /documents/{id}/text` returns `{ document_id, text, available }` |
| FR-DOC-11 | Library list can be filtered and sorted on the client | M | Search, kind, format, category, OCR yes/no, sort; web `LibraryFilters`, mobile `libraryFilters.ts` |

Supported extensions: `.jpg .jpeg .png .bmp .tif .tiff .heif .heic .webp .gif .jfif .pdf .doc .docx .xls .xlsx .ppt .pptx .odt .ods .odp .rtf .txt .csv`.

### 6.3 Jobs

| ID | Requirement | Priority | Acceptance |
| --- | --- | --- | --- |
| FR-JOB-01 | Convert, merge, and OCR are persisted jobs with status `queued`, `processing`, `completed`, `failed` | M | Status transitions are recorded with `started_at` / `completed_at` |
| FR-JOB-02 | Convert accepts `document_ids` (min 1), optional `filename`, optional `target` (default `pdf`) | M | Unknown target raises a clear error |
| FR-JOB-03 | Merge accepts `document_ids` (min 2) and optional `filename` | M | Order of IDs is the packet order |
| FR-JOB-04 | OCR accepts `document_id` and `convert_if_needed` (default true) | M | The flag is stored on job `meta`. The OCR pipeline **always** converts non-PDF/non-image sources before reading; the worker does not currently branch on the flag |
| FR-JOB-05 | Failed jobs store `error_message` and do not throw away prior documents | M | Status `failed` is visible to the client |
| FR-JOB-06 | When Redis is configured and reachable, jobs may be processed by the worker | S | Fallback: in-process `process_job` |
| FR-JOB-07 | Clients poll job status until completed/failed or 90 attempts × 1s | M | Timeout error if still running |
| FR-JOB-08 | List jobs returns the latest 100 for the operator | M | Includes `duration_ms` when both timestamps exist |

### 6.4 Conversion and merge

| ID | Requirement | Priority | Acceptance |
| --- | --- | --- | --- |
| FR-CVT-01 | Images become PDF pages with EXIF orientation and A4-aware page size | M | JPEG/PNG/TIFF/HEIF/WebP convert |
| FR-CVT-02 | Office files convert via LibreOffice when installed, else Python fallbacks for docx/xlsx/pptx/txt/rtf | M | Docker image includes LibreOffice |
| FR-CVT-03 | Export targets: pdf, docx, txt, rtf, html, xlsx, pptx, png, jpeg | M | Aliases such as `jpg` → `jpeg` work |
| FR-CVT-04 | Multi-page PNG/JPEG export is a ZIP | M | Extension `.zip` when pages > 1 |
| FR-CVT-05 | Multiple convert sources are merged to PDF before export | M | One output document |
| FR-CVT-06 | Merge keeps operator order; consecutive images batch into PDF | M | Packet page order matches selection order |
| FR-CVT-07 | Output documents are stored under `{user_id}/outputs/` with kind `pdf`, `merged_pdf`, or `converted` | M | Downloadable from the library |
| FR-CVT-08 | Convert and merge outputs are classified with the same OCR pipeline when readable text exists | S | Output `has_ocr` and `ocr_category` are set; failure to classify does not fail the job |

### 6.5 OCR and extraction

| ID | Requirement | Priority | Acceptance |
| --- | --- | --- | --- |
| FR-OCR-01 | Prefer native PDF text when `text_is_usable` | M | Provider name `pdf-text`, confidence 0.99 when used as primary |
| FR-OCR-02 | Otherwise raster pages and run Tesseract or RapidOCR (`OCR_PROVIDER=auto\|tesseract\|rapidocr`) | M | Provider recorded on job `meta` |
| FR-OCR-03 | Classify into the twelve `DocumentCategory` values with scores and confidence | M | Tests cover invoice vs job-description vs card |
| FR-OCR-04 | Extract category-appropriate fields plus universal contacts/dates/amounts | M | `fields` and `entities` populated |
| FR-OCR-05 | Emit `smartdocs.extraction.v2` with summary, type, information, contents, lists, unlabeled, recognized_lines, line_items, contacts, dates, amounts, ibans, recognized_text, file metadata | M | JSON download uses that schema |
| FR-OCR-06 | Completeness is token coverage of captured structure vs recognized text | M | Empty text → 0; full coverage → 1.0 |
| FR-OCR-07 | Re-running OCR replaces the previous result for that document | M | Unique `document_id` on `ocr_results` |
| FR-OCR-08 | GET OCR re-runs extraction polish from stored `raw_text` so JSON stays current | M | `/ocr/{id}` and `/ocr/{id}/json` |

### 6.6 Language model

| ID | Requirement | Priority | Acceptance |
| --- | --- | --- | --- |
| FR-LLM-01 | Operators save a Groq API key after live validation | M | Invalid key rejected; key stored encrypted |
| FR-LLM-02 | Key hint shows first 4 and last 4 characters | M | Full key never returned |
| FR-LLM-03 | Operators may clear the key | M | `configured` becomes false |
| FR-LLM-04 | Model list is GPT-OSS 120B (default), GPT-OSS 20B, and Qwen 3.6 27B; retired Llama/Gemma ids alias to current models | M | Settings UI shows `GROQ_MODEL_OPTIONS`; `resolve_model` maps aliases |
| FR-LLM-05 | Brief uses a fixed operations-desk prompt (Brief + Key facts bullets) | M | Stored on `document_insights` |
| FR-LLM-06 | Q&A uses only the document; if missing, answer “The file does not say.” | M | System prompt in `llm.py` |
| FR-LLM-07 | Questions 1–4000 characters; chat history last 20 sent, last 50 returned | M | Schema `AskRequest` |
| FR-LLM-08 | Context clipped to 24,000 characters | M | `document_plain_text` |
| FR-LLM-09 | If the chosen model fails, retry `openai/gpt-oss-20b` then `qwen/qwen3.6-27b` | S | `FALLBACK_MODELS` in `groq.py` |
| FR-LLM-10 | Convert/OCR work without a Groq key | M | Settings empty does not block jobs |
| FR-LLM-11 | Operators can generate 4–16 practice questions from one imported file | M | `POST /documents/{id}/quiz`; requires key and readable text |
| FR-LLM-12 | Correct answers and explanations are omitted until the question is attempted | M | `QuizQuestionOut.answer` is null when `revealed` is false |
| FR-LLM-13 | Submitting an answer grades it and persists the attempt without calling Groq | M | Multiple-choice exact/letter match; short answers lenient |
| FR-LLM-14 | Topic mastery is latest-attempt accuracy; ≥ 0.8 with at least one attempt is mastered | M | `mastery.by_topic`; reset clears attempts; regenerate replaces the set |

### 6.7 Statistics

| ID | Requirement | Priority | Acceptance |
| --- | --- | --- | --- |
| FR-STA-01 | Overview includes document, PDF, OCR job, and storage totals for the active **scope** | M | `/stats/overview`; default `scope=existing` |
| FR-STA-02 | Averages: OCR confidence, completeness, processing milliseconds | M | Mean of non-null values in scope |
| FR-STA-03 | Languages and file types as histograms | M | Keys are language codes / extensions |
| FR-STA-04 | Per-category count and averages | M | Sorted by count descending |
| FR-STA-05 | Top 12 field names by occurrence | M | From `OcrResult.fields` keys |
| FR-STA-06 | Confidence buckets: high ≥ 0.8, medium ≥ 0.5, else low | M | Counts only |
| FR-STA-07 | Timeline of last 14 UTC days: uploads, conversions, merges, OCR jobs | M | Zero-filled days included |
| FR-STA-08 | Operators can switch statistics between existing, deleted, and all documents | M | Query `scope`; `scope_counts` reports each option |
| FR-STA-09 | Job pipeline metrics: counts by type and status, success rate, average duration by type | M | `StatsOverview.jobs` |
| FR-STA-10 | Library composition: OCR coverage, average size, total pages, kind histogram | M | `StatsOverview.library` |
| FR-STA-11 | OCR text volume and average category confidence | M | `StatsOverview.ocr_volume` |
| FR-STA-12 | Language-model engagement: briefs, Q&A documents/messages, practice sets in scope | M | `StatsOverview.engagement` |
| FR-STA-13 | Top 10 entity types by occurrence | M | `StatsOverview.top_entity_types` |

### 6.8 Clients

| ID | Requirement | Priority | Acceptance |
| --- | --- | --- | --- |
| FR-WEB-01 | Landing explains convert, merge, OCR, Q&A, practice, statistics | M | `/` |
| FR-WEB-02 | Authenticated chrome: Overview, Convert, Merge, OCR, Q&A, Practice, Library, Statistics, Settings | M | `/app/*` |
| FR-WEB-03 | Convert UI lists all export targets | M | Buttons for pdf through jpeg |
| FR-WEB-04 | Merge UI supports reorder | M | Move up/down |
| FR-WEB-05 | OCR UI copy and download JSON | M | Clipboard + attachment download |
| FR-WEB-06 | Statistics page charts timeline, categories, types, languages, buckets | M | Recharts |
| FR-WEB-07 | Unauthenticated `/app` redirects to login | M | Token check in layout |
| FR-WEB-08 | Settings has Profile, Password, and Language model sections | M | Hash `#profile` / `#password` / `#model`; password fields reveal/hide; strength meter is client-only |
| FR-MOB-01 | Tabs: Home, Convert, Merge, OCR, Q&A, Library, Stats, Settings | M | Expo Router tabs |
| FR-MOB-02 | Camera and photo library permissions for capture | M | `app.json` usage strings |
| FR-MOB-03 | API base URL configurable via `EXPO_PUBLIC_API_URL` | M | LAN / emulator documented |
| FR-MOB-04 | Settings mirrors Profile / Password / Model; login only (no register screen) | M | `updateProfile` / `changePassword`; convert target chips omit RTF |

### 6.9 Operability

| ID | Requirement | Priority | Acceptance |
| --- | --- | --- | --- |
| FR-OPS-01 | `GET /health` returns status ok and app name | M | No auth |
| FR-OPS-02 | CORS origins from `CORS_ORIGINS` plus localhost/LAN regex | M | Web and Expo origins |
| FR-OPS-03 | Docker Compose runs Postgres, Redis, API, worker, web | M | `docker compose up --build` |
| FR-OPS-04 | Startup creates tables and additive columns (`extracted`, Groq columns, `documents.deleted_at`) | M | SQLite and Postgres paths |

---

## 7. Non-functional requirements

| ID | Requirement | Target |
| --- | --- | --- |
| NFR-01 | API processable locally on Python 3.9+ | Documented in README |
| NFR-02 | Web on Node 20+ | Documented in README |
| NFR-03 | Upload cap default 50 MB, configurable | `MAX_UPLOAD_MB` |
| NFR-04 | Passwords hashed with bcrypt | `passlib` |
| NFR-05 | Groq keys encrypted with Fernet derived from `SECRET_KEY` | `services/secrets.py` |
| NFR-06 | Image decompression bomb limit 80,000,000 pixels | Pillow `MAX_IMAGE_PIXELS` |
| NFR-07 | Groq HTTP timeout 90s (chat), 20s (key validation) | `groq.py` |
| NFR-08 | Worker survives Redis blips (retry loop 3s) | `worker.py` |
| NFR-09 | SQLAlchemy pool_pre_ping for Postgres | `db.py` |
| NFR-10 | Production `SECRET_KEY` must be changed | README + guardrails |
| NFR-11 | Redis port must not be public | README + guardrails |
| NFR-12 | Tests cover classify, conversion targets, OCR layout, Groq settings/chat, quiz, documents, jobs, stats, and auth profile/password | `apps/api/tests/` |

---

## 8. User experience requirements

| ID | Requirement |
| --- | --- |
| UX-01 | Visual language: paper background `#EFE7D9`, ink `#1A1714`, stamp `#9B2C2C`, forest `#1F4D3A` |
| UX-02 | Manrope for headings and body (web `next/font`, mobile Expo Google Fonts); tight tracking on titles |
| UX-03 | Dark sidebar `#221e1a` with paper text; active nav inverts to paper/ink |
| UX-04 | Primary destructive/accent actions use stamp (OCR extract, landing CTA) |
| UX-05 | Ink filled buttons for convert/confirm; outline ink for secondary |
| UX-06 | Copy is operational English (“Write a brief”, “The file does not say”), not chatbot marketing |
| UX-07 | Errors surface the API `detail` string in stamp color |
| UX-08 | Mobile tab bar uses paper background, stamp active tint |
| UX-09 | Cards use ~1rem radius and soft lift (`shadow-soft` / `shadow-lift`); do not add heavy drop shadows |
| UX-10 | Destructive library actions use a confirm dialog before calling delete |
| UX-11 | Password and Groq key inputs offer Show / Hide; they never echo a stored hash or full Groq key |
| UX-12 | A product credit footer names the maintainer on landing, auth, workspace, and mobile screens |
| UX-13 | Settings password strength is a client hint (stamp / sepia / forest); it does not change API validation |

Full tokens: [Design guidelines](./DESIGN_GUIDELINES.md).

---

## 9. Data and privacy requirements

| ID | Requirement |
| --- | --- |
| DR-01 | All documents, jobs, OCR, insights, and chat rows include `user_id` and are filtered by it |
| DR-02 | Object keys are prefixed with `user_id` |
| DR-03 | Language-model keys are encrypted at rest; API returns only a hint |
| DR-04 | Chat, briefs, and practice rows persist after soft delete so Deleted-scope statistics remain meaningful; they are not reachable via library GET |
| DR-05 | No analytics SDK ships in 1.0.0; stats are computed from the operator’s own tables |
| DR-06 | Soft delete removes stored bytes; it does not purge OCR or language-model rows |

---

## 10. Dependencies and assumptions

- Groq account and API key are the operator’s responsibility.
- LibreOffice and Tesseract are present in the API Docker image; local macOS/Windows may use RapidOCR and Python fallbacks.
- Clients can reach the API (localhost, LAN IP, or `10.0.2.2` for Android emulator).
- Operators process files they are entitled to process.

---

## 11. Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| OCR misclassifies a document | Wrong field set | Scores + type confidence + full `recognized_text` always retained |
| Heuristic extraction misses a total | AP error | Completeness, unlabeled leftover, JSON review |
| Groq hallucinates | Bad operational decision | Grounded prompt; “The file does not say”; temperature 0.2 |
| Large files / huge images | Worker OOM | 50 MB cap; 80 MP pixel cap |
| `SECRET_KEY` left default | Token and Groq-key compromise | README, `.env.example`, guardrails |
| In-process jobs block the API | Latency under load | `WORKER_QUEUE` + Redis worker |
| Demo credentials on a public deploy | Unauthorized access | `DEMO_SEED=false` in production |

---

## 12. Release criteria (1.0.0)

- [x] Auth (including profile and password), upload, convert, merge, OCR, stats, settings, brief, Q&A, practice available on API and web.
- [x] Mobile tabs cover the same jobs, including Library; Settings covers profile, password, and Groq.
- [x] Docker Compose starts the production-shaped stack.
- [x] Extraction schema versioned as `smartdocs.extraction.v2`.
- [x] API tests for classify, conversion, OCR layout, LLM, quiz, documents, jobs, stats, and auth.
- [x] Product documentation set in `docs/` aligned with source.

---

## 13. Open questions (post-1.0)

| ID | Question | Implication |
| --- | --- | --- |
| OQ-1 | When should S3/MinIO replace local disk? | Storage adapter already named |
| OQ-2 | Should completeness be field-recall against `EXPECTED_FIELDS` as well as token coverage? | Metrics definition |
| OQ-3 | Organization and role model? | AuthN/AuthZ redesign |
| OQ-4 | Human correction loop for fields? | New UI and audit trail |
