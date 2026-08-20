"""Optional Groq settings, file briefs, grounded per-document Q&A, and practice questions."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Optional, Tuple

from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy.orm.attributes import flag_modified
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Document, DocumentChatMessage, DocumentInsight, DocumentQuiz, OcrResult, User
from ..schemas import (
    AskRequest,
    AskResponse,
    ChatMessageOut,
    DocumentQuizOut,
    DocumentSummaryOut,
    GroqSettingsIn,
    GroqSettingsOut,
    QuizAnswerRequest,
    QuizGenerateRequest,
    QuizMasteryOut,
    QuizQuestionOut,
    QuizTopicMasteryOut,
)
from ..security import get_current_user
from ..services.document_text import document_plain_text
from ..services.groq import (
    DEFAULT_GROQ_MODEL,
    GROQ_MODEL_OPTIONS,
    GROQ_MODELS,
    GroqError,
    chat_completion,
    resolve_model,
    validate_api_key,
)
from ..services.quiz import (
    DEFAULT_QUESTION_COUNT,
    QuizParseError,
    apply_answer,
    compute_mastery,
    parse_quiz_completion,
    public_question,
    reset_attempts,
)
from ..services.secrets import decrypt_secret, encrypt_secret, key_hint

router = APIRouter(tags=["llm"])


@router.get("/settings/groq", response_model=GroqSettingsOut)
def get_groq_settings(user: User = Depends(get_current_user)):
    """Return whether a Groq key is stored (hint only), plus the selected model and choices."""
    configured = bool(user.groq_api_key_encrypted)
    hint = None
    if configured:
        try:
            hint = key_hint(decrypt_secret(user.groq_api_key_encrypted or ""))
        except ValueError:
            hint = "saved"
    return GroqSettingsOut(
        configured=configured,
        hint=hint,
        model=resolve_model(user.groq_model or DEFAULT_GROQ_MODEL),
        models=GROQ_MODELS,
        choices=GROQ_MODEL_OPTIONS,
    )


@router.put("/settings/groq", response_model=GroqSettingsOut)
def save_groq_settings(
    payload: GroqSettingsIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Validate and encrypt a Groq API key, and/or update the selected model."""
    if payload.model:
        user.groq_model = resolve_model(payload.model.strip())
    key = (payload.api_key or "").strip()
    if key:
        try:
            validate_api_key(key)
        except GroqError as exc:
            raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
        user.groq_api_key_encrypted = encrypt_secret(key)
    elif not user.groq_api_key_encrypted:
        raise HTTPException(status_code=400, detail="Enter a Groq API key")
    db.add(user)
    db.commit()
    db.refresh(user)
    return get_groq_settings(user)


@router.delete("/settings/groq", response_model=GroqSettingsOut)
def clear_groq_settings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.groq_api_key_encrypted = None
    db.add(user)
    db.commit()
    db.refresh(user)
    return get_groq_settings(user)


@router.get("/documents/{document_id}/summary", response_model=DocumentSummaryOut)
def get_summary(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    doc = _owned_document(db, user.id, document_id)
    row = (
        db.query(DocumentInsight)
        .filter(DocumentInsight.document_id == doc.id, DocumentInsight.user_id == user.id)
        .one_or_none()
    )
    if row is None or not row.summary:
        raise HTTPException(status_code=404, detail="No summary yet")
    return DocumentSummaryOut(
        document_id=doc.id,
        summary=row.summary,
        model=row.model,
        updated_at=row.updated_at,
    )


@router.post("/documents/{document_id}/summary", response_model=DocumentSummaryOut)
def create_summary(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Write or replace a grounded file brief. Requires a Groq key and readable text."""
    doc = _owned_document(db, user.id, document_id)
    api_key, model = _require_key(user)
    text = _document_context(db, doc)
    try:
        summary = chat_completion(
            api_key,
            [
                {
                    "role": "system",
                    "content": (
                        "You write a file brief for an operations desk. "
                        "Use this layout, with no # markdown headings:\n\n"
                        "Brief\n"
                        "One or two short paragraphs in plain English. Say what the file is and what it is for.\n\n"
                        "Key facts\n"
                        "- Parties: ...\n"
                        "- Dates: ...\n"
                        "- Amounts: ...\n"
                        "- Obligations: ...\n"
                        "- Contacts: ...\n\n"
                        "Use hyphen bullets. Only include a bullet the document supports. "
                        "If a fact is missing, omit it rather than guessing. "
                        "Do not mention that you are a model."
                    ),
                },
                {
                    "role": "user",
                    "content": f"Write a brief of this file named {doc.original_filename}:\n\n{text}",
                },
            ],
            model=model,
        )
    except GroqError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    row = (
        db.query(DocumentInsight)
        .filter(DocumentInsight.document_id == doc.id, DocumentInsight.user_id == user.id)
        .one_or_none()
    )
    if row is None:
        row = DocumentInsight(user_id=user.id, document_id=doc.id, summary=summary, model=model)
        db.add(row)
    else:
        row.summary = summary
        row.model = model
        row.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    return DocumentSummaryOut(
        document_id=doc.id,
        summary=row.summary,
        model=row.model,
        updated_at=row.updated_at,
    )


@router.get("/documents/{document_id}/chat", response_model=List[ChatMessageOut])
def list_chat(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    doc = _owned_document(db, user.id, document_id)
    rows = (
        db.query(DocumentChatMessage)
        .filter(DocumentChatMessage.document_id == doc.id, DocumentChatMessage.user_id == user.id)
        .order_by(DocumentChatMessage.created_at.asc())
        .limit(50)
        .all()
    )
    return rows


@router.post("/documents/{document_id}/chat", response_model=AskResponse)
def ask_document(
    document_id: str,
    payload: AskRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Answer a question about one document using only its text. Persists the thread."""
    doc = _owned_document(db, user.id, document_id)
    api_key, model = _require_key(user)
    question = payload.question.strip()
    text = _document_context(db, doc)
    history = (
        db.query(DocumentChatMessage)
        .filter(DocumentChatMessage.document_id == doc.id, DocumentChatMessage.user_id == user.id)
        .order_by(DocumentChatMessage.created_at.asc())
        .limit(20)
        .all()
    )
    messages = [
        {
            "role": "system",
            "content": (
                "You answer questions about one imported document. "
                "Lead with the direct answer, then add a short supporting detail if needed. "
                "Use hyphen bullets when listing people, dates, amounts, or obligations. "
                "Use only the document. If the answer is not there, write: The file does not say. "
                "Do not mention that you are a model."
            ),
        },
        {"role": "user", "content": f"Document filename: {doc.original_filename}\n\n{text}"},
        {"role": "assistant", "content": "I have the document. Ask a question about it."},
    ]
    for item in history:
        messages.append({"role": item.role, "content": item.content})
    messages.append({"role": "user", "content": question})
    try:
        answer = chat_completion(api_key, messages, model=model)
    except GroqError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    user_msg = DocumentChatMessage(user_id=user.id, document_id=doc.id, role="user", content=question)
    assistant_msg = DocumentChatMessage(
        user_id=user.id, document_id=doc.id, role="assistant", content=answer
    )
    db.add(user_msg)
    db.add(assistant_msg)
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    rows = (
        db.query(DocumentChatMessage)
        .filter(DocumentChatMessage.document_id == doc.id, DocumentChatMessage.user_id == user.id)
        .order_by(DocumentChatMessage.created_at.asc())
        .limit(50)
        .all()
    )
    return AskResponse(answer=answer, model=model, messages=rows)


@router.get("/documents/{document_id}/quiz", response_model=DocumentQuizOut)
def get_quiz(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    doc = _owned_document(db, user.id, document_id)
    row = _quiz_row(db, user.id, doc.id)
    if row is None:
        raise HTTPException(status_code=404, detail="No practice questions yet")
    return _quiz_out(doc.id, row)


@router.post("/documents/{document_id}/quiz", response_model=DocumentQuizOut)
def create_quiz(
    document_id: str,
    payload: QuizGenerateRequest = Body(default=QuizGenerateRequest()),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Write or replace a practice set from the file. Requires a Groq key and readable text."""
    doc = _owned_document(db, user.id, document_id)
    api_key, model = _require_key(user)
    text = _document_context(db, doc)
    request = payload
    count = request.count or DEFAULT_QUESTION_COUNT
    focus = [item.strip() for item in (request.focus_topics or []) if item and item.strip()]
    focus_line = ""
    if focus:
        focus_line = (
            "Emphasize these topics the operator still needs to master: "
            + ", ".join(focus[:8])
            + ".\n"
        )
    try:
        raw = chat_completion(
            api_key,
            [
                {
                    "role": "system",
                    "content": (
                        "You write practice questions so an operator can master the topics in one imported file. "
                        "Return JSON only with this shape: "
                        '{"topics":["short topic"],"questions":[{"kind":"multiple_choice","prompt":"...","choices":["...","...","...","..."],"answer":"exact choice text","explanation":"why, from the file","topic":"one of the topics"}]} '
                        "You may also include short_answer questions (no choices; answer is a short phrase). "
                        "Use only facts the file supports. Do not invent people, dates, amounts, or rules. "
                        "Cover distinct topics. Wrong choices must be plausible but clearly wrong from the file. "
                        "Explanations must cite the file in one or two sentences. "
                        "Do not mention that you are a model."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        f"Create {count} practice questions from this file named {doc.original_filename}. "
                        f"Use at least {max(3, count - 2)} multiple_choice questions with exactly four choices. "
                        f"{focus_line}"
                        f"Document text:\n\n{text}"
                    ),
                },
            ],
            model=model,
            temperature=0.35,
            json_mode=True,
        )
        topics, questions = parse_quiz_completion(raw, count=count)
    except QuizParseError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except GroqError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    row = _quiz_row(db, user.id, doc.id)
    if row is None:
        row = DocumentQuiz(
            user_id=user.id,
            document_id=doc.id,
            model=model,
            topics=topics,
            questions=questions,
        )
        db.add(row)
    else:
        row.model = model
        row.topics = topics
        row.questions = questions
        flag_modified(row, "questions")
        flag_modified(row, "topics")
        row.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    return _quiz_out(doc.id, row)


@router.post("/documents/{document_id}/quiz/answers", response_model=DocumentQuizOut)
def answer_quiz(
    document_id: str,
    payload: QuizAnswerRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Grade one practice answer against the stored key. Does not call Groq."""
    doc = _owned_document(db, user.id, document_id)
    row = _quiz_row(db, user.id, doc.id)
    if row is None:
        raise HTTPException(status_code=404, detail="No practice questions yet")
    try:
        questions, _ = apply_answer(list(row.questions or []), payload.question_id, payload.answer)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except KeyError:
        raise HTTPException(status_code=404, detail="Question not found")
    row.questions = questions
    flag_modified(row, "questions")
    row.updated_at = datetime.now(timezone.utc)
    db.add(row)
    db.commit()
    db.refresh(row)
    return _quiz_out(doc.id, row)


@router.post("/documents/{document_id}/quiz/reset", response_model=DocumentQuizOut)
def reset_quiz(
    document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Clear attempts so the operator can practice the same questions again."""
    doc = _owned_document(db, user.id, document_id)
    row = _quiz_row(db, user.id, doc.id)
    if row is None:
        raise HTTPException(status_code=404, detail="No practice questions yet")
    row.questions = reset_attempts(list(row.questions or []))
    flag_modified(row, "questions")
    row.updated_at = datetime.now(timezone.utc)
    db.add(row)
    db.commit()
    db.refresh(row)
    return _quiz_out(doc.id, row)


def _quiz_row(db: Session, user_id: str, document_id: str) -> Optional[DocumentQuiz]:
    return (
        db.query(DocumentQuiz)
        .filter(DocumentQuiz.document_id == document_id, DocumentQuiz.user_id == user_id)
        .one_or_none()
    )


def _quiz_out(document_id: str, row: DocumentQuiz) -> DocumentQuizOut:
    questions = list(row.questions or [])
    topics = list(row.topics or [])
    mastery = compute_mastery(questions, topics)
    return DocumentQuizOut(
        document_id=document_id,
        model=row.model,
        topics=topics,
        questions=[QuizQuestionOut.model_validate(public_question(item)) for item in questions],
        mastery=QuizMasteryOut(
            answered=mastery["answered"],
            total=mastery["total"],
            correct_last=mastery["correct_last"],
            overall=mastery["overall"],
            by_topic=[QuizTopicMasteryOut.model_validate(item) for item in mastery["by_topic"]],
            weak_topics=mastery["weak_topics"],
            complete=mastery["complete"],
        ),
        updated_at=row.updated_at,
    )


def _require_key(user: User) -> Tuple[str, str]:
    if not user.groq_api_key_encrypted:
        raise HTTPException(
            status_code=400,
            detail="Add a language-model key in Settings before writing a brief, asking about a file, or generating practice questions.",
        )
    try:
        return decrypt_secret(user.groq_api_key_encrypted), resolve_model(user.groq_model)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


def _document_context(db: Session, doc: Document) -> str:
    ocr = db.query(OcrResult).filter(OcrResult.document_id == doc.id).one_or_none()
    text = document_plain_text(doc, ocr)
    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="This file has no readable text yet. Convert or merge it to PDF, run OCR, or upload a text-based original.",
        )
    extras = []
    if ocr:
        extras.append(f"Detected type: {ocr.category.value.replace('_', ' ')}")
        if ocr.fields:
            extras.append("Labeled fields: " + ", ".join(f"{k}={v}" for k, v in list(ocr.fields.items())[:20]))
    prefix = "\n".join(extras)
    return f"{prefix}\n\n{text}".strip()


def _owned_document(db: Session, user_id: str, document_id: str) -> Document:
    doc = db.get(Document, document_id)
    if doc is None or doc.user_id != user_id or doc.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc
