"""Smart Documents Hub HTTP application.

Convert, merge, and extract structured data from documents; optional Groq briefs, Q&A, and practice.
Operators can update their display name and password. OpenAPI tags and schema field text match
the product documentation set in /docs.
"""

from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import Base, SessionLocal, engine
from .routers import auth, documents, health, jobs, llm, ocr, stats
from .seed import seed_demo_user

OPENAPI_TAGS = [
    {"name": "health", "description": "Liveness. Public. Does not probe Redis, storage, or Groq."},
    {"name": "auth", "description": "Register, login, current operator profile, display-name update, and password change."},
    {"name": "documents", "description": "Upload, list, view, preview, download, and soft-delete workspace files."},
    {"name": "jobs", "description": "Convert, merge, and OCR jobs, including status polling."},
    {"name": "ocr", "description": "Classified extraction results and smartdocs.extraction.v2 JSON export."},
    {"name": "stats", "description": "Workspace-scoped volume, quality, mix, pipeline, engagement, and fourteen-day activity. Query scope=existing|deleted|all."},
    {"name": "llm", "description": "Optional Groq settings, file briefs, grounded Q&A, and practice questions."},
]


def ensure_extracted_column() -> None:
    from sqlalchemy import inspect, text

    inspector = inspect(engine)
    if "ocr_results" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("ocr_results")}
    if "extracted" in columns:
        return
    with engine.begin() as conn:
        if engine.dialect.name == "sqlite":
            conn.execute(text("ALTER TABLE ocr_results ADD COLUMN extracted JSON"))
        else:
            conn.execute(text("ALTER TABLE ocr_results ADD COLUMN IF NOT EXISTS extracted JSON"))


def ensure_user_llm_columns() -> None:
    from sqlalchemy import inspect, text

    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("users")}
    statements = []
    if "groq_api_key_encrypted" not in columns:
        statements.append("ALTER TABLE users ADD COLUMN groq_api_key_encrypted TEXT")
    if "groq_model" not in columns:
        statements.append("ALTER TABLE users ADD COLUMN groq_model VARCHAR(120) DEFAULT 'openai/gpt-oss-120b'")
    if not statements:
        return
    with engine.begin() as conn:
        for statement in statements:
            conn.execute(text(statement))


def ensure_document_deleted_at_column() -> None:
    from sqlalchemy import inspect, text

    inspector = inspect(engine)
    if "documents" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("documents")}
    if "deleted_at" in columns:
        return
    with engine.begin() as conn:
        if engine.dialect.name == "sqlite":
            conn.execute(text("ALTER TABLE documents ADD COLUMN deleted_at DATETIME"))
        else:
            conn.execute(text("ALTER TABLE documents ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_documents_deleted_at ON documents (deleted_at)"))

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "Operations workspace API: convert images and office files, merge ordered packets, "
        "run OCR with document classification, export smartdocs.extraction.v2 JSON, "
        "optionally brief, question, and generate practice questions for a file with a per-operator Groq key, "
        "manage the operator profile and password, and review workspace statistics "
        "(existing, deleted, or all). Product documentation: docs/ in the repository."
    ),
    openapi_tags=OPENAPI_TAGS,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):\d+",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(documents.router)
app.include_router(jobs.router)
app.include_router(ocr.router)
app.include_router(stats.router)
app.include_router(llm.router)


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_extracted_column()
    ensure_user_llm_columns()
    ensure_document_deleted_at_column()
    if settings.demo_seed:
        db = SessionLocal()
        try:
            seed_demo_user(db)
        finally:
            db.close()
