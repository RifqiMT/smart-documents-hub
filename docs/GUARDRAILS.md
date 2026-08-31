# Guardrails

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Audience:** Product, engineering, design, and anyone extending the apps  
**Purpose:** Binding technical and business limitations. If a proposal conflicts with this file, change this file deliberately (with a changelog entry) or reject the proposal.  
**Aligned with source:** 31 August 2026

Related: [PRD non-goals](./PRD.md), [Technical guidelines](./TECH_GUIDELINES.md), [Business guidelines](./BUSINESS_GUIDELINES.md).

---

## 1. How to use this document

Guardrails are **constraints**, not backlog ideas. They exist so the team does not:

- Break operator isolation.
- Promise classification or language-model accuracy the product cannot stand behind.
- Blow memory or disk on a single upload.
- Ship a second product inside the first (SSO, billing, records management).

Each guardrail has an ID, a statement, a rationale, and what to do instead.

---

## 2. Business guardrails

| ID | Guardrail | Rationale | Instead |
| --- | --- | --- | --- |
| BG-01 | The product is an **assistive operations workspace**, not a legal determination of document type, identity, or payment due. | Heuristic classification and OCR errors are expected. | Show category, confidence, completeness, and `recognized_text` so a human decides. |
| BG-02 | Language-model briefs and answers are **assistive and grounded**. They must not be marketed as guaranteed extraction. | Groq can be wrong; temperature is low but non-zero. | Prompt: use only the file; omit unsupported facts; “The file does not say.” |
| BG-03 | **No cross-operator visibility.** There is no shared inbox, assignment, or org-wide search in 1.0.0. | Isolation is a privacy requirement (DR-01). | Add organizations only via a versioned PRD change. |
| BG-04 | **Do not sell “100% OCR accuracy” or “AI accuracy”** without a named gold set and formula in METRICS.md. | Unnamed percentages are a documentation violation. | Publish PM-QLT metrics as defined. |
| BG-05 | Operators process files they are **entitled to process**. The product does not implement rights management beyond login. | Not a DAM/EDRM. | Keep auth; document the assumption. |
| BG-06 | **Demo credentials are not a production account.** `DEMO_SEED` must be false on shared deploys. | Public demo passwords are an incident waiting. | Seed only locally; rotate if ever exposed. |
| BG-07 | **Do not store customer Groq keys in repo, tickets, or `.env` as the product path.** Keys are per user, encrypted. | NG-8; key leakage. | Settings UI + `groq_api_key_encrypted`. |
| BG-08 | Extraction JSON may contain **personal data** (names, ID numbers, MRZ). Treat downloads as sensitive. | KYC and AP files. | Soft-delete removes blobs; do not log extra copies. |
| BG-09 | **No billing, plans, or metered SKUs** in 1.0.0. | NG-6. | Track usage internally if needed; do not build checkout. |
| BG-10 | **No e-signature, payments, or archival retention** features. | NG-5, NG-7. | Export PDF/JSON to systems that already do those jobs. |

---

## 3. Product-scope guardrails

| ID | Guardrail | Rationale | Instead |
| --- | --- | --- | --- |
| SG-01 | Do not add SSO, SCIM, or roles without a new PRD version. | NG-1. | JWT email/password remains. |
| SG-02 | Do not add an in-app field correction editor in 1.0.x without traceability and audit. | NG-4. | Operators edit JSON outside the app. |
| SG-03 | Do not replace heuristic classification with an undocumentable model drop-in. | G-4 is deterministic and testable. | If adding ML, version it, evaluate it, and keep heuristics as fallback. |
| SG-04 | Do not silently drop unrecognized text. | P-AP / G-5. | Always keep `unlabeled` and `recognized_text`. |
| SG-05 | Do not run Q&A or practice generation against a file with **no readable text**. | FR-LLM-08 / 400 response. | Require OCR or native text first. |
| SG-06 | Do not block convert/merge/OCR on missing Groq key. | FR-LLM-10. | Gate only brief, chat, and practice. |
| SG-07 | Do not invent a second extraction schema without bumping `smartdocs.extraction.v2`. | Integrators depend on the contract. | Add `v3` and document it. |
| SG-08 | Completeness is **token coverage**, not gold-field recall. Do not relabel it “accuracy.” | VARIABLES.md §5.1. | Add a new metric if you mean field recall. |
| SG-09 | Statistics remain **per operator**. No global admin totals in `/stats/overview`. | G-7. | New admin API if fleet view is required. |
| SG-10 | Chat history sent to Groq is the **last 20** messages; list returns **50**. Do not load entire threads into the prompt. | Cost and token limits. | Summarize or paginate in a later version. |

---

## 4. Technical guardrails

### 4.1 Size, time, and payload

| ID | Limit | Value | Enforced in |
| --- | --- | --- | --- |
| TG-01 | Maximum upload size | `MAX_UPLOAD_MB` default **50** MB per file | `routers/documents.py` → HTTP 413 |
| TG-02 | Image pixels | Pillow `MAX_IMAGE_PIXELS = 80_000_000` | `conversion.py` |
| TG-03 | Question length | **1–4000** characters (Q&A) | `AskRequest` |
| TG-03b | Practice answer length | **1–2000** characters | `QuizAnswerRequest` |
| TG-04 | LLM file context | **24,000** characters | `MAX_CONTEXT_CHARS` |
| TG-05 | Client job poll | **90** attempts × **1** second | `api.enqueue` web (and mobile equivalent) |
| TG-06 | Groq chat timeout | **90** seconds | `groq.py` |
| TG-07 | Groq key validation timeout | **20** seconds | `groq.py` |
| TG-08 | Job list cap | Latest **100** jobs | `GET /jobs` |
| TG-09 | Line items cap | **50** rows | `parse_line_items` |
| TG-10 | Entity caps | Phones/dates/amounts **30**, URLs **20** | `extract_fields` |
| TG-11 | Merge minimum | **2** documents | `MergeRequest` |
| TG-12 | Convert minimum | **1** document | `ConvertRequest` |
| TG-13 | Password minimum | **8** characters | `UserCreate`, `PasswordChange.new_password` |
| TG-14 | Display name | **1–120** characters after trim | `UserCreate`, `UserProfileUpdate`; blank after strip → 422 |
| TG-15 | JWT lifetime | Default **10,080** minutes (7 days) | `ACCESS_TOKEN_EXPIRE_MINUTES` |
| TG-16 | Chat completion temperature | **0.2** (brief, Q&A); **0.35** (practice generation) | `chat_completion` / `create_quiz` |
| TG-17 | Unlabeled passages | Max **100** | `collect_unlabeled` |
| TG-18 | Contents / lists | Max **60** sections, **40** lists | `parse_contents` |
| TG-18b | Practice question count | **4–16**, default **8**; parser requires at least 4 usable | `QuizGenerateRequest`, `MIN_QUESTIONS` |

Raising TG-01 or TG-02 requires a memory review of workers (PDF raster at scale 3.0 for OCR).

### 4.2 Formats

| ID | Guardrail |
| --- | --- |
| TG-19 | Upload **allow-list only** (`SUPPORTED_EXTENSIONS`). No generic “any file.” |
| TG-20 | Convert **targets** are only `EXPORT_TARGETS` (pdf, docx, txt, rtf, html, xlsx, pptx, png, jpeg) plus documented aliases. |
| TG-21 | Multi-page PNG/JPEG export is a **ZIP**, not a multi-frame JPEG. |
| TG-22 | Legacy `.doc` / `.xls` / `.ppt` / OpenDocument **require LibreOffice** for a high-fidelity path; Python fallbacks do not cover all of those equally. |
| TG-23 | HEIF/HEIC depends on `pillow-heif` registering successfully; if registration fails, treat as unsupported at runtime. |

### 4.3 Architecture

| ID | Guardrail |
| --- | --- |
| TG-24 | **One API** for web and mobile. Do not fork business logic into Next.js Route Handlers. |
| TG-25 | CPU-heavy work belongs in **jobs** (and the worker when `WORKER_QUEUE` is on). Do not OCR inside a Next.js server component. |
| TG-26 | Storage implementations must keep the **`LocalStorage` method set** (`save_bytes`, `path_for`, `delete`, …). |
| TG-27 | Object keys **start with `user_id`**. Never store two operators’ blobs in an unprefixed folder. |
| TG-28 | Redis is a **queue**, not a database of documents. Do not put file bytes on Redis. |
| TG-29 | Do **not expose Redis** to the public internet. |
| TG-30 | SQLite is for **local** development. Shared deploys use PostgreSQL. |
| TG-31 | Additive schema changes follow the existing `ensure_*` startup pattern or proper migrations — do not edit SQLite files by hand in production. |
| TG-32 | Worker crash loop: retry in **3 seconds**; do not exit-loop without logs. |
| TG-52 | Statistics `scope` is `existing`, `deleted`, or `all`. Do not mix operators. Orphan job references (hard-deleted ids from the pre-soft-delete era) count only in `deleted` and `all`. |
| TG-54 | `OcrRequest.convert_if_needed` is accepted and stored on job `meta`. Do not document it as a user-facing toggle until the worker reads it. OCR always converts non-PDF/non-image sources. |

### 4.4 Security

| ID | Guardrail |
| --- | --- |
| TG-33 | Change `SECRET_KEY` before any shared deployment. Default is public in `.env.example`. |
| TG-34 | JWT and Groq-key Fernet **both derive from `SECRET_KEY`**. Rotating the key invalidates sessions **and** stored Groq keys. |
| TG-35 | Passwords: bcrypt only. Never log passwords or Groq keys. Password change requires the current password; the new password must differ. |
| TG-36 | API never returns `hashed_password` or decrypted Groq keys — only `hint`. Profile GET/PATCH returns `UserOut` only. |
| TG-37 | CORS is an allow-list plus a **localhost/LAN regex**. Do not set `allow_origins=["*"]` with credentials. |
| TG-38 | All document, job, OCR, insight, and chat queries **filter `user_id`**. A 404 is the correct response for another user’s id (do not leak existence beyond that pattern already used). |
| TG-39 | Soft delete must remove the **blob and cached preview PDF** and set `deleted_at`. Do not purge OCR / insight / chat / quiz rows (statistics depend on them). |
| TG-40 | Health endpoint is public; it must **not** return secrets or counts. |

### 4.5 OCR and classification

| ID | Guardrail |
| --- | --- |
| TG-41 | Prefer **native PDF text** when `text_is_usable`. Do not raster a searchable PDF by default. |
| TG-42 | `OCR_PROVIDER=auto` uses Tesseract when the binary exists, else RapidOCR. Do not assume Tesseract on a bare laptop. |
| TG-43 | Default OCR language pack is **English** (`OCR_LANGUAGES=eng`). Other languages need image packs and a settings change. |
| TG-44 | Classification scores are **heuristics**. Do not persist a second “official type” without human confirmation UI (out of scope). |
| TG-45 | Re-running OCR **replaces** the previous result for that document (unique `document_id`). |

### 4.6 Language model

| ID | Guardrail |
| --- | --- |
| TG-46 | Validate Groq keys **live** before save. |
| TG-47 | If the chosen model fails with a retryable model/400 error, try **`openai/gpt-oss-20b`** then **`qwen/qwen3.6-27b`**. Do not retry 401/403. JSON-mode failures may retry the same model without `response_format`. |
| TG-48 | System prompts must remain **grounded** (no “invent a plausible due date”). |
| TG-49 | Do not send the entire library to Groq — **one document** per brief/thread/practice set. |
| TG-50 | Groq is a **runtime dependency of brief, Q&A, and practice only**. Outage must not take down convert/OCR. |
| TG-51 | Practice answers stay **hidden until attempted**. Do not return `answer` or `explanation` on GET for unrevealed questions. |

---

## 5. UX and design guardrails

| ID | Guardrail |
| --- | --- |
| UG-01 | Do not introduce a second color system. Extend [Design guidelines](./DESIGN_GUIDELINES.md). |
| UG-02 | Raised surfaces use **soft lift** (`shadow-soft` / `shadow-lift`) and **~1rem card radius**. Do not add heavy drop shadows or a competing geometry. |
| UG-03 | Stamp red is not a general primary for every screen — convert/merge stay ink. |
| UG-04 | Do not hide `error_message` behind generic “Something went wrong.” |
| UG-05 | Sidebar remains text-first; do not icon-only the information architecture. |
| UG-06 | No dark-mode canvas. `colorScheme` is light. |
| UG-07 | Client password-strength meters are hints, not a second validation policy. The API remains “minimum eight characters.” |
| UG-08 | The credit footer is attribution, not a feature surface. Do not replace it with analytics or a newsletter form. |

---

## 6. Documentation guardrails

| ID | Guardrail |
| --- | --- |
| DG-01 | Source of truth for field meaning is [VARIABLES.md](./VARIABLES.md). |
| DG-02 | New API fields need schema `description`, a variables row, and a changelog entry. |
| DG-03 | Do not document unbuilt features as shipped. |
| DG-04 | Demo passwords may appear in README; production secrets may not. |

---

## 7. Deployment checklist (P-IT)

Before a shared environment:

- [ ] `SECRET_KEY` is a long random string, not the example.
- [ ] `DEMO_SEED=false`.
- [ ] `DATABASE_URL` points at PostgreSQL.
- [ ] Redis is bound to the private network; port 6379 is not public.
- [ ] `CORS_ORIGINS` lists only real web/mobile origins.
- [ ] `STORAGE_DIR` is durable and backed up as required by the operator.
- [ ] TLS terminates in front of the API (Compose file itself is HTTP for local shape).
- [ ] Worker replicas ≥ 1 when `WORKER_QUEUE=true`.
- [ ] LibreOffice/Tesseract expectations match the image (API Dockerfile includes both).

---

## 8. Explicit non-goals (repeat for emphasis)

Organizations, roles, SSO, admin tenant console, trained layout models as the default classifier, in-app annotation, records-management retention, billing, collaborative PDF editing, environment-level Groq keys as the supported product path.

---

## 9. Amending a guardrail

1. Open a product discussion with the ID (e.g. raise TG-01 from 50 to 100 MB).
2. Update this file, VARIABLES/PRD if a number is a published variable, and tests.
3. Changelog under Changed.
4. Do not “just bump the constant” in code.
