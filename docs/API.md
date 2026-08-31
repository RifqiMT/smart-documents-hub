# API Reference

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Base URL (local):** `http://localhost:8000`  
**Interactive contract:** `http://localhost:8000/docs` (OpenAPI generated from FastAPI + Pydantic)  
**Aligned with source:** 31 August 2026

This page describes the HTTP API as shipped. Field meanings are in [VARIABLES.md](./VARIABLES.md). Auth and isolation rules are in [Guardrails](./GUARDRAILS.md).

---

## 1. Conventions

| Topic | Rule |
| --- | --- |
| Protocol | HTTP/JSON unless noted (multipart upload, file download, JSON attachment) |
| Auth | `Authorization: Bearer <access_token>` on all routes except `/health`, `/auth/register`, `/auth/login`, `/docs` |
| Errors | `{ "detail": "<string or validation object>" }` |
| IDs | UUID v4 strings |
| Timestamps | ISO-8601 with timezone |
| Isolation | Rows filtered by `user_id` of the token subject |
| CORS | `CORS_ORIGINS` plus regex `http://(localhost\|127.0.0.1\|192.168.\\d+.\\d+):\\d+` |

Success bodies use the Pydantic models in `apps/api/app/schemas.py`.

---

## 2. Authentication

### `POST /auth/register`

Create an operator and return a token.

**Body (`UserCreate`):** `email`, `password` (min 8), `name` (1–120).

**Responses:** `200 TokenResponse`; `409` email already registered; `422` validation.

### `POST /auth/login`

**Body (`UserLogin`):** `email`, `password`.

**Responses:** `200 TokenResponse`; `401` invalid credentials.

### `GET /auth/me`

**Responses:** `200 UserOut` (`id`, `email`, `name`, `created_at`, `groq_configured`); `401`.

### `PATCH /auth/me`

Update the display name shown in the workspace chrome.

**Body (`UserProfileUpdate`):** `name` (1–120 characters). The API strips whitespace; a blank result returns `422`.

**Responses:** `200 UserOut`; `401`; `422`.

### `POST /auth/password`

Replace the sign-in password. Does not return a body.

**Body (`PasswordChange`):** `current_password` (min 1), `new_password` (min 8).

**Responses:** `204`; `400` if the new password equals the current one; `401` if the token is missing or the current password is wrong; `422` validation.

`TokenResponse`: `{ "access_token": "<jwt>", "token_type": "bearer" }`.

---

## 3. Health

### `GET /health`

No auth. `{ "status": "ok", "app": "<APP_NAME>" }`.

---

## 4. Documents

### `POST /documents/upload`

`multipart/form-data` field `files` (repeatable).

**Responses:** `200 DocumentOut[]`; `400` unsupported type; `401`; `413` over `MAX_UPLOAD_MB`.

Each item includes `has_ocr` (false for new originals) and `ocr_category` (null until OCR has classified the file).

### `GET /documents`

Newest first. `DocumentOut[]`.

### `GET /documents/{document_id}`

`200 DocumentOut`; `404` if missing or not owned.

### `GET /documents/{document_id}/view`

Same bytes as download, with `Content-Disposition: inline` and a reliable MIME type, so the console can preview the original in-browser. `404` if the row or blob is missing.

### `GET /documents/{document_id}/preview`

Browser-safe JPEG still of any stored **image** (JPEG, PNG, GIF, WebP, BMP, TIFF, HEIC). Used by the library viewer so formats the browser cannot draw still open in-app. `404` when the file is not an image.

### `GET /documents/{document_id}/preview-pdf`

PDF suitable for in-browser viewing. Returns the original when the file is already a PDF; for Office types (DOC/DOCX, XLS/XLSX, PPT/PPTX, ODT/ODS/ODP, RTF, TXT, CSV) converts to PDF (LibreOffice when available, otherwise built-in converters for modern formats) and caches the result. `404` when conversion is unavailable.

### `GET /documents/{document_id}/text`

Native text extracted from the stored file (TXT, CSV, HTML, RTF, PDF, DOCX, XLS/XLSX, PPTX, ODT/ODS/ODP). Does **not** run OCR. `{ document_id, text, available }`.

### `GET /documents/{document_id}/download`

File stream with `filename=original_filename`. `404` if row or blob missing.

### `DELETE /documents/{document_id}`

`204`. **Soft delete:** sets `Document.deleted_at`, deletes the stored blob and cached `{user_id}/previews/{id}.pdf`. The library list and GET then return 404. OCR, brief, chat, and practice rows are **kept** so Statistics can still report the file under `scope=deleted` or `scope=all`. Job pointers are not rewritten.

### `POST /documents/bulk-delete`

**Body:** `{ "document_ids": ["…"] }` (min length 1). Soft-deletes every owned id in one request. Already-deleted or unknown ids yield `404`.

**Response:** `{ "deleted": N }` — number of documents newly marked deleted.

---

## 5. Jobs

### `GET /jobs`

Latest 100 jobs for the operator. `JobOut[]` including `duration_ms`.

### `GET /jobs/{job_id}`

`200 JobOut`; `404` if missing or not owned.

### `POST /jobs/convert`

**Body (`ConvertRequest`):**

| Field | Rule |
| --- | --- |
| `document_ids` | Min length 1, owned IDs |
| `filename` | Optional output name |
| `target` | Optional, default `pdf`. See convert targets below |

**Response:** `JobOut` (may already be `completed` if processed in-request). On success the output document is classified and stored with an `OcrResult` (same pipeline as OCR) so it appears in the library with a document type and works in Q&A and Practice.

### `POST /jobs/merge`

**Body (`MergeRequest`):** `document_ids` min length 2 (order preserved), optional `filename`.

On success the merged PDF is classified and stored with an `OcrResult` like OCR.

### `POST /jobs/ocr`

**Body (`OcrRequest`):** `document_id`, `convert_if_needed` default `true` (accepted and stored on job `meta`; OCR always converts non-PDF/non-image sources regardless of the flag).

`JobOut` fields: `id`, `type`, `status`, `input_document_ids`, `output_document_id`, `ocr_result_id`, `error_message`, `meta`, `duration_ms`, `created_at`, `started_at`, `completed_at`.

**Convert targets:** `pdf`, `docx`, `txt`, `rtf`, `html`, `xlsx`, `pptx`, `png`, `jpeg`. Aliases: `jpg`/`jpeg`, `tif`/`tiff`→`png`, `word`/`doc`→`docx`, `excel`/`xls`→`xlsx`, `powerpoint`/`ppt`→`pptx`, `text`→`txt`, `htm`→`html`.

**Typical `meta`:**

- Convert: `target`, `page_count`, `output_filename`, optional `filename`, plus `provider`, `category`, `confidence`, `word_count` when classification succeeds
- Merge: `page_count`, `source_count`, plus `provider`, `category`, `confidence`, `word_count` when classification succeeds
- OCR: `provider`, `category`, `confidence`, `word_count`, `page_count`

---

## 6. OCR

### `GET /ocr`

All OCR results for the operator, newest first. Each `OcrResultOut` includes a freshly built `extracted` payload.

### `GET /ocr/{document_id}`

`200 OcrResultOut`; `404` document not owned or no OCR row.

### `GET /ocr/{document_id}/json`

Attachment `{stem}.extracted.json`, UTF-8, `smartdocs.extraction.v2`. See [Extraction schema](./EXTRACTION_SCHEMA.md).

`OcrResultOut` includes `raw_text`, `language`, `confidence`, counts, `category`, `category_confidence`, `category_scores`, `fields`, `entities`, `extracted`, `completeness`, `created_at`.

---

## 7. Statistics

### `GET /stats/overview`

Query: `scope` = `existing` (default) | `deleted` | `all`.

`StatsOverview` for the current operator in that scope. Formulas: [VARIABLES.md](./VARIABLES.md) §8 and [METRICS.md](./METRICS.md).

Includes `scope`, `scope_counts` (`existing`, `deleted`, `all`), volume and quality totals, histograms, timeline, `jobs`, `library`, `ocr_volume`, `engagement`, and `top_entity_types`. The `deleted` count includes soft-deleted rows plus orphan document ids still referenced by jobs (from the pre-soft-delete era).

---

## 8. Language model

### `GET /settings/groq`

`GroqSettingsOut`: `configured`, `hint`, `model`, `models`, `choices[]` (`id`, `label`, `note`).

Shipped model ids: `openai/gpt-oss-120b` (default, “Careful reading of long files”), `openai/gpt-oss-20b` (“Faster replies”), `qwen/qwen3.6-27b` (“Preview — dense files”). Stored Llama/Gemma ids are aliased at call time.

### `PUT /settings/groq`

**Body:** optional `api_key`, optional `model`. If no key is stored yet, `api_key` is required. Key is validated against Groq `GET /models`.

### `DELETE /settings/groq`

Clears the encrypted key. Model value remains.

### `GET /documents/{document_id}/summary`

`200 DocumentSummaryOut`; `404` if no brief yet.

### `POST /documents/{document_id}/summary`

Creates or replaces the brief. `400` if no Groq key or no readable text.

### `GET /documents/{document_id}/chat`

Up to 50 messages, oldest first.

### `POST /documents/{document_id}/chat`

**Body:** `{ "question": "..." }` (1–4000 chars).

**Response:** `AskResponse` (`answer`, `model`, `messages`).

`400` without key or readable text.

### `GET /documents/{document_id}/quiz`

`200 DocumentQuizOut`; `404` if no practice set yet.

Questions omit `answer` and `explanation` until `revealed` is true (the operator has submitted at least one attempt).

### `POST /documents/{document_id}/quiz`

Create or replace the practice set. Optional body (`QuizGenerateRequest`): `count` (4–16, default 8), `focus_topics` (string list, typically weak topics).

`400` without key or readable text; `502` if the model JSON cannot be parsed into at least four usable questions.

### `POST /documents/{document_id}/quiz/answers`

**Body:** `{ "question_id": "...", "answer": "..." }` (answer 1–2000 chars).

Grades against the stored key (no Groq call). `404` if no set or unknown question.

### `POST /documents/{document_id}/quiz/reset`

Clears attempts, keeps questions. `404` if no set.

`DocumentQuizOut`: `document_id`, `model`, `topics[]`, `questions[]`, `mastery`, `updated_at`.

`mastery`: `answered`, `total`, `correct_last`, `overall` (`correct_last / answered`), `by_topic[]` (`topic`, `score`, `attempts`, `correct`, `total`, `mastered` at score ≥ 0.8), `weak_topics[]`, `complete`.

---

## 9. `DocumentOut` shape

| Field | Type |
| --- | --- |
| `id` | string |
| `filename` | string |
| `original_filename` | string |
| `mime_type` | string |
| `extension` | string |
| `size_bytes` | int |
| `kind` | `original` \| `pdf` \| `merged_pdf` \| `ocr_source` \| `converted` |
| `page_count` | int \| null |
| `created_at` | datetime |
| `has_ocr` | bool |
| `ocr_category` | string \| null (`invoice`, `passport`, …) |

---

## 10. Client helpers

Web `apps/web/src/lib/api.ts` and mobile `apps/mobile/lib/api.ts` wrap the same paths (`updateProfile`, `changePassword`, documents, jobs, OCR, stats, Groq, brief, chat, quiz). Downloads add the bearer header and save a blob. Web convert/merge/OCR use `enqueue` polling. Mobile has no `register` helper.

---

## 11. Status codes (summary)

| Code | Meaning |
| --- | --- |
| 200 | JSON success |
| 204 | Delete success, or password change success |
| 400 | Business rule (unsupported type, no Groq key, no text, bad target) |
| 401 | Missing/invalid token or bad login |
| 404 | Not found or not owned |
| 409 | Email registered |
| 413 | Upload too large |
| 422 | Pydantic validation |
