"""Groq Chat Completions client. Per-operator keys; retired Llama ids map to current Groq production models."""

from __future__ import annotations

from typing import Iterable, List, Optional

import httpx

GROQ_API = "https://api.groq.com/openai/v1"
DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"
GROQ_MODEL_OPTIONS = [
    {
        "id": "openai/gpt-oss-120b",
        "label": "GPT-OSS 120B",
        "note": "Careful reading of long files",
    },
    {
        "id": "openai/gpt-oss-20b",
        "label": "GPT-OSS 20B",
        "note": "Faster replies",
    },
    {
        "id": "qwen/qwen3.6-27b",
        "label": "Qwen 3.6 27B",
        "note": "Preview — dense files",
    },
]
GROQ_MODELS = [item["id"] for item in GROQ_MODEL_OPTIONS]
FALLBACK_MODELS = ["openai/gpt-oss-20b", "qwen/qwen3.6-27b"]
MODEL_ALIASES = {
    "llama-3.1-8b-instant": "openai/gpt-oss-20b",
    "llama-3.3-70b-versatile": "openai/gpt-oss-120b",
    "gemma2-9b-it": "openai/gpt-oss-20b",
    "meta-llama/llama-4-scout-17b-16e-instruct": "openai/gpt-oss-120b",
    "llama3-8b-8192": "openai/gpt-oss-20b",
    "llama3-70b-8192": "openai/gpt-oss-120b",
}


class GroqError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


def resolve_model(model: Optional[str]) -> str:
    raw = (model or "").strip() or DEFAULT_GROQ_MODEL
    return MODEL_ALIASES.get(raw, raw)


def validate_api_key(api_key: str) -> None:
    key = (api_key or "").strip()
    if not key:
        raise GroqError("Enter a Groq API key")
    try:
        response = httpx.get(
            f"{GROQ_API}/models",
            headers={"Authorization": f"Bearer {key}"},
            timeout=20.0,
        )
    except httpx.HTTPError as exc:
        raise GroqError(f"Could not reach Groq: {exc}") from exc
    if response.status_code in (401, 403):
        raise GroqError("Groq rejected this API key", 401)
    if response.status_code >= 400:
        raise GroqError(_error_message(response), response.status_code)


def chat_completion(
    api_key: str,
    messages: List[dict],
    model: str = DEFAULT_GROQ_MODEL,
    temperature: float = 0.2,
    json_mode: bool = False,
) -> str:
    key = (api_key or "").strip()
    chosen = resolve_model(model)
    last_error: Optional[GroqError] = None
    tried = set()
    for candidate in _candidates(chosen):
        if candidate in tried:
            continue
        tried.add(candidate)
        try:
            return _complete(key, messages, candidate, temperature, json_mode)
        except GroqError as exc:
            last_error = exc
            detail = str(exc).lower()
            if json_mode and ("json" in detail or "response_format" in detail):
                try:
                    return _complete(key, messages, candidate, temperature, False)
                except GroqError as inner:
                    last_error = inner
                    detail = str(inner).lower()
            if not _is_retryable_model_error(last_error, detail):
                raise last_error
    if last_error:
        raise last_error
    raise GroqError("Groq returned an empty response")


def _candidates(chosen: str) -> Iterable[str]:
    yield chosen
    for item in FALLBACK_MODELS:
        if item != chosen:
            yield item


def _is_retryable_model_error(exc: GroqError, detail: str) -> bool:
    if exc.status_code in (401, 403):
        return False
    return (
        "does not exist" in detail
        or "do not have access" in detail
        or "model" in detail
        or exc.status_code == 400
    )


def _complete(
    api_key: str, messages: List[dict], model: str, temperature: float, json_mode: bool = False
) -> str:
    body = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    try:
        response = httpx.post(
            f"{GROQ_API}/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=body,
            timeout=90.0,
        )
    except httpx.HTTPError as exc:
        raise GroqError(f"Could not reach Groq: {exc}") from exc
    if response.status_code in (401, 403):
        raise GroqError("Groq rejected this API key. Save a valid key in Settings.", 401)
    if response.status_code >= 400:
        raise GroqError(_error_message(response), response.status_code)
    payload = response.json()
    choices = payload.get("choices") or []
    if not choices:
        raise GroqError("Groq returned an empty response")
    content = ((choices[0].get("message") or {}).get("content") or "").strip()
    if not content:
        raise GroqError("Groq returned an empty response")
    return content


def _error_message(response: httpx.Response) -> str:
    try:
        payload = response.json()
        error = payload.get("error") or {}
        if isinstance(error, dict) and error.get("message"):
            return str(error["message"])
        if payload.get("message"):
            return str(payload["message"])
    except Exception:
        pass
    return f"Groq request failed ({response.status_code})"
