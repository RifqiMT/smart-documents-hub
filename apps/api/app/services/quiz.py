"""Build, grade, and serialize grounded practice questions for one imported file."""

from __future__ import annotations

import json
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence, Tuple

MIN_QUESTIONS = 4
MAX_QUESTIONS = 16
DEFAULT_QUESTION_COUNT = 8
MASTERY_THRESHOLD = 0.8

_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.IGNORECASE)
_PUNCT = re.compile(r"[^\w\s]")
_SPACE = re.compile(r"\s+")
_ARTICLES = re.compile(r"\b(a|an|the)\b")


class QuizParseError(ValueError):
    """The language model returned questions that could not be used."""


def parse_quiz_completion(raw: str, count: int = DEFAULT_QUESTION_COUNT) -> Tuple[List[str], List[dict]]:
    """Parse a Groq completion into topics and stored question rows."""
    count = min(max(count, MIN_QUESTIONS), MAX_QUESTIONS)
    payload = _load_json(raw)
    topics = _string_list(payload.get("topics"))
    items = payload.get("questions")
    if not isinstance(items, list) or not items:
        raise QuizParseError("The model did not return any practice questions.")
    questions: List[dict] = []
    seen_prompts: set[str] = set()
    for item in items:
        if not isinstance(item, dict):
            continue
        question = _normalize_question(item)
        if question is None:
            continue
        key = _fold(question["prompt"])
        if key in seen_prompts:
            continue
        seen_prompts.add(key)
        questions.append(question)
        if len(questions) >= count:
            break
    if len(questions) < MIN_QUESTIONS:
        raise QuizParseError("The model returned too few usable questions. Try generating again.")
    if not topics:
        topics = _unique([item["topic"] for item in questions if item.get("topic")])
    return topics, questions


def apply_answer(questions: List[dict], question_id: str, given: str) -> Tuple[List[dict], dict]:
    """Append an attempt to the matching question. Returns updated list and the graded question."""
    given_text = (given or "").strip()
    if not given_text:
        raise ValueError("Enter an answer")
    for index, item in enumerate(questions):
        if item.get("id") != question_id:
            continue
        correct = grade_answer(item, given_text)
        attempt = {
            "given": given_text,
            "correct": correct,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        attempts = list(item.get("attempts") or [])
        attempts.append(attempt)
        updated = {**item, "attempts": attempts}
        next_questions = list(questions)
        next_questions[index] = updated
        return next_questions, updated
    raise KeyError(question_id)


def grade_answer(question: dict, given: str) -> bool:
    """Lenient match against the stored answer (choice text or short phrase)."""
    expected = str(question.get("answer") or "").strip()
    kind = str(question.get("kind") or "short_answer")
    choices = [str(choice) for choice in (question.get("choices") or []) if str(choice).strip()]
    given_fold = _fold(given)
    if not given_fold or not expected:
        return False
    if kind == "multiple_choice":
        return _grade_multiple_choice(expected, given, given_fold, choices)
    return _grade_short_answer(expected, given_fold)


def public_question(question: dict) -> dict:
    """API view of one question. Correct answer and explanation stay hidden until attempted."""
    attempts = list(question.get("attempts") or [])
    times_attempted = len(attempts)
    times_correct = sum(1 for item in attempts if item.get("correct"))
    last = attempts[-1] if attempts else None
    revealed = times_attempted > 0
    payload = {
        "id": question.get("id"),
        "kind": question.get("kind"),
        "prompt": question.get("prompt"),
        "choices": question.get("choices") or [],
        "topic": question.get("topic") or "",
        "times_attempted": times_attempted,
        "times_correct": times_correct,
        "last_correct": None if last is None else bool(last.get("correct")),
        "last_answer": None if last is None else last.get("given"),
        "revealed": revealed,
        "answer": question.get("answer") if revealed else None,
        "explanation": question.get("explanation") if revealed else None,
    }
    return payload


def compute_mastery(questions: Sequence[dict], topics: Sequence[str]) -> dict:
    """Topic and overall mastery from stored attempts. Score is last-attempt accuracy."""
    public = [public_question(item) for item in questions]
    answered = [item for item in public if item["times_attempted"] > 0]
    correct_last = sum(1 for item in answered if item["last_correct"])
    topic_names = _unique(list(topics) + [item.get("topic") or "" for item in public])
    by_topic = []
    for name in topic_names:
        if not name:
            continue
        rows = [item for item in public if item.get("topic") == name]
        tried = [item for item in rows if item["times_attempted"] > 0]
        correct = sum(1 for item in tried if item["last_correct"])
        score = (correct / len(tried)) if tried else 0.0
        by_topic.append(
            {
                "topic": name,
                "score": round(score, 4),
                "attempts": len(tried),
                "correct": correct,
                "total": len(rows),
                "mastered": bool(tried) and score >= MASTERY_THRESHOLD,
            }
        )
    overall = (correct_last / len(answered)) if answered else 0.0
    weak = [item["topic"] for item in by_topic if item["attempts"] == 0 or not item["mastered"]]
    return {
        "answered": len(answered),
        "total": len(public),
        "correct_last": correct_last,
        "overall": round(overall, 4),
        "by_topic": by_topic,
        "weak_topics": weak,
        "complete": bool(public) and len(answered) == len(public),
    }


def reset_attempts(questions: List[dict]) -> List[dict]:
    return [{**item, "attempts": []} for item in questions]


def _normalize_question(item: dict) -> Optional[dict]:
    prompt = str(item.get("prompt") or item.get("question") or "").strip()
    if len(prompt) < 8:
        return None
    kind_raw = str(item.get("kind") or item.get("type") or "short_answer").strip().lower()
    if kind_raw in {"mc", "multiple", "multiple-choice", "multiple_choice", "choice"}:
        kind = "multiple_choice"
    else:
        kind = "short_answer"
    topic = str(item.get("topic") or item.get("subject") or "Main points").strip() or "Main points"
    explanation = str(item.get("explanation") or item.get("rationale") or "").strip()
    choices = _string_list(item.get("choices") or item.get("options"))
    answer = str(item.get("answer") or item.get("correct_answer") or "").strip()
    if kind == "multiple_choice":
        if len(choices) < 2:
            return None
        choices = choices[:4]
        answer = _resolve_choice_answer(answer, choices)
        if not answer:
            return None
        if len(choices) < 4:
            # Keep shorter lists if the file only supports them; still require a match.
            pass
    elif not answer:
        return None
    return {
        "id": str(uuid.uuid4()),
        "kind": kind,
        "prompt": prompt,
        "choices": choices if kind == "multiple_choice" else [],
        "answer": answer,
        "explanation": explanation or f"The file supports this answer: {answer}",
        "topic": topic[:120],
        "attempts": [],
    }


def _resolve_choice_answer(answer: str, choices: List[str]) -> str:
    if not answer:
        return ""
    folded = _fold(answer)
    for choice in choices:
        if _fold(choice) == folded:
            return choice
    letter = re.match(r"^([a-d])(?:[\).:]|\s|$)", folded)
    if letter:
        index = ord(letter.group(1)) - ord("a")
        if 0 <= index < len(choices):
            return choices[index]
    digits = re.match(r"^(\d+)$", folded)
    if digits:
        index = int(digits.group(1))
        if 1 <= index <= len(choices):
            return choices[index - 1]
        if 0 <= index < len(choices):
            return choices[index]
    for choice in choices:
        if folded in _fold(choice) or _fold(choice) in folded:
            return choice
    return ""


def _grade_multiple_choice(expected: str, given: str, given_fold: str, choices: List[str]) -> bool:
    resolved = _resolve_choice_answer(given, choices) or given
    return _fold(resolved) == _fold(expected) or given_fold == _fold(expected)


def _grade_short_answer(expected: str, given_fold: str) -> bool:
    expected_fold = _fold(expected)
    if given_fold == expected_fold:
        return True
    if len(expected_fold) >= 3 and (expected_fold in given_fold or given_fold in expected_fold):
        shorter = min(len(expected_fold), len(given_fold))
        longer = max(len(expected_fold), len(given_fold))
        if shorter / longer >= 0.5:
            return True
    expected_tokens = set(expected_fold.split())
    given_tokens = set(given_fold.split())
    if not expected_tokens or not given_tokens:
        return False
    overlap = expected_tokens & given_tokens
    return len(overlap) / len(expected_tokens) >= 0.7 and len(overlap) >= 1


def _load_json(raw: str) -> Dict[str, Any]:
    text = _FENCE.sub("", (raw or "").strip()).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise QuizParseError("The model did not return JSON questions.")
    blob = text[start : end + 1]
    try:
        payload = json.loads(blob)
    except json.JSONDecodeError as exc:
        raise QuizParseError("The model returned invalid JSON for the practice set.") from exc
    if not isinstance(payload, dict):
        raise QuizParseError("The model did not return a question object.")
    return payload


def _string_list(value: Any) -> List[str]:
    if not isinstance(value, list):
        return []
    items = []
    seen = set()
    for item in value:
        text = str(item).strip()
        key = _fold(text)
        if not text or key in seen:
            continue
        seen.add(key)
        items.append(text)
    return items


def _unique(values: Sequence[str]) -> List[str]:
    items = []
    seen = set()
    for value in values:
        text = str(value).strip()
        key = _fold(text)
        if not text or key in seen:
            continue
        seen.add(key)
        items.append(text)
    return items


def _fold(value: str) -> str:
    text = _ARTICLES.sub(" ", _PUNCT.sub(" ", (value or "").lower()))
    return _SPACE.sub(" ", text).strip()
