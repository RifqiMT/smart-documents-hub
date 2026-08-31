# Technical Guidelines

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Audience:** Engineers extending `apps/api`, `apps/web`, or `apps/mobile`  
**Aligned with source:** 31 August 2026  
**Related:** [Architecture](./ARCHITECTURE.md), [Guardrails](./GUARDRAILS.md), [Documentation standard](./DOCUMENTATION_STANDARD.md)

---

## 1. Repository layout

```
/
  apps/api      FastAPI service, worker, tests
  apps/web      Next.js console
  apps/mobile   Expo client
  docs/         Product documentation set
  docker-compose.yml
  .env.example
  README.md
  CHANGELOG.md
```

Do not add a fourth runtime (for example a separate Node conversion service) without an architecture amendment. Document processing belongs in Python.

---

## 2. Tech stack (authoritative)

| Layer | Technology | Pin / note |
| --- | --- | --- |
| API | FastAPI 0.115, Uvicorn 0.34, Pydantic 2.10, SQLAlchemy 2.0 | Python 3.9+ local; 3.12 in Docker |
| Auth | passlib bcrypt, PyJWT HS256 | |
| DB | SQLite local; PostgreSQL 16 + psycopg 3 in Compose | |
| Queue | Redis 7, list `smartdocs:jobs` | Optional |
| Files | Local disk via `LocalStorage` | S3-shaped methods |
| Images / PDF | Pillow 10.4, pillow-heif, pypdf, pypdfium2, ReportLab | `MAX_IMAGE_PIXELS` 80e6 |
| Office | python-docx, openpyxl, python-pptx, lxml; LibreOffice in Docker | |
| OCR | pytesseract / Tesseract; RapidOCR ONNX; langdetect | `OCR_PROVIDER=auto` |
| LLM | httpx → Groq OpenAI-compatible API | Per-user key; default `openai/gpt-oss-120b` |
| Crypto | cryptography Fernet wrapping Groq keys | Derived from `SECRET_KEY` |
| Web | Next.js 15.5, React 19, Tailwind 3.4, Recharts 2.15, TypeScript 5.7 | Node 20+ |
| Mobile | Expo 52, RN 0.76, Expo Router 4, SecureStore | |

---

## 3. Engineering conventions

### 3.1 API

- New endpoints go in `routers/` with a tag, depend on `get_current_user` unless public.
- Request/response models live in `schemas.py` with `Field(description=...)`.
- Business logic lives in `services/`, not in routers beyond orchestration and HTTP errors.
- Raise `HTTPException` with a **string** `detail` operators can read.
- Filter every query by `user_id`. Return 404 for other people’s IDs (same as missing).
- Job work goes through `enqueue_job` / `process_job`, not a long router body.

### 3.2 Extraction

- Classification changes belong in `classify.py` with a test in `test_classify.py`.
- JSON shape changes belong in `extract.py` and must update `docs/EXTRACTION_SCHEMA.md` and VARIABLES.md.
- Do not remove `recognized_text` or `unlabeled` to “clean up” the payload.

### 3.3 Web

- Call `apps/web/src/lib/api.ts`; do not `fetch` the API with ad-hoc URLs.
- Keep the documentary layout: paper canvas, white cards, ~1rem radius, **soft lift** (`shadow-soft` / `shadow-lift`). Do not add heavy drop shadows or a second palette.
- Authenticated pages sit under `src/app/app/`.
- Surface `err.message` (API detail) in stamp color.

### 3.4 Mobile

- Mirror web jobs; do not implement conversion on-device.
- Token only in SecureStore.
- Document LAN/`10.0.2.2` CORS needs in comments only if you change origins — the canonical text is README + VARIABLES.

### 3.5 Tests

Add or extend tests in `apps/api/tests/` when changing classify, conversion targets, extraction layout, LLM routing, practice grading, document delete/preview, jobs, statistics, or auth profile/password. Prefer fast unit tests without Tesseract when possible.

---

## 4. Configuration

All server settings: `apps/api/app/config.py` and `.env.example`. Client public URLs: `NEXT_PUBLIC_API_URL`, `EXPO_PUBLIC_API_URL`.

Never commit `.env` or `.env.local`.

---

## 5. Running locally

See the root README. Minimum: API venv + `uvicorn`, web `npm run dev`. Optional: Redis + worker, Compose, Expo.

---

## 6. Docker

API image: Python 3.12-slim, Tesseract English, LibreOffice writer/calc/impress, poppler, libheif, Liberation fonts.

Compose services: `postgres`, `redis`, `api`, `worker`, `web`. Shared volume `storagedata`. Worker must **not** seed the demo user (`DEMO_SEED=false`) to avoid races; the API service seeds.

---

## 7. Horizontal scale (do this, in order)

1. `WORKER_QUEUE=true` and N workers.
2. PostgreSQL not SQLite.
3. Shared storage (today a volume; later S3 behind `LocalStorage` methods).
4. Multiple API replicas behind a load balancer with the same `SECRET_KEY`.
5. Do not publish Redis.

Stats are computed in-process over the operator’s rows — acceptable for a desk, not for a million-document tenant (there is no such tenant in this version).

---

## 8. Secrets rotation

Rotating `SECRET_KEY` invalidates JWTs **and** decrypts of Groq keys. Plan a re-entry of keys. Do not attempt to dual-key without a new design.

---

## 9. Dependencies

Pin versions in `apps/api/requirements.txt` and the two `package.json` files. Upgrades of OCR/ONNX/LibreOffice need a conversion + OCR smoke test, not only `pip install`.

---

## 10. Code documentation

- Module docstring: what the file is for.
- OpenAPI: tags and schema field descriptions.
- No comments that restate the next line.
- User-facing names must match VARIABLES.md friendly names when adding UI copy.
