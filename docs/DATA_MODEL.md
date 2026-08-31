# Data Model

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Implementation:** SQLAlchemy models in `apps/api/app/models.py`  
**Field dictionary:** [VARIABLES.md](./VARIABLES.md)  
**Aligned with source:** 31 August 2026

---

## 1. Entity-relationship diagram

```mermaid
erDiagram
  users ||--o{ documents : owns
  users ||--o{ jobs : owns
  users ||--o{ ocr_results : owns
  users ||--o{ document_insights : owns
  users ||--o{ document_chat_messages : owns
  users ||--o{ document_quizzes : owns
  documents ||--o| ocr_results : "has OCR"
  documents ||--o| document_insights : "has brief"
  documents ||--o{ document_chat_messages : "has thread"
  documents ||--o| document_quizzes : "has practice set"
  jobs }o--o| documents : "output_document_id"
  jobs }o--o| ocr_results : "ocr_result_id"

  users {
    string id PK
    string email UK
    string name
    string hashed_password
    text groq_api_key_encrypted
    string groq_model
    datetime created_at
  }

  documents {
    string id PK
    string user_id FK
    string filename
    string original_filename
    string mime_type
    string extension
    int size_bytes
    string storage_key
    string kind
    int page_count
    string source_job_id
    datetime created_at
    datetime deleted_at
  }

  jobs {
    string id PK
    string user_id FK
    string type
    string status
    json input_document_ids
    string output_document_id
    string ocr_result_id
    text error_message
    json meta
    datetime started_at
    datetime completed_at
    datetime created_at
  }

  ocr_results {
    string id PK
    string user_id FK
    string document_id UK
    string job_id
    text raw_text
    string language
    float confidence
    int word_count
    int char_count
    int page_count
    string category
    float category_confidence
    json category_scores
    json fields
    json entities
    json extracted
    float completeness
    datetime created_at
  }

  document_insights {
    string id PK
    string user_id FK
    string document_id UK
    text summary
    string model
    datetime updated_at
    datetime created_at
  }

  document_chat_messages {
    string id PK
    string user_id FK
    string document_id FK
    string role
    text content
    datetime created_at
  }

  document_quizzes {
    string id PK
    string user_id FK
    string document_id UK
    string model
    json topics
    json questions
    datetime updated_at
    datetime created_at
  }
```

Foreign keys on `user_id` and `document_id` are declared for documents, OCR, insights, chat, and quizzes. `jobs.output_document_id` and `jobs.ocr_result_id` are **logical** references stored as strings (not always declared as SQL FK) so delete can null the pointer.

---

## 2. Enumerations

### JobType

`convert` | `merge` | `ocr`

### JobStatus

`queued` → `processing` → `completed` | `failed`

### DocumentKind

`original` | `pdf` | `merged_pdf` | `ocr_source` | `converted`

### DocumentCategory

`passport` | `invoice` | `bank_statement` | `receipt` | `business_card` | `mail` | `training_material` | `id_card` | `contract` | `medical` | `printed_data` | `other`

Enums are stored as **non-native** string enums (`native_enum=False`) so SQLite and PostgreSQL behave the same.

---

## 3. Table notes

### users

One row per operator. Email unique, indexed. `name` is the chrome display name (1–120, updatable). `groq_model` default `openai/gpt-oss-120b`. Groq key ciphertext nullable. Retired Llama/Gemma ids are resolved at call time via `MODEL_ALIASES`. Password hashes are bcrypt; `POST /auth/password` replaces the hash after verifying the current password.

### documents

Every upload and every convert/merge output. `has_ocr` and `ocr_category` are **not** columns; they are computed in `DocumentOut` from the related `OcrResult`. `deleted_at` is nullable: `NULL` means the file is in the active library; a timestamp means it is **soft-deleted** (hidden from list/GET; blob removed; OCR and language-model rows kept for statistics).

### jobs

`input_document_ids` is JSON list (order matters). `meta` is JSON object. `duration_ms` is a Python `@property`, not a column.

### ocr_results

Unique on `document_id` (one current extraction per file). Re-OCR deletes and inserts. `extracted` holds `smartdocs.extraction.v2` but GET endpoints rebuild it from `raw_text` for current polish.

### document_insights

At most one brief per document per user (`document_id` unique).

### document_chat_messages

Append-only thread. `role` is `user` or `assistant`.

### document_quizzes

At most one practice set per document (`document_id` unique). Regenerating replaces `topics` and `questions`. Each question is a JSON object with `id`, `kind` (`multiple_choice` or `short_answer`), `prompt`, `choices`, `answer`, `explanation`, `topic`, and `attempts[]` (`given`, `correct`, `created_at`).

---

## 4. Object-key layout

Not relational, but part of the data model:

```
{STORAGE_DIR}/
  {user_id}/
    originals/{document_id}{extension}
    outputs/{job_id}{extension}
    previews/{document_id}.pdf    # cached Office → PDF for in-app view
    tmp/                          # ephemeral
```

---

## 5. Indexes

- `users.email` unique index
- `documents.user_id`, `documents.deleted_at`
- `jobs.user_id`, `jobs.type`, `jobs.status`
- `ocr_results.user_id`, `ocr_results.document_id` unique, `ocr_results.category`
- `document_insights.user_id`, unique `document_id`
- `document_chat_messages.user_id`, `document_id`
- `document_quizzes.user_id`, unique `document_id`

---

## 6. Lifecycle

| Event | Writes |
| --- | --- |
| Register | `users` |
| Update profile | `users.name` |
| Change password | `users.hashed_password` |
| Upload | `documents` + blob |
| Convert/merge success | `jobs` update + output `documents` + blob + `ocr_results` on output (best-effort) |
| Convert/merge failure | `jobs.status=failed`, `error_message` |
| OCR success | `ocr_results` replace + `jobs` update |
| Save Groq key | `users.groq_api_key_encrypted` |
| Brief | `document_insights` upsert |
| Ask | two `document_chat_messages` |
| Generate quiz | `document_quizzes` upsert |
| Answer quiz | append attempt on `document_quizzes.questions` JSON |
| Reset quiz | clear attempts on the same questions |
| Soft-delete document | `deleted_at` set; blob and preview PDF removed; OCR / insight / chat / quiz rows **kept** |

Library list and document GET omit rows where `deleted_at` is not null (404). Statistics can include them via `scope=deleted` or `scope=all`. There is no restore API in this version.
