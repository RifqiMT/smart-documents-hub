# Metrics and OKRs

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Audience:** Product, operations, and engineering  
**Aligned with source:** 31 August 2026  
**Related:** [Variables catalog](./VARIABLES.md) (formulas and field locations), [PRD](./PRD.md)

This document separates **product metrics** (what the workspace already computes or can compute from existing tables) from **OKR metrics** (how the product team should set objectives). Formulas reuse canonical variable names.

---

## 1. Measurement principles

1. **Workspace-scoped.** In-app statistics never mix operators. Team OKRs that need a fleet view must be computed outside the product (logs, warehouse) until an admin tenant exists.
2. **Named formulas.** If a dashboard number is not in [VARIABLES.md](./VARIABLES.md), do not present it as a product metric.
3. **Ratios are 0–1 in storage**, percentages in UI (`pct`, `as_percent`).
4. **Jobs are the unit of processing work.** Uploads are not jobs; they increment `timeline.uploads` only.
5. **Classification is assistive.** Do not publish “classification accuracy” as a customer-facing SLA without a labeled evaluation set.
6. **Language-model quality is groundedness-first.** Prefer “answer refused when unsupported” over fluency scores.

---

## 2. Product metrics (shipped in `/stats/overview`)

These metrics are implemented in `apps/api/app/services/stats.py` and shown on Overview and Statistics.

### 2.1 Volume

| Metric ID | Friendly name | Variable | Formula | Why it matters | Owner view | Example |
| --- | --- | --- | --- | --- | --- | --- |
| PM-VOL-01 | Document volume | `total_documents` | Count of `Document` rows in the active **scope** (plus orphans in deleted/all) | Size of the library slice | P-LEAD, P-OPS | `42` |
| PM-VOL-02 | PDF inventory | `total_pdfs` | Count of documents with `.pdf` extension or PDF MIME | How much of the library is already PDF | P-OPS | `28` |
| PM-VOL-03 | OCR throughput | `total_ocr_jobs` | Count of `Job` where `type = ocr` | Extraction load | P-LEAD, P-AP | `17` |
| PM-VOL-04 | Storage footprint | `total_storage_bytes` | Sum of `size_bytes` | Capacity planning | P-IT, P-LEAD | `12.0 MB` |
| PM-VOL-05 | Daily uploads | `timeline[].uploads` | Documents created per UTC day, last 14 days | Inbound demand | P-LEAD | `6` on 2026-08-16 |
| PM-VOL-06 | Daily conversions | `timeline[].conversions` | Convert jobs created per day | Convert load | P-OPS | `4` |
| PM-VOL-07 | Daily merges | `timeline[].merges` | Merge jobs created per day | Packet assembly load | P-OPS | `1` |
| PM-VOL-08 | Daily OCR | `timeline[].ocr_jobs` | OCR jobs created per day | Extraction load | P-AP | `3` |

**Interpretation notes**

- Default scope is **existing** (active library). Helen can switch to **deleted** or **all** without leaving Statistics.
- `total_pdfs` includes uploaded PDFs, not only convert outputs.
- Timeline uses **job/document `created_at`**, not `completed_at`. A job that fails still counts on the day it was enqueued.
- The window is **14 UTC days**, zero-filled.
- Soft-deleted rows keep `size_bytes` for storage totals even after the blob is removed.

### 2.2 Quality

| Metric ID | Friendly name | Variable | Formula | Why it matters | Guardrail | Example |
| --- | --- | --- | --- | --- | --- | --- |
| PM-QLT-01 | Average OCR confidence | `avg_ocr_confidence` | Mean of `OcrResult.confidence` | Engine read quality | Not a legal accuracy claim | `0.88` |
| PM-QLT-02 | Average completeness | `avg_completeness` | Mean of `OcrResult.completeness` | How much text landed in JSON structure | High score can include `unlabeled` | `0.81` |
| PM-QLT-03 | High-confidence share | `confidence_buckets.high / total OCR rows` | Count `confidence >= 0.8` divided by OCR row count | Desk quality mix | Denominator is OCR rows, not jobs | `12/17 ≈ 71%` |
| PM-QLT-04 | Medium-confidence share | `medium / n` | `0.5 <= confidence < 0.8` | Review workload |  | `24%` |
| PM-QLT-05 | Low-confidence share | `low / n` | `confidence < 0.5` | Rescan candidates |  | `6%` |
| PM-QLT-06 | Category mix | `categories[].count` | OCR rows per `category` | Whether the desk is seeing the expected document types | Heuristic labels | `invoice: 9` |
| PM-QLT-07 | Category OCR confidence | `categories[].avg_confidence` | Mean confidence within category | Which types scan poorly |  | Passport `0.62` |
| PM-QLT-08 | Category completeness | `categories[].avg_completeness` | Mean completeness within category | Which types drop text |  | Invoice `0.90` |
| PM-QLT-09 | Field coverage leaders | `top_fields` | Top 12 `fields` keys by occurrence | Whether invoices actually yield `total` | Machine keys, not friendly labels | `total: 8` |

**Derived metric (not stored, recommended for ops review):**

\[
\text{High-confidence rate} = \frac{\text{confidence\_buckets.high}}{\sum \text{buckets}}
\]

When there are zero OCR rows, do not divide; the product shows empty charts and averages of `0`.

### 2.3 Performance

| Metric ID | Friendly name | Variable | Formula | Why it matters | Example |
| --- | --- | --- | --- | --- | --- |
| PM-PRF-01 | Average processing time | `avg_processing_ms` | Mean of non-null `duration_ms` | Worker health | `3120 ms` |
| PM-PRF-02 | Job duration | `duration_ms` | `(completed_at - started_at)` in ms | Outlier detection on Overview | `2840` |

Failed jobs still have duration if both timestamps are set. A rising average with stable volume often means OCR on large PDFs or LibreOffice contention.

### 2.4 Mix

| Metric ID | Friendly name | Variable | Formula | Why it matters | Example |
| --- | --- | --- | --- | --- | --- |
| PM-MIX-01 | Language mix | `languages` | Count by `language` code | OCR language pack planning | `en: 14` |
| PM-MIX-02 | File-type mix | `file_types` | Count by `extension` | Capture vs office vs PDF | `.jpg: 12` |

### 2.5 Pipeline, library, and engagement (shipped nested objects)

These used to be recommended off-dashboard formulas. They now ship on `GET /stats/overview`.

| Metric ID | Friendly name | Variable | Formula | Why it matters | Example |
| --- | --- | --- | --- | --- | --- |
| PM-PIP-01 | Job success rate | `jobs.success_rate` | `completed / (completed + failed)` among finished jobs | Reliability of the desk | `0.9333` |
| PM-PIP-02 | Jobs by type | `jobs.convert`, `.merge`, `.ocr` | Counts | Mix of work | convert `12` |
| PM-PIP-03 | Convert timing | `jobs.avg_convert_ms` | Mean duration of completed convert jobs | Worker health by job type | `1840` |
| PM-PIP-04 | Merge timing | `jobs.avg_merge_ms` | Mean duration of completed merge jobs | Packet cost | `2210` |
| PM-PIP-05 | OCR timing | `jobs.avg_ocr_ms` | Mean duration of completed OCR jobs | Extraction cost | `4100` |
| PM-LIB-01 | OCR attach rate | `library.ocr_coverage` | `with_ocr / documents in scope` | Whether the library is being read | `0.40` |
| PM-LIB-02 | Kind mix | `library.kinds` | Count by `DocumentKind` | Originals vs packets vs exports | `merged_pdf: 5` |
| PM-LIB-03 | Page inventory | `library.total_pages` | OCR pages plus known PDF pages | Volume of paper-equivalent | `86` |
| PM-OCR-01 | Words extracted | `ocr_volume.total_words` | Sum of `word_count` | Text captured | `12480` |
| PM-OCR-02 | Average type confidence | `ocr_volume.avg_category_confidence` | Mean `category_confidence` | How decisive classification is | `0.71` |
| PM-ENG-01 | Brief attach | `engagement.documents_with_brief` | Count of briefs in scope | LLM adoption | `8` |
| PM-ENG-02 | Q&A attach | `engagement.documents_with_chat` | Distinct documents with chat | Whether files are questioned | `6` |
| PM-ENG-03 | Practice attach | `engagement.documents_with_quiz` | Count of practice sets in scope | Whether files get a quiz | `4` |
| PM-ENG-04 | Q&A volume | `engagement.chat_messages` | Count of chat rows | Depth of questioning | `22` |
| PM-ENT-01 | Entity mix | `top_entity_types` | Top 10 entity types | Whether amounts/emails are landing | `amount: 14` |

### 2.6 Product metrics that exist in data but are not on the dashboard

The team may still compute these from the same tables without new instrumentation.

| Metric ID | Friendly name | Formula | Use |
| --- | --- | --- | --- |
| PM-EXT-04 | Groq adoption | `count(users with groq_configured) / count(users)` (fleet) | LLM attach |
| PM-EXT-07 | Convert-to-download | Completed convert jobs with `output_document_id` not null | Happy path |
| PM-EXT-08 | Merge packet size | Mean `meta.source_count` on merge jobs | Packet complexity |
| PM-EXT-10 | Practice completion | Share of quiz rows with `mastery.complete` | Whether operators finish a set |
| PM-EXT-11 | Topic mastery rate | Mean of `mastered` across `by_topic` on complete sets | Learning outcome |
| PM-EXT-12 | Practice overall accuracy | Mean `mastery.overall` on sets with `answered > 0` | Latest-attempt quality |

PM-EXT-01 (job success), PM-EXT-03 (OCR attach), PM-EXT-05/06 (brief/Q&A), and PM-EXT-09 (practice attach) are now **in-app** as PM-PIP-01, PM-LIB-01, and PM-ENG-*. Keep the EXT ids for historical OKR references.

---

## 3. Instrumentation map

| Metric family | Source tables | API | Web | Mobile |
| --- | --- | --- | --- | --- |
| Volume, quality, mix, pipeline, library, engagement, 14-day | `documents`, `jobs`, `ocr_results`, `document_insights`, `document_chat_messages`, `document_quizzes` | `GET /stats/overview?scope=` | `/app`, `/app/stats` | Home, Stats |
| Job ledger | `jobs` | `GET /jobs` | Overview table | Home |
| Per-file LLM | `document_insights`, `document_chat_messages`, `document_quizzes` | Brief/chat/quiz routes | Settings / Q&A / Practice | Settings / Q&A Practice |
| Account | `users` | `PATCH /auth/me`, `POST /auth/password` | Settings Profile / Password | Settings Profile / Password |

There is **no third-party analytics SDK** in this version.

---

## 4. Product-team OKRs

OKRs below are recommended for the cycle that follows the 1.0.0 baseline. Baselines should be taken from a representative workspace (or a staging corpus), not invented in this document.

### Objective 1 — Make conversion and merge the default desk toolchain

**Why:** P-OPS and P-FLD succeed when packets leave the workspace without desktop Acrobat.

| Key result | Metric | Target (illustrative) | Source |
| --- | --- | --- | --- |
| KR1.1 | Job success rate for `convert` (PM-PIP-01 / historical PM-EXT-01) | ≥ 98% of convert jobs `completed` on the evaluation corpus | `jobs` |
| KR1.2 | Job success rate for `merge` | ≥ 98% on packets of 2–10 supported files | `jobs` |
| KR1.3 | Share of convert jobs using a non-PDF target | Track; no vanity target until usage is known | `job.meta.target` |
| KR1.4 | Time-to-first-completed-job for a new operator | ≤ 5 minutes from register to a `completed` job in usability tests | Moderated test |

### Objective 2 — Extraction JSON that an AP or KYC reviewer will actually file

**Why:** P-AP and P-KYC will not trust a blob. Completeness and labeled fields must be inspectable.

| Key result | Metric | Target (illustrative) | Source |
| --- | --- | --- | --- |
| KR2.1 | Invoice fixture set: share with non-empty `information.Total` and `Invoice number` | ≥ 90% on the maintained invoice fixtures | Classify/extract tests + labeled set |
| KR2.2 | Passport fixture set: share with `passport_number` or MRZ | ≥ 85% on readable MRZ scans | Fixtures |
| KR2.3 | Mean `avg_completeness` on the evaluation workspace | ≥ 0.80 | PM-QLT-02 |
| KR2.4 | High-confidence rate | ≥ 0.70 | PM-QLT-03 |
| KR2.5 | Classification agreement vs human labels on a 100-document gold set | ≥ 0.80 overall; publish confusion matrix internally | Offline eval (not in-app) |

**Anti-target:** Do not set KR2.5 as a customer SLA. Classification is heuristic.

### Objective 3 — Grounded file Q&A that does not invent facts

**Why:** P-KYC’s constraint is the product’s constraint.

| Key result | Metric | Target (illustrative) | Source |
| --- | --- | --- | --- |
| KR3.1 | Unsupported-question eval: share of answers that refuse (`The file does not say` or equivalent) | ≥ 95% on a 40-item “not in file” set | Offline eval |
| KR3.2 | Supported-question eval: factual match | ≥ 90% exact or equivalent on a 40-item set | Offline eval |
| KR3.3 | Settings save success for valid Groq keys | 100% of keys that Groq accepts | `PUT /settings/groq` |
| KR3.4 | Zero incidents of returning the raw Groq key in API responses | 0 | Security review |
| KR3.5 | Practice questions with invented facts on a 20-file gold set | ≤ 5% of generated questions | Offline eval |

### Objective 6 — Practice that operators finish

**Why:** A generated set that nobody completes is unused token spend.

| Key result | Metric | Target (illustrative) | Source |
| --- | --- | --- | --- |
| KR6.1 | Practice attach rate on training-material documents (PM-ENG-03 / PM-EXT-09) | Track; set a baseline this cycle | `document_quizzes` |
| KR6.2 | Share of started sets that reach `mastery.complete` (PM-EXT-10) | ≥ 60% in usability tests | Quiz rows |
| KR6.3 | Unrevealed GET never includes `answer` or `explanation` | 100% of API tests | `test_quiz.py`, `test_llm.py` |

### Objective 4 — Operable by P-IT without folklore

**Why:** If Compose, env, and limits are unclear, the product does not ship.

| Key result | Metric | Target | Source |
| --- | --- | --- | --- |
| KR4.1 | Fresh clone to web login via README | ≤ 20 minutes on a developer machine | Time-to-hello |
| KR4.2 | `GET /health` success on Compose | 100% after healthy depends_on | Compose |
| KR4.3 | Production checklist: `SECRET_KEY` not default, `DEMO_SEED=false`, Redis not public | 100% of shared deploys | [Guardrails](./GUARDRAILS.md) |
| KR4.4 | Documentation set complete vs [Documentation standard](./DOCUMENTATION_STANDARD.md) | All required files present | This folder |
| KR4.5 | Profile update and password change covered by API tests | 100% of `test_auth.py` cases pass | `test_auth.py` |

### Objective 5 — Mobile capture is a first-class path

**Why:** P-FLD’s job fails if the camera and LAN API are afterthoughts.

| Key result | Metric | Target | Source |
| --- | --- | --- | --- |
| KR5.1 | Physical-device convert using `EXPO_PUBLIC_API_URL` on LAN | Documented and tested each release | US-MOB-01 |
| KR5.2 | Camera and library permission strings remain accurate | 100% of store/dev builds | `app.json` |
| KR5.3 | Mobile job success rate within 2 points of web on the same API | Parity test | Jobs |

---

## 5. OKR scoring

Use a 0.0–1.0 score per KR (Google-style). A KR at 0.7 is healthy stretch. Do not average product metrics that have different denominators (jobs vs documents vs OCR rows) into a single “health score” on the Statistics page — that would invent a variable that does not exist in the catalog.

---

## 6. Cadence

| Cadence | What to review | Who |
| --- | --- | --- |
| Daily (desk) | Overview recent jobs, failures | P-OPS |
| Weekly | Stats 14-day lines, confidence buckets, category mix | P-LEAD |
| Sprint | Job success rates, fixture tests, documentation drift | Product + engineering |
| Quarterly | Gold-set classification, Q&A groundedness eval, OKR score | Product team |

---

## 7. What we will not put on the customer dashboard

| Number | Reason |
| --- | --- |
| “AI accuracy %” without a gold set | Unnamed formula |
| Fleet-wide totals inside an operator session | Breaks isolation |
| Groq token spend | Not instrumented; belongs to the operator’s Groq account |
| Classification confidence as a legal determination | Heuristic scores |

When a new metric is added to `/stats/overview`, add a row to [VARIABLES.md](./VARIABLES.md) and to §2 of this file in the same change.
