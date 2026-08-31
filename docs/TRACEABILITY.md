# Traceability Matrix

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Type:** Enterprise requirements traceability  
**Aligned with source:** 31 August 2026  
**Related:** [PRD](./PRD.md), [User stories](./USER_STORIES.md), [Personas](./PERSONAS.md), [Features](./FEATURES.md)

This matrix is the binding map from **who** and **why** to **what was built** and **how it is verified**. IDs are stable; do not reuse an ID for a different meaning.

---

## 1. Legend

| Prefix | Meaning | Source |
| --- | --- | --- |
| P-* | Persona | PERSONAS.md |
| G-* / NG-* | Goal / non-goal | PRD §3 |
| FR-* / NFR-* / UX-* / DR-* | Requirement | PRD §6–9 |
| US-* | User story | USER_STORIES.md |
| FEAT-* | Feature | FEATURES.md |
| PM-* / KR* | Metric / key result | METRICS.md |
| TC-* | Test case (automated or manual) | this file |

Coverage status: **Covered** = shipped in source; **Partial** = shipped with documented gaps; **Eval** = verified offline or manually; **Out** = explicitly non-goal.

---

## 2. Persona → goal → story

| Persona | Goals served | Primary stories |
| --- | --- | --- |
| P-OPS Amina | G-1, G-2 | US-AUTH-01, US-AUTH-05, US-AUTH-06, US-CVT-01, US-CVT-02, US-CVT-03, US-MRG-01, US-LIB-01, US-OVR-01, US-LLM-02, US-LLM-04 |
| P-AP Luis | G-3, G-4, G-5 | US-OCR-01, US-OCR-02, US-OCR-03, US-STA-01, US-LLM-03, US-LLM-04 |
| P-KYC Priya | G-5, G-6 | US-OCR-01, US-OCR-02, US-OCR-03, US-LLM-01, US-LLM-02, US-LLM-03, US-LLM-04, US-LIB-02, US-AUTH-06 |
| P-FLD Noah | G-1, G-2 | US-MOB-01, US-CVT-01, US-MRG-01, US-OCR-01, US-AUTH-02 |
| P-LEAD Helen | G-7 | US-STA-01, US-STA-02, US-OVR-01 |
| P-IT Jordan | G-1, G-8 | US-OPS-01, US-OPS-02, US-AUTH-04, US-LLM-01, US-AUTH-06 |

---

## 3. Requirement → story → feature → API → source → test

### 3.1 Identity

| Requirement | Story | Feature | API | Source | Test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| FR-AUTH-01 | US-AUTH-01 | FEAT-AUTH | `POST /auth/register` | `routers/auth.py` | Manual + schema `min_length=8`; TC-AUTH-01 | Covered |
| FR-AUTH-02 | US-AUTH-02 | FEAT-AUTH | `POST /auth/login` | `routers/auth.py` | TC-AUTH-02 | Covered |
| FR-AUTH-03 | US-AUTH-02 | FEAT-AUTH | Bearer on protected routes | `security.py` `get_current_user` | TC-AUTH-03 | Covered |
| FR-AUTH-04 | US-AUTH-02 | FEAT-AUTH | JWT `exp` | `security.py` `create_access_token` | TC-AUTH-04 | Covered |
| FR-AUTH-05 | US-AUTH-02 | FEAT-AUTH | `GET /auth/me` | `routers/auth.py` | `test_llm.py` uses me/settings | Covered |
| FR-AUTH-06 | US-AUTH-02, US-AUTH-03 | FEAT-AUTH | Client storage | `apps/web/src/lib/api.ts`, `apps/mobile/lib/api.ts` | TC-AUTH-05 | Covered |
| FR-AUTH-07 | US-AUTH-04 | FEAT-AUTH | Startup seed | `seed.py` | TC-AUTH-06 | Covered |
| FR-AUTH-08 | US-AUTH-05 | FEAT-AUTH | `PATCH /auth/me` | `routers/auth.py` `update_profile` | `test_auth.py` | Covered |
| FR-AUTH-09 | US-AUTH-06 | FEAT-AUTH | `POST /auth/password` | `routers/auth.py` `change_password` | `test_auth.py` | Covered |

### 3.2 Documents

| Requirement | Story | Feature | API | Source | Test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| FR-DOC-01 | US-CVT-01 | FEAT-LIB | `POST /documents/upload` | `routers/documents.py` | TC-DOC-01 | Covered |
| FR-DOC-02 | US-CVT-01 | FEAT-LIB | 400 unsupported | `formats.py` + upload | TC-DOC-02 | Covered |
| FR-DOC-03 | US-CVT-01 | FEAT-LIB | 413 oversize | `max_upload_mb` | TC-DOC-03 | Covered |
| FR-DOC-04 | US-LIB-01 | FEAT-LIB | `GET /documents` | `routers/documents.py` | TC-DOC-04 | Covered |
| FR-DOC-05 | US-LIB-01 | FEAT-LIB | `GET /documents/{id}/download` | `routers/documents.py` | TC-DOC-05 | Covered |
| FR-DOC-06 | US-LIB-02 | FEAT-LIB | `DELETE /documents/{id}` | `document_ops.py` `delete_documents` | `test_documents.py`, `test_stats.py` | Covered |
| FR-DOC-07 | US-LIB-01 | FEAT-OCR | `has_ocr`, `ocr_category` on `DocumentOut` | `_to_out` | `test_documents.py` | Covered |
| FR-DOC-08 | US-LIB-03 | FEAT-LIB | `GET /documents/{id}/view`, `/preview`, `/preview-pdf` | `routers/documents.py` | `test_documents.py` | Covered |
| FR-DOC-09 | US-LIB-02 | FEAT-LIB | `POST /documents/bulk-delete` | `document_ops.py` | `test_documents.py` | Covered |
| FR-DOC-10 | US-LIB-03 | FEAT-LIB | `GET /documents/{id}/text` | `document_text.py` | `test_documents.py` | Covered |
| FR-DOC-11 | US-LIB-04 | FEAT-LIB | Client filters | `libraryFilters.ts` (web/mobile) | TC-WEB-LIB | Covered |

### 3.3 Jobs, convert, merge

| Requirement | Story | Feature | API | Source | Test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| FR-JOB-01 | US-OVR-01 | FEAT-JOB | `GET /jobs`, `GET /jobs/{id}` | `models.Job`, `routers/jobs.py` | TC-JOB-01 | Covered |
| FR-JOB-02 | US-CVT-01, US-CVT-02 | FEAT-CVT | `POST /jobs/convert` | `routers/jobs.py` | `test_conversion.py`, `test_jobs.py` | Covered |
| FR-JOB-03 | US-MRG-01 | FEAT-MRG | `POST /jobs/merge` | `routers/jobs.py` | `test_jobs.py` | Covered |
| FR-JOB-04 | US-OCR-01 | FEAT-OCR | `POST /jobs/ocr` | `routers/jobs.py` | TC-OCR-01 | Covered |
| FR-JOB-05 | US-OVR-01 | FEAT-JOB | `error_message` | `services/jobs.py` | TC-JOB-02 | Covered |
| FR-JOB-06 | US-OPS-01 | FEAT-JOB | Redis `smartdocs:jobs` | `enqueue_job`, `worker.py` | TC-JOB-03 | Covered |
| FR-JOB-07 | US-CVT-01 | FEAT-JOB | Client poller | `apps/web/src/lib/api.ts` `enqueue` | TC-JOB-04 | Covered |
| FR-JOB-08 | US-OVR-01 | FEAT-JOB | `GET /jobs` limit 100 | `routers/jobs.py` | TC-JOB-05 | Covered |
| FR-CVT-01 | US-CVT-01 | FEAT-CVT | Convert job | `conversion.py` `images_to_pdf` | `test_conversion.py` | Covered |
| FR-CVT-02 | US-CVT-01 | FEAT-CVT | LibreOffice + fallbacks | `conversion.py` `convert_office` | TC-CVT-02 | Covered |
| FR-CVT-03 | US-CVT-02 | FEAT-CVT | `EXPORT_TARGETS` | `conversion.py`, convert page | `test_conversion.py` | Covered |
| FR-CVT-04 | US-CVT-02 | FEAT-CVT | ZIP when pages > 1 | `export_extension` | `test_conversion.py` | Covered |
| FR-CVT-05 | US-CVT-03 | FEAT-CVT | Multi-id convert | `_run_convert` | TC-CVT-05 | Covered |
| FR-CVT-06 | US-MRG-01 | FEAT-MRG | Ordered merge | `_run_merge` | TC-MRG-01 | Covered |
| FR-CVT-07 | US-LIB-01 | FEAT-CVT, FEAT-MRG | Output kinds | `_save_output` | TC-CVT-07 | Covered |
| FR-CVT-08 | US-CVT-01, US-MRG-01 | FEAT-CVT, FEAT-MRG | Post-job classify | `_try_classify_output` | `test_jobs.py` | Covered |

### 3.4 OCR and extraction

| Requirement | Story | Feature | API | Source | Test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| FR-OCR-01 | US-OCR-01 | FEAT-OCR | OCR job | `ocr.py` `run_ocr` | TC-OCR-02 | Covered |
| FR-OCR-02 | US-OCR-01 | FEAT-OCR | Provider auto/tesseract/rapidocr | `ocr.py` | TC-OCR-03 | Covered |
| FR-OCR-03 | US-OCR-02 | FEAT-CLS | Category enum | `classify.py`, `documents.py`, `exemplars.py`, `invoice.py` | `test_classify.py` | Covered |
| FR-OCR-04 | US-OCR-03 | FEAT-EXT | `fields`, `entities` | `classify.py`, `documents.py`, `extract.py` | `test_classify.py` | Covered |
| FR-OCR-05 | US-OCR-03 | FEAT-EXT | `smartdocs.extraction.v2` | `build_extracted_document` | `test_ocr_layout.py` | Covered |
| FR-OCR-06 | US-OCR-03 | FEAT-EXT | `completeness` | `document_completeness` | `test_ocr_layout.py` | Covered |
| FR-OCR-07 | US-OCR-01 | FEAT-OCR | Replace prior result | `_run_ocr` delete existing | TC-OCR-07 | Covered |
| FR-OCR-08 | US-OCR-03 | FEAT-EXT | Refresh on GET | `routers/ocr.py` `_serialize` | TC-OCR-08 | Covered |

### 3.5 Language model

| Requirement | Story | Feature | API | Source | Test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| FR-LLM-01 | US-LLM-01 | FEAT-LLM | `PUT /settings/groq` | `routers/llm.py`, `groq.py` | `test_llm.py` | Covered |
| FR-LLM-02 | US-LLM-01 | FEAT-LLM | `hint` | `secrets.key_hint` | `test_llm.py` | Covered |
| FR-LLM-03 | US-LLM-01 | FEAT-LLM | `DELETE /settings/groq` | `routers/llm.py` | `test_llm.py` | Covered |
| FR-LLM-04 | US-LLM-01 | FEAT-LLM | `GROQ_MODEL_OPTIONS` | `groq.py`, Settings UI | TC-LLM-04 | Covered |
| FR-LLM-05 | US-LLM-02 | FEAT-LLM | `POST /documents/{id}/summary` | `routers/llm.py` | `test_llm.py` | Covered |
| FR-LLM-06 | US-LLM-03 | FEAT-LLM | `POST /documents/{id}/chat` | System prompt in `llm.py` | `test_llm.py` | Covered |
| FR-LLM-07 | US-LLM-03 | FEAT-LLM | `AskRequest` 1–4000; history 20/50 | `schemas.py`, `llm.py` | `test_llm.py` | Covered |
| FR-LLM-08 | US-LLM-02 | FEAT-LLM | 24k clip | `document_text.py` | TC-LLM-08 | Covered |
| FR-LLM-09 | US-LLM-03 | FEAT-LLM | Fallback catalog | `resolve_model`, `FALLBACK_MODELS` in `groq.py` | `test_llm.py` | Covered |
| FR-LLM-10 | US-LLM-01 | FEAT-CVT, FEAT-OCR | Jobs without key | Jobs routers independent of Groq | TC-LLM-10 | Covered |
| FR-LLM-11 | US-LLM-04 | FEAT-QUIZ | `POST /documents/{id}/quiz` | `routers/llm.py` `create_quiz`, `services/quiz.py` | `test_llm.py`, `test_quiz.py` | Covered |
| FR-LLM-12 | US-LLM-04 | FEAT-QUIZ | Hidden until revealed | `public_question` | `test_quiz.py`, `test_llm.py` | Covered |
| FR-LLM-13 | US-LLM-04 | FEAT-QUIZ | `POST /documents/{id}/quiz/answers` | `grade_answer` | `test_quiz.py` | Covered |
| FR-LLM-14 | US-LLM-04 | FEAT-QUIZ | Mastery ≥ 0.8; reset | `compute_mastery`, `reset_quiz` | `test_quiz.py` | Covered |

### 3.6 Statistics, clients, operability

| Requirement | Story | Feature | API | Source | Test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| FR-STA-01–07 | US-STA-01 | FEAT-STA | `GET /stats/overview` | `services/stats.py` | `test_stats.py` | Covered |
| FR-STA-08 | US-STA-02 | FEAT-STA | `scope` query + `scope_counts` | `routers/stats.py`, `StatsToolbar` | `test_stats.py` | Covered |
| FR-STA-09–13 | US-STA-01 | FEAT-STA | `jobs`, `library`, `ocr_volume`, `engagement`, `top_entity_types` | `build_overview` | `test_stats.py` | Covered |
| FR-WEB-01 | — | FEAT-WEB | — | `apps/web/src/app/page.tsx` | TC-WEB-01 | Covered |
| FR-WEB-02 | US-OVR-01 | FEAT-WEB | — | `apps/web/src/app/app/layout.tsx` | TC-WEB-02 | Covered |
| FR-WEB-03 | US-CVT-02 | FEAT-CVT | — | `convert/page.tsx` TARGETS | TC-WEB-03 | Covered |
| FR-WEB-04 | US-MRG-01 | FEAT-MRG | — | `merge/page.tsx` | TC-WEB-04 | Covered |
| FR-WEB-05 | US-OCR-03 | FEAT-EXT | `/ocr/{id}/json` | `ocr/page.tsx` | TC-WEB-05 | Covered |
| FR-WEB-06 | US-STA-01 | FEAT-STA | — | `stats/page.tsx` | TC-WEB-06 | Covered |
| FR-WEB-07 | US-AUTH-02 | FEAT-AUTH | — | `app/layout.tsx` | TC-WEB-07 | Covered |
| FR-WEB-08 | US-AUTH-05, US-AUTH-06 | FEAT-AUTH | `PATCH /auth/me`, `POST /auth/password` | `settings/page.tsx`, `PasswordField.tsx` | TC-WEB-08 | Covered |
| FR-MOB-01–03 | US-MOB-01 | FEAT-MOB | Same API | `apps/mobile/**` | TC-MOB-01 | Covered |
| FR-MOB-04 | US-AUTH-05, US-AUTH-06, US-MOB-01 | FEAT-MOB | Profile / Password / Model | `apps/mobile/app/(tabs)/settings.tsx` | TC-MOB-02 | Covered |
| FR-OPS-01 | US-OPS-01 | FEAT-OPS | `GET /health` | `routers/health.py` | TC-OPS-01 | Covered |
| FR-OPS-02 | US-MOB-01 | FEAT-OPS | CORS | `main.py` | TC-OPS-02 | Covered |
| FR-OPS-03 | US-OPS-01 | FEAT-OPS | Compose | `docker-compose.yml` | TC-OPS-03 | Covered |
| FR-OPS-04 | US-OPS-01 | FEAT-OPS | Startup DDL | `main.py` `ensure_*` | TC-OPS-04 | Covered |

### 3.7 Non-functional, UX, data

| Requirement | Story | Feature | Source | Test | Status |
| --- | --- | --- | --- | --- | --- |
| NFR-01, NFR-02 | US-OPS-01 | FEAT-OPS | README | TC-OPS-05 | Covered |
| NFR-03 | US-CVT-01 | FEAT-LIB | `MAX_UPLOAD_MB` | TC-DOC-03 | Covered |
| NFR-04 | US-AUTH-01 | FEAT-AUTH | `security.py` | TC-AUTH-01 | Covered |
| NFR-05 | US-LLM-01 | FEAT-LLM | `secrets.py` | `test_llm.py` | Covered |
| NFR-06 | US-CVT-01 | FEAT-CVT | `MAX_IMAGE_PIXELS` | TC-CVT-08 | Covered |
| NFR-07 | US-LLM-03 | FEAT-LLM | `groq.py` timeouts | TC-LLM-11 | Covered |
| NFR-08 | US-OPS-01 | FEAT-OPS | `worker.py` retry | TC-OPS-06 | Covered |
| NFR-09 | US-OPS-01 | FEAT-OPS | `db.py` pool | TC-OPS-07 | Covered |
| NFR-10 | US-OPS-02 | FEAT-OPS | README, guardrails | TC-SEC-01 | Covered (doc) |
| NFR-11 | US-OPS-02 | FEAT-OPS | README, guardrails | TC-SEC-02 | Covered (doc) |
| NFR-12 | — | FEAT-QA | `apps/api/tests/*` | The tests themselves | Covered |
| UX-01–13 | — | FEAT-WEB, FEAT-MOB | `globals.css`, `tailwind.config.ts`, `PasswordField`, `CreditFooter`, mobile tabs | TC-UX-01 | Covered |
| DR-01–06 | US-LIB-01, US-LIB-02 | FEAT-LIB | `user_id` filters, `deleted_at` | TC-SEC-03, `test_stats.py` | Covered |

---

## 4. Feature ID catalog

| Feature ID | Name | Primary requirements |
| --- | --- | --- |
| FEAT-AUTH | Registration, login, JWT, profile, password, demo seed | FR-AUTH-* |
| FEAT-LIB | Upload, list, view, filter, soft-delete | FR-DOC-* |
| FEAT-JOB | Job ledger, queue, worker | FR-JOB-* |
| FEAT-CVT | Convert and export | FR-CVT-01–05, 07, 08 |
| FEAT-MRG | Ordered merge to PDF | FR-CVT-06, FR-JOB-03 |
| FEAT-OCR | OCR engines and native PDF text | FR-OCR-01, 02, 07 |
| FEAT-CLS | Heuristic classification | FR-OCR-03 |
| FEAT-EXT | Extraction JSON v2 | FR-OCR-04–06, 08 |
| FEAT-LLM | Groq settings, brief, Q&A | FR-LLM-01–10 |
| FEAT-QUIZ | Practice questions and topic mastery | FR-LLM-11–14 |
| FEAT-STA | Workspace statistics | FR-STA-* |
| FEAT-WEB | Next.js console | FR-WEB-* |
| FEAT-MOB | Expo client | FR-MOB-* |
| FEAT-OPS | Health, CORS, Compose, config | FR-OPS-*, NFR-* |
| FEAT-QA | Automated API tests | NFR-12 |

---

## 5. Test case register

| Test ID | Type | What it proves | Location |
| --- | --- | --- | --- |
| TC-AUTH-01 | Auto/schema | Password min length 8; register issues token | `UserCreate`; `test_auth.py` |
| TC-AUTH-02 | Manual | Bad password → 401 | Login UI |
| TC-AUTH-03 | Auto (indirect) | Missing bearer → 401 on settings/docs | `test_llm.py`, `test_auth.py` fixtures |
| TC-AUTH-04 | Review | JWT exp minutes from settings | `security.py` |
| TC-AUTH-05 | Manual | Sign-out clears token | Web/mobile |
| TC-AUTH-06 | Manual | Demo seed idempotent | `DEMO_SEED` |
| TC-AUTH-07 | Auto | Profile name trim, blank 422, auth required | `test_auth.py` |
| TC-AUTH-08 | Auto | Password change success, wrong current 401, same password 400 | `test_auth.py` |
| TC-DOC-01–07 | Auto / API | Upload allow-list, size, isolation, download, soft delete, preview, text | `test_documents.py` |
| TC-STA-01 | Auto | Overview formulas, scope existing/deleted/all, nested metrics | `test_stats.py` |
| TC-JOB-01–05 | Manual / API | Status, errors, Redis fallback, poller, list cap | Jobs + worker |
| TC-CVT-* | Auto + manual | Targets, ZIP multi-page, office fallback | `test_conversion.py` |
| TC-MRG-01 | Manual | Order preserved | Merge UI + PDF |
| TC-OCR-01–08 | Auto + manual | Native text, providers, replace, GET refresh | `ocr.py`, `test_ocr_layout.py` |
| Classify suite | Auto | Invoice, card vs job post, categories | `test_classify.py` |
| LLM suite | Auto | Key validate/save/clear, brief, chat, quiz generate/answer/reset, no-text 400 | `test_llm.py`, `test_quiz.py` |
| TC-WEB-01–08 | Manual | IA, chips, reorder, JSON, charts, auth gate, Settings sections | Web |
| TC-MOB-01 | Manual | LAN URL, camera, tabs | Expo |
| TC-MOB-02 | Manual | Settings Profile / Password / Model; no register route | Expo |
| TC-OPS-01–07 | Manual | Health, CORS, Compose, DDL, README time | Ops |
| TC-SEC-01–03 | Review | Secrets, Redis exposure, user_id isolation | Guardrails |
| TC-UX-01 | Review | Tokens match design guidelines | Visual QA |
| TC-LLM-08–11 | Review | Clip, fallback, timeouts | Source review |

---

## 6. Metrics traceability

| Metric / KR | Requirements / stories | Implementation |
| --- | --- | --- |
| PM-VOL-* | FR-STA-01, FR-STA-07, FR-STA-08, US-STA-01, US-STA-02 | `build_overview` |
| PM-QLT-* | FR-STA-02, 04–06, US-OCR-03 | `OcrResult` + stats |
| PM-PRF-01 | FR-STA-02, FR-JOB-01 | `duration_ms` |
| PM-PIP-*, PM-LIB-*, PM-ENG-* | FR-STA-09–13 | nested `StatsOverview` |
| KR2.x | FR-OCR-03–06, G-4, G-5 | Tests + gold set (eval) |
| KR3.x | FR-LLM-06, G-6 | Prompt + `test_llm.py` + eval set |
| KR6.x / PM-EXT-09–12 | FR-LLM-11–14, US-LLM-04 | `document_quizzes`, `compute_mastery` |
| KR4.x | FR-OPS-*, G-8, FR-AUTH-08, FR-AUTH-09 | README, Compose, docs, `test_auth.py` |
| KR5.x | FR-MOB-*, US-MOB-01 | Expo app |

---

## 7. Non-goals (must not be traced as features)

| Non-goal | Do not implement as if in scope |
| --- | --- |
| NG-1 Organizations, roles, SSO | No `org_id`, no OIDC |
| NG-2 Multi-tenant admin | No admin router |
| NG-3 Neural layout models | Heuristics only |
| NG-4 In-app field editor | JSON is read-only in UI |
| NG-5 Records management | No retention jobs |
| NG-6 Billing | No Stripe |
| NG-7 Collaborative PDF edit | Outputs are files |
| NG-8 Env-level Groq key as product path | Per-user encrypted key only |

---

## 8. Change protocol

When a requirement, story, or endpoint changes:

1. Update the PRD row (same ID, new acceptance).
2. Update the story acceptance if the operator job changed.
3. Update this matrix row (API, source, test).
4. Add or adjust a test in `apps/api/tests` when behavior is automatable.
5. Record the change in [CHANGELOG.md](../CHANGELOG.md).

A feature without a row in §3 is undocumented work and is not part of the product baseline until it is added here.
