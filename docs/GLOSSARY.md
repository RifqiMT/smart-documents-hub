# Glossary

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Aligned with source:** 31 August 2026

Terms below are used across the documentation set. Variable-level definitions live in [VARIABLES.md](./VARIABLES.md).

| Term | Meaning |
| --- | --- |
| **Brief** | Language-model file overview stored on `document_insights` (API field `summary`). UI copy says “brief.” |
| **Category / document type** | One of twelve `DocumentCategory` values assigned by heuristics. |
| **Completeness** | Token coverage of structured JSON versus recognized text (0–1). Not field-recall accuracy. |
| **Convert** | Job that writes a file in a chosen target format. |
| **Desk / workspace** | An authenticated operator’s isolated library and jobs. |
| **Extraction JSON** | `smartdocs.extraction.v2` payload. |
| **Friendly name** | Human label (`Invoice number`) as opposed to the machine key (`invoice_number`). |
| **Grounded** | Model output may use only the supplied file. |
| **Job** | Persisted convert, merge, or OCR unit of work. |
| **Kind** | Role of a `Document` (`original`, `pdf`, `merged_pdf`, `converted`, …). |
| **Soft delete** | Hide a library file: set `deleted_at`, remove blob and preview cache; keep OCR and language-model rows for statistics. There is no restore API. |
| **Scope** | Statistics slice: `existing`, `deleted`, or `all`. |
| **Merge** | Job that concatenates sources into one PDF in operator order. |
| **MRZ** | Machine-readable zone on a passport. |
| **Native PDF text** | Embedded text extracted without raster OCR. |
| **OCR confidence** | Engine’s character-read confidence (0–1). |
| **Operator** | Authenticated human using the workspace (persona-level “user”). |
| **Profile** | Display name on `users.name`, editable from Settings without changing the login email. |
| **Password change** | `POST /auth/password`: prove the current secret, set a new one (≥ 8 characters, must differ). |
| **Credit footer** | Attribution line on web and mobile: maintainer name plus LinkedIn and website links. |
| **Packet** | Ordered set of files merged to PDF. |
| **Paper / ink / stamp / forest** | Design tokens. See Design guidelines. |
| **Provider** | OCR backend name (`pdf-text`, `tesseract`, `rapidocr`). |
| **Q&A** | Per-document Groq chat. |
| **Mastery** | Latest-attempt accuracy ≥ 0.8 on a practice topic (`MASTERY_THRESHOLD`). |
| **Fold** | Normalized string used to grade practice answers (lowercase, no punctuation, no a/an/the). |
| **Practice / quiz** | Generated questions from one file so the operator can master its topics. Stored on `document_quizzes`. |
| **Queue** | Redis list `smartdocs:jobs`. |
| **Recognized text** | Cleaned OCR/native text (`raw_text` / `recognized_text`). |
| **Target** | Convert export format id (`pdf`, `docx`, …). |
| **Type confidence** | Heuristic dominance of the winning category (0–1). |
| **Unlabeled** | Leftover text not mapped to fields or sections. |
| **Worker** | `python -m app.worker` process. |
