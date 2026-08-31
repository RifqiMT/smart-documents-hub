# Feature Catalog

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**IDs:** Used in [TRACEABILITY.md](./TRACEABILITY.md)  
**Aligned with source:** 31 August 2026

---

## FEAT-AUTH — Identity

Register (web and API), login, JWT bearer sessions, `/auth/me`, **display-name update**, **password change**, sign-out on clients, optional demo seed.

**Benefits:** Isolated workspaces; no anonymous upload; operators can correct the chrome name and rotate a password without a maintainer.  
**Logic:** bcrypt hash; JWT `sub` = user id; 7-day default expiry; `PATCH /auth/me` trims name; `POST /auth/password` verifies the current hash and rejects the same password.  
**UI:** `/login`, `/register` (web only), mobile login, Settings Profile / Password, sidebar sign out. Password fields reveal or hide the typed value.

**Tests:** `test_auth.py`.

---

## FEAT-LIB — Document library

Upload allow-listed files, list newest first, **filter and sort** the library on the client, **view originals in the workspace**, download original filename, **soft-delete** one or many files, `has_ocr` flag and `ocr_category` (classified type after OCR).

**Benefits:** Inspect a packet without leaving the desk; re-download only when a copy is needed; hide files from the desk without erasing statistics history.  
**Logic:** `{user_id}/originals|outputs|previews/` keys; 50 MB default cap; `/view` streams inline; `/preview` rasterizes images to JPEG; `/preview-pdf` converts Office files to a cached PDF for in-browser pages; `/text` is native extract for office and text files; `DELETE` and `/bulk-delete` set `deleted_at` and remove blobs.  
**UI:** Library (filters, multi-select delete with confirm), document detail viewer, Convert/Merge/OCR preview, mobile Library tab and **View original**.

---

## FEAT-JOB — Job ledger and queue

Persisted convert/merge/OCR jobs with status, errors, duration, metadata. Redis worker optional.

**Benefits:** Visible processing; scale CPU off the API.  
**Logic:** `enqueue_job` → Redis or `process_job`.  
**UI:** Overview recent jobs; polling spinners on convert/OCR.

---

## FEAT-CVT — Convert and export

Images and office files to PDF; PDF (or converted PDF) to Word, text, RTF, HTML, Excel, PowerPoint, PNG, JPEG; multi-source combine; ZIP for multi-page images. Output documents are read, classified, and stored with extraction JSON like OCR.

**Benefits:** One desk tool instead of Acrobat + Office; converted files are ready for Q&A and Practice.  
**Logic:** LibreOffice preferred; Python fallbacks; `EXPORT_TARGETS`; post-job OCR/classification on outputs.  
**UI:** `/app/convert`, mobile Convert, target chips.

---

## FEAT-MRG — Ordered merge

Two or more sources, operator order, consecutive image batching, `merged_pdf` output. The merged PDF is read, classified, and stored with extraction JSON like OCR.

**Benefits:** Packets in the intended sequence; ready for Q&A and Practice without a separate OCR step.  
**UI:** `/app/merge` with move up/down; mobile Merge.

---

## FEAT-OCR — Text capture

Native PDF text when usable; else raster + Tesseract/RapidOCR. Language detection. Provider recorded on job meta.

**Benefits:** Read scans and photos.  
**UI:** `/app/ocr`, mobile OCR.

---

## FEAT-CLS — Classification

Twelve `DocumentCategory` values scored from **per-type evidence** plus a **versioned gold-example signature** (`exemplars.py`). Weak keyword hits that do not resemble those examples are dropped so a mention of “passport” or “invoice” is not treated as that document.

**Benefits:** Right field template for AP and KYC; fewer invented types.  
**Tests:** `test_classify.py`. **Primary source:** `classify.py`, `documents.py`, `exemplars.py`, `invoice.py`.

---

## FEAT-EXT — Extraction JSON v2

Labeled fields, entities, key-values, line items, sections, lists, unlabeled leftover, recognized text, file quality percents. Completeness = token coverage.

**Benefits:** Filable JSON; nothing dropped on the floor.  
**UI:** Copy/download JSON; document detail.

---

## FEAT-LLM — Brief and Q&A

Per-user Groq key (encrypted), model picker (GPT-OSS 120B default, GPT-OSS 20B, Qwen 3.6 27B), file brief, grounded chat, 24k context, alias map for retired Llama/Gemma ids, fallback catalog.

**Benefits:** Ask “what is the due date?” without re-reading.  
**UI:** Settings (Profile / Password / Language model), `/app/ask`, `DocumentAi` on document detail, mobile Q&A/Settings.

---

## FEAT-QUIZ — Practice questions

Generate a grounded practice set from one imported file, answer questions, and track topic mastery.

**Benefits:** Master the material in training packs, contracts, and other imported files without leaving the workspace.  
**Logic:** Groq JSON questions (4–16, default 8, temperature 0.35, JSON mode); answers hidden until attempted; lenient short-answer grading (fold + overlap); topic mastered at ≥ 0.8 on the latest try.  
**UI:** `/app/practice`, `DocumentPractice` on document detail, mobile Q&A Practice mode.

---

## FEAT-STA — Statistics

Volume, quality, mix, 14-day activity, job pipeline, library composition, OCR text volume, language-model engagement, top fields and entity types, confidence buckets. Per operator. Scope: existing, deleted, or all.

**Benefits:** Desk quality without CSV export; deleted files remain countable.  
**UI:** Overview cards; `/app/stats` with StatsToolbar scope; mobile Stats.

---

## FEAT-WEB — Next.js console

Landing, auth, workspace IA, documentary theme.

**Stack:** Next 15.5, React 19, Tailwind 3.4, Recharts, lucide-react. Credit footer on landing, auth, and workspace chrome.

---

## FEAT-MOB — Expo client

Tabs for the same jobs; camera and library; SecureStore; configurable API URL; login only (no register screen); convert target chips omit RTF.

**Stack:** Expo 52, RN 0.76, Expo Router. Every `Screen` includes the product credit footer.

---

## FEAT-OPS — Operability

Health, CORS, Compose (Postgres, Redis, API, worker, web), `.env` settings, OpenAPI, Docker with Tesseract and LibreOffice.

---

## FEAT-QA — Automated tests

`test_classify.py`, `test_conversion.py`, `test_ocr_layout.py`, `test_llm.py`, `test_quiz.py`, `test_documents.py`, `test_jobs.py`, `test_stats.py`, `test_auth.py`.

---

## Capability vs persona (summary)

See [PERSONAS.md](./PERSONAS.md) matrix. Convert/merge → P-OPS/P-FLD. OCR/JSON → P-AP/P-KYC. Stats → P-LEAD. Compose/API → P-IT. Q&A → P-KYC primary, others secondary. Practice → training packs and any file an operator needs to retain.
