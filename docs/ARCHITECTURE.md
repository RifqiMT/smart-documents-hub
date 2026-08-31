# Architecture

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Aligned with source:** 31 August 2026  
**Related:** [Technical guidelines](./TECH_GUIDELINES.md), [API](./API.md), [Data model](./DATA_MODEL.md), [Guardrails](./GUARDRAILS.md)

---

## 1. System context

Smart Documents Hub is a three-package repository with a single backend.

```mermaid
flowchart LR
  Browser[Next.js console :3000] -->|REST + JWT| API[FastAPI :8000]
  Phone[Expo iOS / Android] -->|REST + JWT| API
  API --> DB[(SQLite or PostgreSQL)]
  API --> Disk[LocalStorage STORAGE_DIR]
  API -->|optional RPUSH| Redis[(Redis smartdocs:jobs)]
  Worker[python -m app.worker] -->|BLPOP| Redis
  Worker --> DB
  Worker --> Disk
  API -->|optional HTTPS| Groq[Groq Chat Completions]
```

| Package | Path | Runtime |
| --- | --- | --- |
| API | `apps/api` | Uvicorn / FastAPI, SQLAlchemy, conversion, OCR, Groq proxy |
| Web | `apps/web` | Next.js 15.5 App Router, React 19, Tailwind |
| Mobile | `apps/mobile` | Expo 52, Expo Router tabs |
| Compose | `docker-compose.yml` | Postgres 16, Redis 7, API, worker, web |

There is no Next.js BFF for jobs. Both clients call the FastAPI origin configured as `NEXT_PUBLIC_API_URL` / `EXPO_PUBLIC_API_URL`.

---

## 2. Request paths

### 2.1 Authenticated document job (in-process)

Used when `WORKER_QUEUE` is false or Redis is unreachable.

```mermaid
sequenceDiagram
  participant UI as Web or mobile
  participant API as FastAPI
  participant DB as Database
  participant FS as LocalStorage
  UI->>API: POST /documents/upload (Bearer)
  API->>FS: save_bytes user/originals/id.ext
  API->>DB: insert Document
  UI->>API: POST /jobs/convert
  API->>DB: insert Job queued
  API->>API: process_job
  API->>FS: write outputs/job.ext
  API->>DB: insert output Document, Job completed
  loop up to 90s
    UI->>API: GET /jobs/id
  end
  UI->>API: GET /documents/outputId/download
```

### 2.2 Queued job (Compose)

When `WORKER_QUEUE=true` and Redis accepts `RPUSH`:

1. API inserts `Job` and pushes `{"job_id": "..."}` to `smartdocs:jobs`.
2. API returns the job immediately (`queued` or already `processing` depending on timing).
3. Worker `BLPOP`s, opens a DB session, runs `process_job`.
4. Client polls until `completed` or `failed`.

If Redis fails at enqueue time, the API logs a warning and processes in-request (same as local default).

### 2.3 OCR and optional language-model features

```mermaid
flowchart TD
  Upload[Document original] --> OCRJob[Job type ocr]
  OCRJob --> Native{PDF text usable?}
  Native -->|yes| PdfText[provider pdf-text]
  Native -->|no| Raster[Render pages]
  Raster --> Engine[Tesseract or RapidOCR]
  PdfText --> Classify[classify_and_extract]
  Engine --> Classify
  Classify --> Row[OcrResult + extracted JSON]
  Row --> JSON[GET /ocr/id/json]
  Row --> Context[document_plain_text]
  Context --> Groq[Brief / chat / practice if key saved]
```

---

## 3. API modular layout

```
apps/api/app/
  main.py              FastAPI app, CORS, startup DDL, routers
  config.py            Settings from .env
  db.py                Engine, SessionLocal, get_db
  security.py          bcrypt, JWT, get_current_user
  models.py            SQLAlchemy entities
  schemas.py           Pydantic API models
  seed.py              Demo operator
  worker.py            Redis consumer
  routers/             auth, documents, jobs, ocr, stats, llm, health
  services/
    storage.py         LocalStorage
    formats.py         Extensions and MIME
    conversion.py      PDF and export
    office_pdf.py      Python office fallbacks
    pdf_export.py      PDF → office/images
    jobs.py            enqueue + process
    ocr.py             Engines and language
    classify.py        Category scores and fields
    extract.py         JSON v2 and polish
    stats.py           Overview aggregates
    groq.py            Groq HTTP
    secrets.py         Fernet wrap
    document_text.py   LLM context
    quiz.py            Practice parse, grade, mastery
```

Tests live in `apps/api/tests/`.

---

## 4. Persistence

### 4.1 Relational

SQLAlchemy 2.0 mappings. SQLite uses `check_same_thread=False`. PostgreSQL uses `pool_pre_ping`, `pool_size=10`, `max_overflow=20`.

Tables: `users`, `documents` (including `deleted_at`), `jobs`, `ocr_results`, `document_insights`, `document_chat_messages`, `document_quizzes`. See [Data model](./DATA_MODEL.md).

Startup:

1. `Base.metadata.create_all`
2. `ensure_extracted_column` on `ocr_results`
3. `ensure_user_llm_columns` on `users`
4. `ensure_document_deleted_at_column` on `documents`
5. Optional `seed_demo_user`

There is no Alembic in this version. Additive columns are the migration strategy.

### 4.2 Object storage

`LocalStorage` roots at `STORAGE_DIR`. Keys:

| Pattern | Content |
| --- | --- |
| `{user_id}/originals/{document_id}{ext}` | Uploads |
| `{user_id}/outputs/{job_id}{ext}` | Convert/merge outputs |
| `{user_id}/previews/{document_id}.pdf` | Cached Office PDF for in-app view |
| `{user_id}/tmp/...` | Ephemeral merge/convert PDFs (deleted after job) |

`path_for` strips leading `/` and `..`. This is a local disk adapter, not a complete S3 security model.

### 4.3 Queue

Redis list `smartdocs:jobs`, JSON payload `{"job_id": "<uuid>"}`. No retry ZSET in 1.0.0; failed jobs are marked `failed` in PostgreSQL.

---

## 5. Conversion pipeline

1. Resolve owned documents in **request order**.
2. Each non-PDF becomes PDF (`convert_path_to_pdf`).
3. Multiple PDFs merge (`merge_pdfs`).
4. If `target != pdf`, `convert_path_to` uses LibreOffice when possible, else `export_pdf`.
5. Output `Document` kind `pdf` or `converted`; merge uses `merged_pdf`.
6. Best-effort `_try_classify_output` writes an `OcrResult` on the output so Q&A and Practice can use it immediately. Classification failure does not fail the job.

Images: ReportLab canvas, JPEG quality 92, PNG for small images, white page fill, 16pt margin.

OCR raster: PDF pages at scale 3.0; images at scale 2.0.

---

## 6. Clients

### 6.1 Web

App Router. Public: `/`, `/login`, `/register`. Authenticated group `src/app/app/*` with client layout that redirects if `getToken()` is empty or `/auth/me` fails. Settings is hash-sectioned (`#profile`, `#password`, `#model`). After a profile save, `PROFILE_UPDATED_EVENT` refreshes the rail name.

`api.enqueue` posts a job then polls `/jobs/{id}`. Downloads use `fetch` with Authorization and a blob link (not a naked `<a href>`), because the API requires a bearer token.

### 6.2 Mobile

Expo Router: `app/index.tsx` gate, `app/login.tsx` (no register route), `app/(tabs)/*`. Token via `expo-secure-store`. Document picker, image picker, sharing. Same REST paths as web except the client omits `register`. Convert chips omit RTF. Settings segments: Profile / Password / Model.

---

## 7. External services

| Service | When | Failure mode |
| --- | --- | --- |
| Groq | Brief, Q&A, and practice | HTTP error surfaced as `detail`; convert/OCR unaffected |
| LibreOffice | High-fidelity office convert in Docker | Python fallbacks for a subset of types |
| Tesseract | OCR when binary present | RapidOCR ONNX |
| Redis | Horizontal job offload | In-process processing |

---

## 8. Scale path (supported direction)

Documented in the README and still the intended path:

1. Load-balance Uvicorn API replicas (stateless aside from `SECRET_KEY` and storage).
2. Run N worker replicas on the same Redis list.
3. Point `DATABASE_URL` at PostgreSQL; read replicas only if `/stats` is split later (not implemented).
4. Replace `LocalStorage` with S3/MinIO using the same methods.
5. Terminate TLS in front of the API; do not publish Redis.

Bottlenecks in 1.0.0: in-process OCR on the API; raster of large PDFs; LibreOffice concurrency on a single container; stats computed in Python over all of an operator’s rows (fine for desk scale, not a warehouse).

---

## 9. Observability

- Stdout logging: `%(asctime)s %(levelname)s %(name)s %(message)s`
- Job failures: `logger.exception` plus `Job.error_message`
- No APM or product analytics SDK

`/health` is a liveness JSON document, not a dependency checker (it does not ping Redis or Groq).
