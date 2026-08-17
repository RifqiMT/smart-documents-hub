"""Groq Chat Completions client. Per-operator keys; fallback model llama-3.1-8b-instant on model errors."""

from __future__ import annotations

from typing import List

import httpx

GROQ_API = "https://api.groq.com/openai/v1"
DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile"
GROQ_MODEL_OPTIONS = [
    {
        "id": "llama-3.3-70b-versatile",
        "label": "Llama 3.3 70B",
        "note": "Careful reading of long files",
    },
    {
        "id": "llama-3.1-8b-instant",
        "label": "Llama 3.1 8B",
        "note": "Faster replies",
    },
    {
        "id": "meta-llama/llama-4-scout-17b-16e-instruct",
        "label": "Llama 4 Scout",
        "note": "Newer compact model",
    },
    {
        "id": "openai/gpt-oss-20b",
        "label": "GPT-OSS 20B",
        "note": "Open-weight alternative",
    },
    {
        "id": "gemma2-9b-it",
        "label": "Gemma 2 9B",
        "note": "Light and quick",
    },
]
GROQ_MODELS = [item["id"] for item in GROQ_MODEL_OPTIONS]
FALLBACK_MODEL = "llama-3.1-8b-instant"


class GroqError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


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
    chosen = (model or DEFAULT_GROQ_MODEL).strip() or DEFAULT_GROQ_MODEL
    try:
        return _complete(key, messages, chosen, temperature, json_mode)
    except GroqError as exc:
        detail = str(exc).lower()
        if json_mode and ("json" in detail or "response_format" in detail):
            return _complete(key, messages, chosen, temperature, False)
        if chosen != FALLBACK_MODEL and ("model" in detail or exc.status_code == 400):
            return _complete(key, messages, FALLBACK_MODEL, temperature, json_mode)
        raise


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
