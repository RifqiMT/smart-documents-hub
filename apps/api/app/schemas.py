"""Public request and response models for the Smart Documents Hub HTTP API.

Field names and meanings match docs/VARIABLES.md. Descriptions appear in OpenAPI.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, EmailStr, Field

from .models import DocumentCategory, DocumentKind, JobStatus, JobType


class TokenResponse(BaseModel):
    """JWT issued at register or login."""

    access_token: str = Field(description="HS256 JWT. Send as Authorization: Bearer. Subject is User.id.")
    token_type: str = Field(default="bearer", description="Always bearer.")


class UserCreate(BaseModel):
    """Registration payload."""

    email: EmailStr = Field(description="Login email. Stored lowercase. Must be unique.")
    password: str = Field(min_length=8, description="Password, minimum eight characters. Stored as a bcrypt hash only.")
    name: str = Field(min_length=1, max_length=120, description="Display name shown in the workspace chrome.")


class UserLogin(BaseModel):
    """Login payload."""

    email: EmailStr = Field(description="Login email.")
    password: str = Field(description="Password in clear text on the wire (use TLS in production).")


class UserProfileUpdate(BaseModel):
    """Change the display name shown in the workspace chrome."""

    name: str = Field(min_length=1, max_length=120, description="Display name shown in the workspace chrome.")


class PasswordChange(BaseModel):
    """Replace the sign-in password. Requires the current password."""

    current_password: str = Field(min_length=1, description="Current password.")
    new_password: str = Field(min_length=8, description="New password, minimum eight characters. Stored as a bcrypt hash only.")


class UserOut(BaseModel):
    """Authenticated operator profile. Never includes the password hash or Groq key."""

    id: str = Field(description="Operator UUID.")
    email: EmailStr = Field(description="Login email.")
    name: str = Field(description="Display name.")
    created_at: datetime = Field(description="Account created timestamp.")
    groq_configured: bool = Field(
        default=False,
        description="True when an encrypted Groq API key is stored for this operator.",
    )

    model_config = {"from_attributes": True}


class DocumentOut(BaseModel):
    """Library item: an original upload or a convert/merge output."""

    id: str = Field(description="Document UUID.")
    filename: str = Field(description="Stored display name.")
    original_filename: str = Field(description="Name used when downloading.")
    mime_type: str = Field(description="MIME type of the stored bytes.")
    extension: str = Field(description="Lowercase suffix including the dot, for example .pdf.")
    size_bytes: int = Field(description="Byte length of the stored object.")
    kind: DocumentKind = Field(description="Role in the pipeline: original, pdf, merged_pdf, ocr_source, or converted.")
    page_count: Optional[int] = Field(default=None, description="PDF page count when known.")
    created_at: datetime = Field(description="Row created timestamp.")
    has_ocr: bool = Field(default=False, description="True when an OcrResult exists for this document.")
    ocr_category: Optional[str] = Field(
        default=None,
        description="Heuristic document type from OCR (DocumentCategory value), null until OCR has run.",
    )

    model_config = {"from_attributes": True}


class DocumentTextOut(BaseModel):
    """Native text extracted from the stored file for in-app preview. Does not run OCR."""

    document_id: str = Field(description="Document UUID.")
    text: str = Field(description="Extracted plain text, empty when the format has no native text.")
    available: bool = Field(description="True when at least one character of native text was extracted.")


class BulkDeleteRequest(BaseModel):
    """Soft-delete one or more owned documents from the library."""

    document_ids: List[str] = Field(min_length=1, description="Owned document UUIDs to soft-delete.")


class BulkDeleteOut(BaseModel):
    """How many documents were removed."""

    deleted: int = Field(description="Number of documents soft-deleted.")


class ConvertRequest(BaseModel):
    """Enqueue a convert job."""

    document_ids: List[str] = Field(min_length=1, description="Owned document UUIDs to convert. Order is preserved.")
    filename: Optional[str] = Field(default=None, description="Optional output file name.")
    target: Optional[str] = Field(
        default="pdf",
        description="Export format: pdf, docx, txt, rtf, html, xlsx, pptx, png, or jpeg (aliases such as jpg are accepted).",
    )


class MergeRequest(BaseModel):
    """Enqueue a merge job. Packet order is document_ids order."""

    document_ids: List[str] = Field(min_length=2, description="At least two owned document UUIDs, in packet order.")
    filename: Optional[str] = Field(default=None, description="Optional output PDF name.")


class OcrRequest(BaseModel):
    """Enqueue an OCR and classification job."""

    document_id: str = Field(description="Owned document UUID to read.")
    convert_if_needed: bool = Field(
        default=True,
        description="Accepted and stored on job meta. The OCR pipeline always converts non-PDF/non-image sources; this flag is not currently read by the worker.",
    )


class JobOut(BaseModel):
    """Persisted convert, merge, or OCR job."""

    id: str = Field(description="Job UUID.")
    type: JobType = Field(description="convert, merge, or ocr.")
    status: JobStatus = Field(description="queued, processing, completed, or failed.")
    input_document_ids: List[str] = Field(description="Documents consumed, in order.")
    output_document_id: Optional[str] = Field(
        default=None,
        description="Output document UUID for convert/merge. Null for OCR.",
    )
    ocr_result_id: Optional[str] = Field(
        default=None,
        description="OcrResult UUID when the job completed with classification (OCR, or convert/merge output).",
    )
    error_message: Optional[str] = Field(default=None, description="Failure reason when status is failed.")
    meta: Dict[str, Any] = Field(
        default_factory=dict,
        description="Job extras: target, page_count, provider, category, output_filename, and similar.",
    )
    duration_ms: Optional[int] = Field(
        default=None,
        description="Processing time in milliseconds when started_at and completed_at are both set.",
    )
    created_at: datetime = Field(description="When the job was enqueued.")
    started_at: Optional[datetime] = Field(default=None, description="When processing began.")
    completed_at: Optional[datetime] = Field(default=None, description="When processing ended (success or failure).")

    model_config = {"from_attributes": True}


class OcrResultOut(BaseModel):
    """OCR row plus a freshly polished extraction payload."""

    id: str = Field(description="OCR result UUID.")
    document_id: str = Field(description="Document that was read.")
    job_id: Optional[str] = Field(default=None, description="Job that produced this result.")
    raw_text: str = Field(description="Cleaned recognized text used for classification and JSON.")
    language: str = Field(description="Detected language code, for example en, or und if unknown.")
    confidence: float = Field(description="Engine OCR confidence from 0 to 1.")
    word_count: int = Field(description="Whitespace-separated token count of cleaned text.")
    char_count: int = Field(description="Character length of cleaned text.")
    page_count: int = Field(description="Pages actually read.")
    category: DocumentCategory = Field(description="Heuristic document type.")
    category_confidence: float = Field(description="Dominance of the winning category, 0 to 1.")
    category_scores: Dict[str, float] = Field(description="Normalized score mix across categories that scored.")
    fields: Dict[str, Any] = Field(description="Machine-key labeled fields after polish (invoice_number, total, …).")
    entities: List[Dict[str, Any]] = Field(description="Typed spans: email, phone, date, amount, iban, url.")
    extracted: Dict[str, Any] = Field(
        default_factory=dict,
        description="Operator-facing smartdocs.extraction.v2 JSON (information, unlabeled, recognized_text, file, …).",
    )
    completeness: float = Field(
        description="Token coverage of captured structure versus recognized text, 0 to 1. Empty text is 0.",
    )
    created_at: datetime = Field(description="When the OCR row was stored.")

    model_config = {"from_attributes": True}


class CategoryStat(BaseModel):
    """Per-category aggregates on the statistics overview."""

    category: str = Field(description="DocumentCategory value, for example invoice.")
    count: int = Field(description="OCR rows in this category.")
    avg_confidence: float = Field(description="Mean engine OCR confidence in the category.")
    avg_completeness: float = Field(description="Mean completeness in the category.")
    avg_word_count: float = Field(description="Mean word count in the category.")


class TimelinePoint(BaseModel):
    """One UTC day in the rolling 14-day activity window."""

    date: str = Field(description="ISO calendar date YYYY-MM-DD.")
    uploads: int = Field(description="Documents created that day.")
    conversions: int = Field(description="Convert jobs created that day.")
    merges: int = Field(description="Merge jobs created that day.")
    ocr_jobs: int = Field(description="OCR jobs created that day.")


class JobStats(BaseModel):
    """Convert, merge, and OCR job volume with success and timing."""

    total: int = Field(description="All jobs in the workspace.")
    convert: int = Field(description="Jobs of type convert.")
    merge: int = Field(description="Jobs of type merge.")
    ocr: int = Field(description="Jobs of type ocr.")
    completed: int = Field(description="Jobs with status completed.")
    failed: int = Field(description="Jobs with status failed.")
    queued: int = Field(description="Jobs with status queued.")
    processing: int = Field(description="Jobs with status processing.")
    success_rate: float = Field(description="completed / (completed + failed), or 0 when none finished.")
    avg_convert_ms: float = Field(description="Mean duration for completed convert jobs with timing.")
    avg_merge_ms: float = Field(description="Mean duration for completed merge jobs with timing.")
    avg_ocr_ms: float = Field(description="Mean duration for completed OCR jobs with timing.")


class LibraryStats(BaseModel):
    """Library composition beyond raw file counts."""

    with_ocr: int = Field(description="Documents that have a stored OCR result.")
    ocr_coverage: float = Field(description="with_ocr / total_documents, or 0 when empty.")
    avg_size_bytes: float = Field(description="Mean document size_bytes.")
    total_pages: int = Field(description="Sum of OCR page_count plus page_count on non-OCR documents.")
    kinds: Dict[str, int] = Field(description="Histogram of DocumentKind values.")


class OcrVolumeStats(BaseModel):
    """Aggregate text volume from OCR results."""

    total_words: int = Field(description="Sum of OcrResult.word_count.")
    total_chars: int = Field(description="Sum of OcrResult.char_count.")
    avg_words: float = Field(description="Mean word_count per OCR result.")
    avg_pages: float = Field(description="Mean page_count per OCR result.")
    avg_category_confidence: float = Field(description="Mean category_confidence across OCR results.")


class EngagementStats(BaseModel):
    """Language-model features used on documents in this workspace."""

    documents_with_brief: int = Field(description="Documents with a stored brief (DocumentInsight).")
    documents_with_chat: int = Field(description="Distinct documents with at least one Q&A message.")
    documents_with_quiz: int = Field(description="Documents with a generated practice set.")
    chat_messages: int = Field(description="Total Q&A messages across all documents.")


class EntityTypeStat(BaseModel):
    """How often an entity type appears across OCR extractions."""

    type: str = Field(description="Entity type, for example amount or email.")
    count: int = Field(description="Occurrences summed across all OCR results.")


class StatsScopeCounts(BaseModel):
    """Document counts available for each statistics scope toggle."""

    existing: int = Field(description="Active documents (not soft-deleted).")
    deleted: int = Field(
        description="Soft-deleted documents plus hard-removed document ids still referenced by jobs.",
    )
    all: int = Field(description="existing + deleted (including orphan references).")


class StatsOverview(BaseModel):
    """Workspace-scoped operational metrics for the authenticated operator."""

    scope: str = Field(description="Active filter: existing, deleted, or all.")
    scope_counts: StatsScopeCounts = Field(description="Document counts for each scope option.")
    total_documents: int = Field(description="Count of document rows in the active scope.")
    total_pdfs: int = Field(description="Documents whose extension is .pdf or whose MIME type ends with pdf.")
    total_ocr_jobs: int = Field(description="Jobs of type ocr in the active scope.")
    total_storage_bytes: int = Field(description="Sum of document size_bytes.")
    avg_ocr_confidence: float = Field(description="Mean OcrResult.confidence, or 0 if none.")
    avg_completeness: float = Field(description="Mean OcrResult.completeness, or 0 if none.")
    avg_processing_ms: float = Field(description="Mean Job.duration_ms among jobs that have a duration.")
    languages: Dict[str, int] = Field(description="Histogram of OCR language codes.")
    file_types: Dict[str, int] = Field(description="Histogram of document extensions.")
    categories: List[CategoryStat] = Field(description="Per-category volume and quality, largest first.")
    timeline: List[TimelinePoint] = Field(description="Fourteen UTC days, zero-filled.")
    top_fields: List[Dict[str, Any]] = Field(description="Top twelve machine field keys by occurrence, each {field, count}.")
    confidence_buckets: Dict[str, int] = Field(
        description="OCR confidence mix: high (>=0.8), medium (>=0.5), low (otherwise).",
    )
    jobs: JobStats = Field(description="Job pipeline volume, success, and timing by type.")
    library: LibraryStats = Field(description="Library composition and OCR coverage.")
    ocr_volume: OcrVolumeStats = Field(description="Extracted text volume from OCR.")
    engagement: EngagementStats = Field(description="Brief, Q&A, and practice adoption.")
    top_entity_types: List[EntityTypeStat] = Field(
        description="Top ten entity types by occurrence across OCR results.",
    )


class GroqSettingsIn(BaseModel):
    """Save or update language-model settings. api_key is required if none is stored yet."""

    api_key: Optional[str] = Field(default=None, description="Groq API key. Validated live, then stored encrypted. Never returned.")
    model: Optional[str] = Field(default=None, description="Groq model id, for example openai/gpt-oss-120b.")


class GroqModelOption(BaseModel):
    """One selectable language model."""

    id: str = Field(description="Groq model id.")
    label: str = Field(description="Friendly name shown in Settings.")
    note: str = Field(default="", description="Short guidance, for example Faster replies.")


class GroqSettingsOut(BaseModel):
    """Language-model settings. The raw key is never included."""

    configured: bool = Field(description="True when an encrypted Groq key is stored.")
    hint: Optional[str] = Field(default=None, description="Masked key reminder (first 4 … last 4) or 'saved'.")
    model: str = Field(description="Currently selected model id.")
    models: List[str] = Field(description="Allowed model ids.")
    choices: List[GroqModelOption] = Field(default_factory=list, description="Models with labels and notes for the Settings UI.")


class DocumentSummaryOut(BaseModel):
    """Stored file brief for one document."""

    document_id: str = Field(description="Document UUID.")
    summary: str = Field(description="Operations-desk brief (UI: brief). Grounded in the file.")
    model: str = Field(description="Groq model that wrote the brief.")
    updated_at: Optional[datetime] = Field(default=None, description="Last brief write.")


class AskRequest(BaseModel):
    """Question about one imported document."""

    question: str = Field(min_length=1, max_length=4000, description="Operator question, 1 to 4000 characters.")


class ChatMessageOut(BaseModel):
    """One turn in a document Q&A thread."""

    id: str = Field(description="Message UUID.")
    role: str = Field(description="user or assistant.")
    content: str = Field(description="Question or answer body.")
    created_at: datetime = Field(description="When the message was stored.")

    model_config = {"from_attributes": True}


class AskResponse(BaseModel):
    """Answer plus the refreshed thread."""

    answer: str = Field(description="Latest assistant reply. Uses only the document; otherwise states that the file does not say.")
    model: str = Field(description="Model id used for this completion.")
    messages: List[ChatMessageOut] = Field(description="Thread after this turn, oldest first, up to 50 messages.")


class QuizGenerateRequest(BaseModel):
    """Generate or replace a practice set from one imported file."""

    count: int = Field(default=8, ge=4, le=16, description="Number of questions to generate, 4 to 16. Default 8.")
    focus_topics: Optional[List[str]] = Field(
        default=None,
        description="Optional topic names to emphasize, typically weak topics from a prior set.",
    )


class QuizAnswerRequest(BaseModel):
    """One practice answer for a generated question."""

    question_id: str = Field(min_length=1, description="Question UUID from the current practice set.")
    answer: str = Field(min_length=1, max_length=2000, description="Chosen option text or short written answer.")


class QuizQuestionOut(BaseModel):
    """One practice question. Correct answer and explanation are null until the operator has answered it."""

    id: str = Field(description="Question UUID.")
    kind: str = Field(description="multiple_choice or short_answer.")
    prompt: str = Field(description="Question text grounded in the file.")
    choices: List[str] = Field(default_factory=list, description="Answer options when kind is multiple_choice.")
    topic: str = Field(description="Topic this question tests.")
    times_attempted: int = Field(description="How many times this question has been answered.")
    times_correct: int = Field(description="How many of those attempts were correct.")
    last_correct: Optional[bool] = Field(default=None, description="Whether the latest attempt was correct.")
    last_answer: Optional[str] = Field(default=None, description="Text of the latest attempt.")
    revealed: bool = Field(description="True after at least one attempt; then answer and explanation are included.")
    answer: Optional[str] = Field(default=None, description="Correct answer. Null until revealed.")
    explanation: Optional[str] = Field(default=None, description="Why the answer is correct, from the file. Null until revealed.")


class QuizTopicMasteryOut(BaseModel):
    """Mastery for one topic in the current practice set."""

    topic: str = Field(description="Topic name.")
    score: float = Field(description="Share of questions in this topic whose latest attempt is correct, 0 to 1.")
    attempts: int = Field(description="Questions in this topic that have been answered at least once.")
    correct: int = Field(description="Questions in this topic whose latest attempt is correct.")
    total: int = Field(description="Questions in this topic.")
    mastered: bool = Field(description="True when attempts > 0 and score >= 0.8.")


class QuizMasteryOut(BaseModel):
    """Progress across the current practice set."""

    answered: int = Field(description="Questions with at least one attempt.")
    total: int = Field(description="Questions in the set.")
    correct_last: int = Field(description="Questions whose latest attempt is correct.")
    overall: float = Field(description="correct_last / answered, or 0 if none answered.")
    by_topic: List[QuizTopicMasteryOut] = Field(description="Per-topic scores.")
    weak_topics: List[str] = Field(description="Topics not yet mastered (unanswered or score < 0.8).")
    complete: bool = Field(description="True when every question has been answered at least once.")


class DocumentQuizOut(BaseModel):
    """Practice set for one document, with answers hidden until attempted."""

    document_id: str = Field(description="Document UUID.")
    model: str = Field(description="Groq model that wrote the questions.")
    topics: List[str] = Field(description="Topics covered by this set.")
    questions: List[QuizQuestionOut] = Field(description="Practice questions in display order.")
    mastery: QuizMasteryOut = Field(description="Current mastery from stored attempts.")
    updated_at: Optional[datetime] = Field(default=None, description="Last generate, answer, or reset.")
