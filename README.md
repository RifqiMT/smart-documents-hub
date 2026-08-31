# Smart Documents Hub

**Version 1.0.0** (plus Unreleased practice, Groq catalog, and account settings) — Convert, merge, read, classify, and (optionally) question or practice inbound documents from one workspace.

Smart Documents Hub is an operations workspace for the files a desk actually receives: phone photographs, scans, Word, Excel, PowerPoint, OpenDocument, RTF, CSV, text, and PDF. Operators turn those files into PDFs or office/image exports, stitch ordered packets, run OCR with document-type classification, download a complete extraction JSON file, write a language-model brief, ask grounded questions about a single file, generate practice questions to master its topics, and review workspace statistics.

The same FastAPI service powers a **Next.js** console and an **Expo** iOS/Android app.

| | |
| --- | --- |
| Web (local) | [http://localhost:3000](http://localhost:3000) |
| API & OpenAPI | [http://localhost:8000](http://localhost:8000) · [http://localhost:8000/docs](http://localhost:8000/docs) |
| Demo operator | `demo@example.com` / `demo1234` (only when `DEMO_SEED=true`) |
| Product documentation | [`docs/`](./docs/README.md) |
| Changelog | [`CHANGELOG.md`](./CHANGELOG.md) |

---

## Product overview

Inbound work still arrives as mixed attachments. Teams otherwise convert in one tool, merge in another, and re-type amounts into a spreadsheet. This product collapses that chain into queued jobs with a library, inspectable JSON, optional Groq Q&A that is instructed not to invent facts, and optional practice questions to master a file’s topics.

**Who it is for:** document-control operators, accounts payable, KYC reviewers, field associates with a camera, operations leads watching quality, and integrators deploying the stack. Personas: [`docs/PERSONAS.md`](./docs/PERSONAS.md).

**What it is not:** a legal identity service, an ERP, an e-signature product, or a multi-tenant SaaS admin console. Limits: [`docs/GUARDRAILS.md`](./docs/GUARDRAILS.md).

---

## Product benefits

- **Fewer desktop tools.** Images and Office files become PDF (or Word, text, HTML, Excel, PowerPoint, PNG, JPEG) in the browser or on a phone.
- **Packets in the intended order.** Merge keeps the operator’s sequence; consecutive images become pages.
- **OCR that classifies.** Twelve document types (passport, invoice, statement, receipt, card, mail, training, ID, contract, medical, printed data, other) with labeled fields.
- **Nothing dropped on the floor.** Extraction schema `smartdocs.extraction.v2` keeps labeled `information` and leftover `unlabeled` plus full `recognized_text`.
- **Questions without re-reading.** After readable text exists, an operator with a Groq key can write a brief, ask about parties, dates, and obligations, and generate practice questions to master the topics in the file.
- **A ledger and a dashboard.** Jobs show status and duration; statistics show volume, confidence buckets, completeness, languages, file types, job success, library coverage, language-model engagement, top fields, and fourteen-day activity — with a scope for existing, deleted, or all files.
- **One API, two clients.** Web and mobile share REST, JWT, and job semantics.

Full product brief: [`docs/PRODUCT.md`](./docs/PRODUCT.md). Requirements: [`docs/PRD.md`](./docs/PRD.md).

---

## Features

| Feature | What the operator does | Docs |
| --- | --- | --- |
| Convert | Upload → choose target → download | FEAT-CVT |
| Merge | Order two or more sources → one PDF | FEAT-MRG |
| OCR & classify | Extract text, type, fields, JSON | FEAT-OCR, FEAT-CLS, FEAT-EXT |
| Q&A | Save Groq key → brief → question a file | FEAT-LLM |
| Practice | Generate questions from a file → answer → track topic mastery | FEAT-QUIZ |
| Library | Browse, filter, view originals, download, soft-delete | FEAT-LIB |
| Statistics | Quality, pipeline, engagement; Existing / Deleted / All | FEAT-STA |
| Account | Display name, password, Groq key and model | FEAT-AUTH |
| Mobile capture | Camera / library on iOS and Android | FEAT-MOB |

Catalog: [`docs/FEATURES.md`](./docs/FEATURES.md). Stories: [`docs/USER_STORIES.md`](./docs/USER_STORIES.md).

**Accepted uploads:** jpeg/jpg/png/bmp/tiff/heif/heic/webp/gif/jfif, pdf, doc/docx, xls/xlsx, ppt/pptx, odt/ods/odp, rtf, txt, csv. Default cap **50 MB** (`MAX_UPLOAD_MB`).

**Convert targets:** pdf, docx, txt, rtf, html, xlsx, pptx, png, jpeg. Multi-page PNG/JPEG export is a ZIP. LibreOffice is used when installed (Docker image includes it); `.docx` / `.xlsx` / `.pptx` / `.txt` / `.rtf` still convert through Python fallbacks.

**OCR:** Native PDF text when usable; otherwise Tesseract (when the binary is present) or RapidOCR (ONNX). Completeness is token coverage of captured structure versus recognized text — see [`docs/VARIABLES.md`](./docs/VARIABLES.md).

---

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| API | **FastAPI (Python)** | Best ecosystem for PDF, Office, images, and OCR. Async HTTP with a clean job model. |
| Workers | **Redis queue + dedicated worker** | Conversion and OCR are CPU-heavy. Scale workers independently of the API. |
| Data | **PostgreSQL** (SQLite locally) | Documents, jobs, extracted fields, and aggregations. |
| Files | **Object storage interface** | Local disk now; swap the same `LocalStorage` methods for S3/MinIO. |
| Web | **Next.js 15.5** (React 19, Tailwind) | App Router console for convert / merge / OCR / Q&A / practice / stats / account settings. |
| Mobile | **Expo 52 (React Native)** | One TypeScript client for iOS and Android, camera capture included. |
| OCR | **Tesseract in Docker, RapidOCR locally** | Tesseract when the binary is present; RapidOCR (ONNX) when it is not. |
| LLM | **Groq** (per-operator encrypted key) | Optional briefs, grounded Q&A, and practice questions. Convert/OCR do not require it. |

Pins and conventions: [`docs/TECH_GUIDELINES.md`](./docs/TECH_GUIDELINES.md). Runtime diagrams: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md). HTTP contract: [`docs/API.md`](./docs/API.md).

Horizontal scale path: put the API behind a load balancer, run N worker replicas, store files in S3, and point `DATABASE_URL` at Postgres (read replicas for `/stats` are a later split — not implemented in 1.0.0).

---

## Repository layout

```
apps/api      FastAPI service, OCR, conversion, stats, Groq proxy, worker
apps/web      Next.js console
apps/mobile   Expo iOS/Android client
docs/         Product documentation set (PRD, personas, variables, metrics, …)
```

---

## Quick start (local)

You need **Python 3.9+** and **Node 20+**.

```bash
cp .env.example .env
python3 -m venv apps/api/.venv
source apps/api/.venv/bin/activate
pip install -r apps/api/requirements.txt
mkdir -p apps/api/data/storage
cd apps/api && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

In another terminal:

```bash
cd apps/web && npm install && npm run dev
```

Web: [http://localhost:3000](http://localhost:3000)  
API: [http://localhost:8000/docs](http://localhost:8000/docs)

Demo login: `demo@example.com` / `demo1234`

API tests (from `apps/api` with the venv active):

```bash
python -m pytest tests
```

### Mobile

```bash
cd apps/mobile && npm install && npx expo start
```

On a physical device, set `EXPO_PUBLIC_API_URL` to your machine’s LAN address (for example `http://192.168.1.10:8000`) and add that origin to `CORS_ORIGINS` if it is not already covered by the LAN regex. iOS Simulator can use `http://localhost:8000`. Android emulator uses `http://10.0.2.2:8000`.

---

## Docker (production-shaped)

```bash
docker compose up --build
```

This starts Postgres, Redis, the API, a worker process, and the web app. The API image includes Tesseract and LibreOffice.

Change `SECRET_KEY` in the environment before any shared deployment. Set `DEMO_SEED=false` when the stack is not a private demo.

---

## Configuration

Copy `.env.example`. Canonical definitions, formulas, and examples: [`docs/VARIABLES.md`](./docs/VARIABLES.md) §10.

| Variable | Default | Role |
| --- | --- | --- |
| `SECRET_KEY` | example string | JWT HMAC and Fernet wrapping of Groq keys — **change in production** |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `10080` | JWT lifetime in minutes (7 days) |
| `ALGORITHM` | `HS256` | JWT signing algorithm |
| `DATABASE_URL` | SQLite `./data/smartdocs.db` | Postgres in Compose |
| `REDIS_URL` | `redis://localhost:6379/0` | Job queue |
| `WORKER_QUEUE` | `false` locally; `true` on Compose API | Push jobs to Redis |
| `STORAGE_DIR` | `./data/storage` | Object bytes |
| `MAX_UPLOAD_MB` | `50` | Per-file upload cap |
| `OCR_PROVIDER` | `auto` | `auto` \| `tesseract` \| `rapidocr` |
| `DEMO_SEED` | `true` locally | Create demo operator |
| `CORS_ORIGINS` | localhost web + Expo | Browser/app origins |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Web client |
| `EXPO_PUBLIC_API_URL` | `http://localhost:8000` | Mobile client |

---

## Security notes

- Change `SECRET_KEY` before any shared deployment. Rotating it invalidates sessions **and** stored Groq keys. It does not reset operator passwords.
- The demo user is created only when `DEMO_SEED=true`. Do not enable it on a public host.
- Put TLS and (if required) an identity proxy in front of the API in production.
- Do not expose the worker Redis port publicly.
- Groq keys are per operator, encrypted at rest; the API returns a hint only.
- Operators change passwords from Settings after proving the current password (`POST /auth/password`).
- Reports and deploy checklist: [`SECURITY.md`](./SECURITY.md).

---

## Product documentation

| Document | Contents |
| --- | --- |
| [docs/README.md](./docs/README.md) | Index and reading order |
| [docs/PRODUCT.md](./docs/PRODUCT.md) | Overview, benefits, logic, stack |
| [docs/PRD.md](./docs/PRD.md) | Requirements and acceptance |
| [docs/PERSONAS.md](./docs/PERSONAS.md) | Operator archetypes |
| [docs/USER_STORIES.md](./docs/USER_STORIES.md) | Jobs to be done |
| [docs/VARIABLES.md](./docs/VARIABLES.md) | Names, formulas, locations, examples, relationship charts |
| [docs/METRICS.md](./docs/METRICS.md) | Product KPIs and team OKRs |
| [docs/DESIGN_GUIDELINES.md](./docs/DESIGN_GUIDELINES.md) | Palette, type, components |
| [docs/TRACEABILITY.md](./docs/TRACEABILITY.md) | Requirement → code → test |
| [docs/GUARDRAILS.md](./docs/GUARDRAILS.md) | Technical and business limits |
| [CHANGELOG.md](./CHANGELOG.md) | Historical development log |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | How to change the product |

Also in `docs/`: architecture, API, data model, extraction schema, features, business guidelines, technical guidelines, glossary, documentation standard.

---

## License and contributing

This repository does not currently attach a public open-source license file. Internal contributors should follow [`CONTRIBUTING.md`](./CONTRIBUTING.md).
