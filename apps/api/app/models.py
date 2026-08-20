"""Relational model for Smart Documents Hub.

Entity meanings, formulas, and UI locations are catalogued in docs/VARIABLES.md
and docs/DATA_MODEL.md. Enums are stored as strings so SQLite and PostgreSQL match.
"""

from __future__ import annotations

import enum
import uuid
from datetime import datetime
from typing import List, Optional

from sqlalchemy import DateTime, Enum, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from .db import Base


def uuid_str() -> str:
    return str(uuid.uuid4())


def _enum(values):
    return Enum(values, values_callable=lambda items: [item.value for item in items], native_enum=False)


class JobType(str, enum.Enum):
    """Work a job can perform."""

    CONVERT = "convert"
    MERGE = "merge"
    OCR = "ocr"


class JobStatus(str, enum.Enum):
    """Job lifecycle. queued → processing → completed | failed."""

    QUEUED = "queued"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class DocumentKind(str, enum.Enum):
    """Role of a document row in the pipeline."""

    ORIGINAL = "original"
    PDF = "pdf"
    MERGED_PDF = "merged_pdf"
    OCR_SOURCE = "ocr_source"
    CONVERTED = "converted"


class DocumentCategory(str, enum.Enum):
    """Heuristic document type assigned during OCR. Assistive, not a legal determination."""

    PASSPORT = "passport"
    INVOICE = "invoice"
    BANK_STATEMENT = "bank_statement"
    RECEIPT = "receipt"
    BUSINESS_CARD = "business_card"
    MAIL = "mail"
    TRAINING_MATERIAL = "training_material"
    ID_CARD = "id_card"
    CONTRACT = "contract"
    MEDICAL = "medical"
    PRINTED_DATA = "printed_data"
    OTHER = "other"


class User(Base):
    """Workspace operator. Owns documents, jobs, OCR rows, briefs, chat, and practice quizzes. Optional encrypted Groq key."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    hashed_password: Mapped[str] = mapped_column(String(255))
    groq_api_key_encrypted: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    groq_model: Mapped[str] = mapped_column(String(120), default="openai/gpt-oss-120b")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    documents: Mapped[List["Document"]] = relationship(back_populates="owner")
    jobs: Mapped[List["Job"]] = relationship(back_populates="owner")


class Document(Base):
    """Original upload or convert/merge output. Bytes live at storage_key under STORAGE_DIR.

    deleted_at is a soft-delete timestamp: the blob is removed, the row stays for statistics.
    """

    __tablename__ = "documents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    filename: Mapped[str] = mapped_column(String(512))
    original_filename: Mapped[str] = mapped_column(String(512))
    mime_type: Mapped[str] = mapped_column(String(180), default="application/octet-stream")
    extension: Mapped[str] = mapped_column(String(20), default="")
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    storage_key: Mapped[str] = mapped_column(String(1024))
    kind: Mapped[DocumentKind] = mapped_column(_enum(DocumentKind), default=DocumentKind.ORIGINAL)
    page_count: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    source_job_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)

    owner: Mapped["User"] = relationship(back_populates="documents")
    ocr_result: Mapped[Optional["OcrResult"]] = relationship(back_populates="document", uselist=False)


class Job(Base):
    """Queued convert, merge, or OCR unit of work. duration_ms is derived from started_at and completed_at."""

    __tablename__ = "jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    type: Mapped[JobType] = mapped_column(_enum(JobType), index=True)
    status: Mapped[JobStatus] = mapped_column(_enum(JobStatus), default=JobStatus.QUEUED, index=True)
    input_document_ids: Mapped[list] = mapped_column(JSON, default=list)
    output_document_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    ocr_result_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    meta: Mapped[dict] = mapped_column(JSON, default=dict)
    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    owner: Mapped["User"] = relationship(back_populates="jobs")

    @property
    def duration_ms(self) -> Optional[int]:
        if self.started_at and self.completed_at:
            return int((self.completed_at - self.started_at).total_seconds() * 1000)
        return None


class OcrResult(Base):
    """Current extraction for one document. Completeness is token coverage, not gold-field recall."""

    __tablename__ = "ocr_results"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"), unique=True, index=True)
    job_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    raw_text: Mapped[str] = mapped_column(Text, default="")
    language: Mapped[str] = mapped_column(String(16), default="en")
    confidence: Mapped[float] = mapped_column(Float, default=0.0)
    word_count: Mapped[int] = mapped_column(Integer, default=0)
    char_count: Mapped[int] = mapped_column(Integer, default=0)
    page_count: Mapped[int] = mapped_column(Integer, default=1)
    category: Mapped[DocumentCategory] = mapped_column(
        _enum(DocumentCategory), default=DocumentCategory.OTHER, index=True
    )
    category_confidence: Mapped[float] = mapped_column(Float, default=0.0)
    category_scores: Mapped[dict] = mapped_column(JSON, default=dict)
    fields: Mapped[dict] = mapped_column(JSON, default=dict)
    entities: Mapped[list] = mapped_column(JSON, default=list)
    extracted: Mapped[dict] = mapped_column(JSON, default=dict)
    completeness: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    document: Mapped["Document"] = relationship(back_populates="ocr_result")


class DocumentInsight(Base):
    """Language-model brief (UI: brief) for one document. Requires a stored Groq key."""

    __tablename__ = "document_insights"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"), unique=True, index=True)
    summary: Mapped[str] = mapped_column(Text, default="")
    model: Mapped[str] = mapped_column(String(120), default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class DocumentChatMessage(Base):
    """One turn in a grounded Q&A thread about a single document."""

    __tablename__ = "document_chat_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"), index=True)
    role: Mapped[str] = mapped_column(String(16))
    content: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class DocumentQuiz(Base):
    """Generated practice set for one document. Questions and attempts live in JSON."""

    __tablename__ = "document_quizzes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"), unique=True, index=True)
    model: Mapped[str] = mapped_column(String(120), default="")
    topics: Mapped[list] = mapped_column(JSON, default=list)
    questions: Mapped[list] = mapped_column(JSON, default=list)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
