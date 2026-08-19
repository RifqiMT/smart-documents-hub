# Feature Catalog

**Product:** Smart Documents Hub  
**Version:** 1.0.0  
**IDs:** Used in [TRACEABILITY.md](./TRACEABILITY.md)

---

## FEAT-AUTH — Identity

Register, login, JWT bearer sessions, `/auth/me`, sign-out on clients, optional demo seed.

**Benefits:** Isolated workspaces; no anonymous upload.  
**Logic:** bcrypt hash; JWT `sub` = user id; 7-day default expiry.  
**UI:** `/login`, `/register`, mobile login, sidebar sign out.

---

## FEAT-LIB — Document library

Upload allow-listed files, list newest first, download original filename, delete with cascade, `has_ocr` flag.

**Benefits:** Re-download packets without re-running jobs.  
**Logic:** `{user_id}/originals|outputs/` keys; 50 MB default cap.  
**UI:** Library, Uploader on convert/merge/OCR, document detail.

---

## FEAT-JOB — Job ledger and queue

Persisted convert/merge/OCR jobs with status, errors, duration, metadata. Redis worker optional.

**Benefits:** Visible processing; scale CPU off the API.  
**Logic:** `enqueue_job` → Redis or `process_job`.  
**UI:** Overview recent jobs; polling spinners on convert/OCR.

---

## FEAT-CVT — Convert and export

Images and office files to PDF; PDF (or converted PDF) to Word, text, RTF, HTML, Excel, PowerPoint, PNG, JPEG; multi-source combine; ZIP for multi-page images.

**Benefits:** One desk tool instead of Acrobat + Office.  
**Logic:** LibreOffice preferred; Python fallbacks; `EXPORT_TARGETS`.  
**UI:** `/app/convert`, mobile Convert, target chips.

---

## FEAT-MRG — Ordered merge

Two or more sources, operator order, consecutive image batching, `merged_pdf` output.

**Benefits:** Packets in the intended sequence.  
**UI:** `/app/merge` with move up/down; mobile Merge.

---

## FEAT-OCR — Text capture

Native PDF text when usable; else raster + Tesseract/RapidOCR. Language detection. Provider recorded on job meta.

**Benefits:** Read scans and photos.  
**UI:** `/app/ocr`, mobile OCR.

---

## FEAT-CLS — Classification

Twelve `DocumentCategory` values, score mix, type confidence. Rule-based keywords and patterns (including MRZ, invoice numbers, job-post vs business-card).

**Benefits:** Right field template for AP and KYC.  
**Tests:** `test_classify.py`.

---

## FEAT-EXT — Extraction JSON v2

Labeled fields, entities, key-values, line items, sections, lists, unlabeled leftover, recognized text, file quality percents. Completeness = token coverage.

**Benefits:** Filable JSON; nothing dropped on the floor.  
**UI:** Copy/download JSON; document detail.

---

## FEAT-LLM — Brief and Q&A

Per-user Groq key (encrypted), model picker (GPT-OSS 120B default, GPT-OSS 20B, Qwen 3.6 27B), file brief, grounded chat, 24k context, alias map for retired Llama/Gemma ids, fallback catalog.

**Benefits:** Ask “what is the due date?” without re-reading.  
**UI:** Settings, `/app/ask`, `DocumentAi` on document detail, mobile Q&A/Settings.

---

## FEAT-QUIZ — Practice questions

Generate a grounded practice set from one imported file, answer questions, and track topic mastery.

**Benefits:** Master the material in training packs, contracts, and other imported files without leaving the workspace.  
**Logic:** Groq JSON questions (4–16, default 8, temperature 0.35, JSON mode); answers hidden until attempted; lenient short-answer grading (fold + overlap); topic mastered at ≥ 0.8 on the latest try.  
**UI:** `/app/practice`, `DocumentPractice` on document detail, mobile Q&A Practice mode.

---

## FEAT-STA — Statistics

Volume, quality, mix, 14-day activity, top fields, confidence buckets. Per operator.

**Benefits:** Desk quality without CSV export.  
**UI:** Overview cards; `/app/stats` charts; mobile Stats.

---

## FEAT-WEB — Next.js console

Landing, auth, workspace IA, documentary theme.

**Stack:** Next 15, React 19, Tailwind 3.4, Recharts, lucide-react.

---

## FEAT-MOB — Expo client

Tabs for the same jobs; camera and library; SecureStore; configurable API URL.

**Stack:** Expo 52, RN 0.76, Expo Router.

---

## FEAT-OPS — Operability

Health, CORS, Compose (Postgres, Redis, API, worker, web), `.env` settings, OpenAPI, Docker with Tesseract and LibreOffice.

---

## FEAT-QA — Automated tests

`test_classify.py`, `test_conversion.py`, `test_ocr_layout.py`, `test_llm.py`, `test_quiz.py`.

---

## Capability vs persona (summary)

See [PERSONAS.md](./PERSONAS.md) matrix. Convert/merge → P-OPS/P-FLD. OCR/JSON → P-AP/P-KYC. Stats → P-LEAD. Compose/API → P-IT. Q&A → P-KYC primary, others secondary. Practice → training packs and any file an operator needs to retain.
