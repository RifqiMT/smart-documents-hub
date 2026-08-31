# User Stories

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Aligned with source:** 31 August 2026  
**Format:** `As a [persona], I want [capability], so that [outcome].`  
**IDs:** `US-<area>-<nn>` — stable identifiers used in the [traceability matrix](./TRACEABILITY.md).  
**Personas:** [PERSONAS.md](./PERSONAS.md)

Acceptance criteria are testable. Where a story is already implemented, the primary source file is listed.

---

## Story map

```mermaid
flowchart TB
  subgraph Foundation
    US-AUTH-01
    US-AUTH-02
    US-AUTH-03
    US-AUTH-05
    US-AUTH-06
    US-OPS-01
  end
  subgraph Process
    US-CVT-01
    US-CVT-02
    US-MRG-01
    US-OCR-01
    US-OCR-02
  end
  subgraph Understand
    US-OCR-03
    US-LLM-01
    US-LLM-02
    US-LLM-03
    US-LLM-04
  end
  subgraph Run
    US-LIB-01
    US-LIB-02
    US-LIB-03
    US-LIB-04
    US-STA-01
    US-STA-02
    US-MOB-01
  end
  Foundation --> Process
  Process --> Understand
  Process --> Run
  Understand --> Run
```

---

## Authentication and session

### US-AUTH-01 — Register a workspace operator

**Persona:** P-OPS, P-AP, P-KYC, P-FLD, P-IT  

**Story:** As a new operator, I want to register with my email, name, and a password of at least eight characters, so that I get an isolated workspace.

**Acceptance:**

- Given an unused email, when I submit `/register` (web) or `POST /auth/register`, then I receive a JWT and land in the workspace. The mobile app has **no register screen**; field operators sign in after registering on the web or via the API.
- Given an existing email, then I see that the email is already registered (HTTP 409).
- Password shorter than 8 characters is rejected by the API schema.

**Primary source:** `apps/api/app/routers/auth.py`, `apps/web/src/app/register/page.tsx`

---

### US-AUTH-02 — Sign in and stay signed in

**Persona:** All primary personas  

**Story:** As a returning operator, I want to sign in with email and password so that I can continue yesterday’s library.

**Acceptance:**

- Valid credentials return a bearer token.
- Invalid credentials return 401 and the UI shows the error.
- Web persists `sdh_token` in `localStorage`; mobile uses SecureStore.
- Signed-in `/app` loads `/auth/me`; missing/invalid token redirects to login.

**Primary source:** `apps/api/app/routers/auth.py`, `apps/web/src/app/login/page.tsx`, `apps/mobile/app/login.tsx`

---

### US-AUTH-03 — Sign out

**Persona:** All  

**Story:** As an operator, I want to sign out so that the next person at the shared PC cannot use my library.

**Acceptance:**

- Sign out clears the stored token and returns to login.
- Subsequent API calls without a token return 401.

**Primary source:** `apps/web/src/app/app/layout.tsx`, `apps/web/src/lib/api.ts` (`clearToken`)

---

### US-AUTH-04 — Use the demo operator locally

**Persona:** P-IT, evaluators  

**Story:** As a developer or reviewer, I want a seeded demo account when `DEMO_SEED=true`, so that I can exercise the UI without registering.

**Acceptance:**

- Demo email `demo@example.com` / `demo1234` exists after API startup when seeding is on.
- Seeding is idempotent.
- Production checklists require `DEMO_SEED=false`.

**Primary source:** `apps/api/app/seed.py`

---

### US-AUTH-05 — Update the display name

**Persona:** All primary personas  

**Story:** As an operator, I want to change the name shown in the workspace chrome, so that the rail and Settings match how the desk addresses me.

**Acceptance:**

- `PATCH /auth/me` with `{ "name": "…" }` returns `UserOut` with the trimmed name.
- Whitespace-only names return 422.
- Unauthenticated requests return 401.
- Web and mobile Settings → Profile save the name and refresh the chrome (`PROFILE_UPDATED_EVENT` on web).

**Primary source:** `apps/api/app/routers/auth.py` (`update_profile`), `apps/web/src/app/app/settings/page.tsx`, `apps/mobile/app/(tabs)/settings.tsx`, `apps/api/tests/test_auth.py`

---

### US-AUTH-06 — Change the sign-in password

**Persona:** All primary personas  

**Story:** As an operator, I want to replace my password after proving I know the current one, so that a shared or leaked password does not keep the library open.

**Acceptance:**

- `POST /auth/password` with current and new password (≥ 8 characters) returns 204.
- Wrong current password returns 401.
- New password identical to the current one returns 400.
- Login with the old password then fails; login with the new password succeeds.
- Web and mobile Settings → Password; fields can reveal or hide the typed value. The strength meter is a client hint only.

**Primary source:** `apps/api/app/routers/auth.py` (`change_password`), `apps/api/tests/test_auth.py`

---

## Convert

### US-CVT-01 — Convert images and office files to PDF

**Persona:** P-OPS, P-FLD  

**Story:** As an operator, I want to upload JPEG, PNG, HEIF, Word, Excel, or PowerPoint and download a PDF, so that downstream teams receive a single printable file.

**Acceptance:**

- Supported images and office files enqueue a `convert` job with `target=pdf`.
- Completed job has `output_document_id`; I can download the PDF.
- Unsupported types are rejected at upload.
- Files over `MAX_UPLOAD_MB` are rejected (413).

**Primary source:** `apps/web/src/app/app/convert/page.tsx`, `apps/api/app/services/jobs.py` (`_run_convert`)

---

### US-CVT-02 — Export a PDF (or converted PDF) to another format

**Persona:** P-OPS, P-AP  

**Story:** As an operator, I want to choose Word, text, RTF, HTML, Excel, PowerPoint, PNG, or JPEG as the output, so that I can hand the file to a system that does not accept PDF.

**Acceptance:**

- Convert UI lists all nine targets on web. Mobile convert omits the RTF chip; the API still accepts `rtf`.
- Aliases such as `jpg` map to `jpeg`.
- Multi-page PNG/JPEG export is a `.zip`.
- LibreOffice is used when installed; Python export still produces a file when it is not.

**Primary source:** `apps/api/app/services/conversion.py` (`EXPORT_TARGETS`), `apps/web/src/app/app/convert/page.tsx`

---

### US-CVT-03 — Convert several sources into one output

**Persona:** P-OPS  

**Story:** As an operator, I want to select multiple uploaded files and convert them together, so that I do not merge in a second tool when I already know the output format.

**Acceptance:**

- Multiple `document_ids` are converted to PDF, merged if needed, then exported to the chosen target.
- One output document is created.

**Primary source:** `apps/api/app/services/jobs.py` (`_run_convert`)

---

## Merge

### US-MRG-01 — Merge an ordered packet to PDF

**Persona:** P-OPS, P-FLD  

**Story:** As an operator, I want to order Word, PNG, JPG, and PDF sources and merge them into one PDF, so that the packet reads in the sequence I intended.

**Acceptance:**

- At least two documents are required.
- UI order (including move up/down on web) is the API `document_ids` order.
- Consecutive images become PDF pages in that order.
- Output kind is `merged_pdf`.

**Primary source:** `apps/web/src/app/app/merge/page.tsx`, `apps/api/app/services/jobs.py` (`_run_merge`)

---

## OCR and extraction

### US-OCR-01 — Extract text from any accepted file

**Persona:** P-AP, P-KYC, P-OPS, P-FLD  

**Story:** As an operator, I want to run OCR on an uploaded file, so that I can read a scan or photo without typing it.

**Acceptance:**

- Native PDF text is used when usable (`provider=pdf-text`).
- Otherwise pages are rasterized and Tesseract or RapidOCR runs.
- Result stores `raw_text`, `confidence`, `word_count`, `page_count`, `language`.
- Failed OCR marks the job `failed` with `error_message`.

**Primary source:** `apps/api/app/services/ocr.py`, `apps/web/src/app/app/ocr/page.tsx`

---

### US-OCR-02 — Classify the document type

**Persona:** P-AP, P-KYC  

**Story:** As an operator, I want the workspace to propose a document type (invoice, passport, receipt, and the rest of the twelve), so that I start from the right field set.

**Acceptance:**

- `category` is one of the twelve enum values.
- `category_confidence` and `category_scores` are returned.
- Each type uses its own evidence cues, then must resemble the gold examples for that type (weak keyword-only hits are dropped).
- Job descriptions are not classified as business cards (printed_data bump).
- Mentions of a type (for example “attach your passport”) are not classified as that type.
- Type is shown in the OCR UI (result title and score mix), library, Q&A/practice lists, and JSON `type` / `file`.

**Primary source:** `apps/api/app/services/classify.py`, `apps/api/app/services/documents.py`, `apps/api/tests/test_classify.py`

---

### US-OCR-03 — Obtain complete labeled JSON

**Persona:** P-AP, P-KYC, P-IT  

**Story:** As an operator, I want a complete JSON file with labeled information, sections, lists, leftover unlabeled text, and recognized text, so that I can file or map the document without losing content.

**Acceptance:**

- Schema id `smartdocs.extraction.v2`.
- `information` uses friendly labels (`Invoice number`, `Total`, …).
- `unlabeled` and `recognized_text` retain leftover content.
- I can copy JSON in the web OCR page and download `{stem}.extracted.json`.
- Completeness is shown as a percentage.

**Primary source:** `apps/api/app/services/extract.py` (`build_extracted_document`), `apps/api/app/routers/ocr.py`

---

## Language model

### US-LLM-01 — Connect a Groq key

**Persona:** P-KYC, P-OPS, P-IT  

**Story:** As an operator, I want to save my own Groq API key and choose a model, so that briefs and questions run under my account and I can revoke the key.

**Acceptance:**

- Key is validated against Groq before save.
- Encrypted at rest; API returns `hint` only.
- I can change model without re-entering the key.
- I can delete the key.
- I can choose GPT-OSS 120B, GPT-OSS 20B, or Qwen 3.6 27B.
- Convert/OCR still work with no key.

**Primary source:** `apps/web/src/app/app/settings/page.tsx`, `apps/api/app/routers/llm.py`

---

### US-LLM-02 — Write a file brief

**Persona:** P-OPS, P-AP, P-KYC  

**Story:** As an operator, I want to generate a brief of an imported file, so that I can see what it is and the key facts before I read every page.

**Acceptance:**

- Requires a saved key and readable text (OCR or native).
- Prompt asks for Brief paragraphs plus Key facts bullets; omit unsupported facts.
- Stored on `document_insights` and shown on document detail / Q&A.
- Regenerating overwrites the brief and records the model.

**Primary source:** `apps/api/app/routers/llm.py` (`create_summary`), `apps/web/src/app/app/DocumentAi.tsx`

---

### US-LLM-03 — Ask a question about one file

**Persona:** P-KYC, P-AP, P-OPS  

**Story:** As an operator, I want to ask a question about a single imported document, so that I can find a date, party, or amount without re-reading the scan.

**Acceptance:**

- Question length 1–4000 characters.
- System prompt: lead with the answer; use only the document; otherwise “The file does not say.”
- Thread persists; last 20 messages sent as history.
- Suggested starters are available in the UI.
- Temperature 0.2; if the chosen model is rejected, retry GPT-OSS 20B then Qwen 3.6 27B.

**Primary source:** `apps/api/app/routers/llm.py` (`ask_document`), `apps/web/src/lib/aiText.tsx`

---

### US-LLM-04 — Practice questions from an imported file

**Persona:** P-OPS, P-KYC, P-AP, P-FLD  

**Story:** As an operator, I want the workspace to generate questions from an imported file, so that I can master the topics in that material without re-reading every page.

**Acceptance:**

- Requires a saved Groq key and readable text (OCR or native).
- Generates 4–16 questions (default 8) covering distinct topics in the file.
- Mix of multiple-choice (four options) and short answer; only facts the file supports.
- Correct answer and explanation are omitted from GET until the operator has answered.
- Latest-attempt score ≥ 0.8 marks a topic mastered; weak topics can be regenerated.
- Practice again clears attempts without calling Groq; new questions replace the set.
- Shown on `/app/practice`, document detail, and mobile Q&A Practice mode.

**Primary source:** `apps/api/app/routers/llm.py` (`create_quiz`, `answer_quiz`), `apps/web/src/app/app/DocumentPractice.tsx`

---

## Library and overview

### US-LIB-01 — Browse and download my files

**Persona:** P-OPS, P-AP, P-KYC  

**Story:** As an operator, I want a library of originals and outputs, so that I can download a packet again without re-running the job.

**Acceptance:**

- List is mine only, newest first.
- **Details** opens metadata (format, MIME, kind, size, pages, added date, OCR status, document type, ID). Web: explicit Details action in the library table and `/app/documents/[id]`. Mobile: Library tab with tap-through to a detail screen.
- Detail (web) shows metadata, OCR if present, brief/chat, and practice questions.
- Download uses original filename.
- `has_ocr` indicates whether extraction exists.
- `ocr_category` is the classified document type after OCR (null until then); the library and file lists show it.

**Primary source:** `apps/web/src/app/app/documents/page.tsx`, `apps/api/app/routers/documents.py`

---

### US-LIB-03 — View an original without downloading

**Persona:** P-OPS, P-AP, P-KYC  

**Story:** As an operator, I want to open an original or converted file in the workspace, so that I can check it without saving a copy to disk.

**Acceptance:**

- PDFs open in the page or a preview dialog.
- Images (JPEG, PNG, GIF, WebP, BMP, TIFF, HEIC) open as a still; HEIC/TIFF are rasterized to JPEG.
- Word, Excel, PowerPoint, OpenDocument, CSV, RTF, and TXT open as a PDF page preview when conversion is available, with an extracted-text fallback.
- Download remains available beside View.
- `GET /documents/{id}/view` uses `Content-Disposition: inline`; `GET /documents/{id}/preview` returns a JPEG for images; `GET /documents/{id}/preview-pdf` returns a cached PDF for Office files.

**Primary source:** `apps/web/src/components/DocumentViewer.tsx`, `apps/api/app/routers/documents.py` (`view_document`)

---

### US-LIB-04 — Filter the library

**Persona:** P-OPS, P-AP, P-KYC  

**Story:** As an operator, I want to search and filter my library, so that I can find yesterday’s packet without scrolling the full list.

**Acceptance:**

- Filters: free-text query, kind, format, classified type (including unclassified), OCR yes/no, sort.
- Filtering is client-side on `GET /documents` (active library only).
- Web `LibraryFilters`; mobile Library tab uses the same rules in `libraryFilters.ts`.

**Primary source:** `apps/web/src/lib/libraryFilters.ts`, `apps/mobile/lib/libraryFilters.ts`

---

### US-LIB-02 — Remove a document from the desk

**Persona:** P-OPS, P-KYC  

**Story:** As an operator, I want to remove a file from the workspace, so that a file I should not keep on the desk is gone from disk and from the library list.

**Acceptance:**

- DELETE returns 204; GET and the library list then omit the file (404).
- The stored blob and cached preview PDF are removed.
- `deleted_at` is set; OCR, brief, chat, and practice rows remain so Statistics → Deleted still counts the file.
- Web uses a confirm dialog. Library supports selecting multiple files via `POST /documents/bulk-delete`.
- Bulk delete of an already-removed or unknown id returns 404.

**Primary source:** `apps/api/app/services/document_ops.py` (`delete_documents`)

---

### US-OVR-01 — See recent jobs on Overview

**Persona:** P-OPS, P-LEAD  

**Story:** As an operator or lead, I want an overview of document counts, OCR confidence, and recent jobs, so that I know the desk is processing.

**Acceptance:**

- Cards: documents, PDFs produced, OCR jobs, average OCR confidence.
- Table of latest jobs (web shows eight) with type, status, time, duration.
- Quick links to Convert, Merge, OCR, Q&A, Practice, Settings.

**Primary source:** `apps/web/src/app/app/page.tsx`

---

## Statistics

### US-STA-01 — Review operational quality

**Persona:** P-LEAD, P-AP  

**Story:** As an operations lead, I want volume, category mix, confidence buckets, completeness, languages, file types, job pipeline, library composition, OCR volume, language-model engagement, top fields, and 14-day activity, so that I can manage the desk without a spreadsheet export.

**Acceptance:**

- `/stats/overview` matches the formulas in [VARIABLES.md](./VARIABLES.md) and [METRICS.md](./METRICS.md).
- Web charts: line (14-day), bars (categories, types, languages), bucket counts, pipeline and library sections.
- Data is scoped to the authenticated operator.

**Primary source:** `apps/api/app/services/stats.py`, `apps/web/src/app/app/stats/page.tsx`

---

### US-STA-02 — Switch statistics between existing and deleted files

**Persona:** P-LEAD  

**Story:** As an operations lead, I want to see metrics for files still on the desk, files that were removed, or both, so that deleting a packet does not erase my quality history.

**Acceptance:**

- Toolbar toggles Existing / Deleted / All with counts from `scope_counts`.
- `scope=existing` (default) matches the library list.
- `scope=deleted` includes soft-deleted rows (and orphan job ids from older hard deletes).
- Web StatsToolbar; mobile Stats uses the same query param.

**Primary source:** `apps/web/src/components/StatsToolbar.tsx`, `apps/api/app/routers/stats.py`

---

## Mobile

### US-MOB-01 — Capture and process on a phone

**Persona:** P-FLD  

**Story:** As a field associate, I want to capture or pick a document on iOS or Android and run convert, merge, or OCR against the same API, so that I do not wait until I am back at a desk.

**Acceptance:**

- Camera and photo library permission strings are present.
- `EXPO_PUBLIC_API_URL` can be a LAN IP; CORS allows that origin pattern.
- Android emulator can use `http://10.0.2.2:8000`.
- Token stored in SecureStore.
- Tabs cover Home, Convert, Merge, OCR, Q&A (Ask and Practice modes), Library, Stats, Settings.

**Primary source:** `apps/mobile/app.json`, `apps/mobile/app/(tabs)/_layout.tsx`, `apps/mobile/lib/api.ts`

---

## Platform

### US-OPS-01 — Deploy a production-shaped stack

**Persona:** P-IT  

**Story:** As an integrator, I want Docker Compose to start Postgres, Redis, API, worker, and web, so that convert and OCR can run on a worker with Tesseract and LibreOffice.

**Acceptance:**

- `docker compose up --build` exposes web `:3000` and API `:8000`.
- Worker command is `python -m app.worker`.
- Health check: `GET /health` → `{ status: ok }`.
- OpenAPI available at `/docs`.

**Primary source:** `docker-compose.yml`, `apps/api/Dockerfile`

---

### US-OPS-02 — Understand limits before building further

**Persona:** P-IT, product team  

**Story:** As a developer, I want documented technical and business guardrails, so that I do not build features that violate isolation, size caps, or grounded-Q&A rules.

**Acceptance:**

- [GUARDRAILS.md](./GUARDRAILS.md) lists caps, non-goals, and safety rules.
- `.env.example` documents configuration variables.

**Primary source:** `docs/GUARDRAILS.md`, `.env.example`

---

## Story coverage checklist

| Story | Feature | PRD refs |
| --- | --- | --- |
| US-AUTH-01 | Register | FR-AUTH-01 |
| US-AUTH-02 | Login / session | FR-AUTH-02, FR-AUTH-03, FR-AUTH-06 |
| US-AUTH-03 | Logout | FR-AUTH-06 |
| US-AUTH-04 | Demo seed | FR-AUTH-07 |
| US-AUTH-05 | Update display name | FR-AUTH-08 |
| US-AUTH-06 | Change password | FR-AUTH-09 |
| US-CVT-01 | Convert to PDF | FR-CVT-01, FR-CVT-02 |
| US-CVT-02 | Export targets | FR-CVT-03, FR-CVT-04 |
| US-CVT-03 | Multi-source convert | FR-CVT-05 |
| US-MRG-01 | Merge | FR-CVT-06, FR-JOB-03 |
| US-OCR-01 | OCR text | FR-OCR-01, FR-OCR-02 |
| US-OCR-02 | Classify | FR-OCR-03 |
| US-OCR-03 | Extraction JSON | FR-OCR-05, FR-OCR-06 |
| US-LLM-01 | Groq settings | FR-LLM-01–04, FR-LLM-10 |
| US-LLM-02 | Brief | FR-LLM-05 |
| US-LLM-03 | Q&A | FR-LLM-06–09 |
| US-LLM-04 | Practice questions | FR-LLM-11–14 |
| US-LIB-01 | Library | FR-DOC-04, FR-DOC-05, FR-DOC-07 |
| US-LIB-02 | Soft delete | FR-DOC-06, FR-DOC-09 |
| US-LIB-03 | View original | FR-DOC-08, FR-DOC-10 |
| US-LIB-04 | Library filters | FR-DOC-11 |
| US-OVR-01 | Overview | FR-STA-01, FR-WEB-02 |
| US-STA-01 | Statistics | FR-STA-01–07, FR-STA-09–13 |
| US-STA-02 | Statistics scope | FR-STA-08 |
| US-MOB-01 | Mobile | FR-MOB-01–04 |
| US-OPS-01 | Compose | FR-OPS-01–03 |
| US-OPS-02 | Guardrails | NFR-10, NG-* |
