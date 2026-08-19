from unittest.mock import Mock, patch

from fastapi import HTTPException

from app.models import User
from app.routers.llm import _require_key
from app.services.groq import GroqError, chat_completion, resolve_model, validate_api_key
from app.services.secrets import decrypt_secret, encrypt_secret, key_hint


def test_encrypt_decrypt_roundtrip():
    secret = "gsk_test_key_abcdefghijklmnop"
    encrypted = encrypt_secret(secret)
    assert encrypted != secret
    assert "gsk_" not in encrypted
    assert decrypt_secret(encrypted) == secret


def test_key_hint_hides_full_secret():
    secret = "gsk_live_abcdefghijklmnopqrstuvwxyz"
    hint = key_hint(secret)
    assert hint.startswith("gsk_")
    assert hint.endswith("wxyz")
    assert "…" in hint
    assert secret not in hint


def test_require_key_without_saved_key():
    user = User(email="a@example.com", name="A", hashed_password="x")
    user.groq_api_key_encrypted = None
    try:
        _require_key(user)
        assert False, "expected HTTPException"
    except HTTPException as exc:
        assert exc.status_code == 400
        assert "language-model key" in exc.detail


def test_validate_api_key_rejects_unauthorized():
    response = Mock()
    response.status_code = 401
    with patch("app.services.groq.httpx.get", return_value=response):
        try:
            validate_api_key("gsk_bad")
            assert False, "expected GroqError"
        except GroqError as exc:
            assert exc.status_code == 401
            assert "rejected" in str(exc).lower()


def test_retired_llama_ids_map_to_current_models():
    assert resolve_model("llama-3.1-8b-instant") == "openai/gpt-oss-20b"
    assert resolve_model("llama-3.3-70b-versatile") == "openai/gpt-oss-120b"
    assert resolve_model("") == "openai/gpt-oss-120b"


def test_chat_completion_falls_back_when_model_missing():
    missing = Mock()
    missing.status_code = 400
    missing.json.return_value = {
        "error": {"message": "The model `openai/gpt-oss-120b` does not exist or you do not have access to it."}
    }
    ok = Mock()
    ok.status_code = 200
    ok.json.return_value = {"choices": [{"message": {"content": "Brief of the file."}}]}
    with patch("app.services.groq.httpx.post", side_effect=[missing, ok]) as post:
        text = chat_completion("gsk_test", [{"role": "user", "content": "hi"}])
    assert text == "Brief of the file."
    assert post.call_args_list[0][1]["json"]["model"] == "openai/gpt-oss-120b"
    assert post.call_args_list[1][1]["json"]["model"] == "openai/gpt-oss-20b"


def test_chat_completion_returns_model_text():
    response = Mock()
    response.status_code = 200
    response.json.return_value = {
        "choices": [{"message": {"content": "This contract names Contoso Ltd as the buyer."}}]
    }
    with patch("app.services.groq.httpx.post", return_value=response):
        text = chat_completion("gsk_test", [{"role": "user", "content": "Summarize"}])
    assert "Contoso" in text


def test_summary_requires_saved_key():
    import uuid

    from fastapi.testclient import TestClient

    from app.main import app

    email = f"llm-{uuid.uuid4().hex[:8]}@example.com"
    with TestClient(app) as client:
        registered = client.post(
            "/auth/register",
            json={"email": email, "password": "testpass123", "name": "LLM Test"},
        )
        assert registered.status_code == 200, registered.text
        headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}
        uploaded = client.post(
            "/documents/upload",
            headers=headers,
            files=[
                (
                    "files",
                    (
                        "memo.txt",
                        b"Service agreement between Acme and Contoso dated 12 Mar 2026.",
                        "text/plain",
                    ),
                )
            ],
        )
        assert uploaded.status_code == 200, uploaded.text
        document_id = uploaded.json()[0]["id"]
        missing = client.post(f"/documents/{document_id}/summary", headers=headers)
        assert missing.status_code == 400
        assert "language-model key" in missing.json()["detail"]
        with patch("app.routers.llm.validate_api_key"), patch(
            "app.routers.llm.chat_completion",
            return_value="Acme and Contoso signed a service agreement on 12 Mar 2026.",
        ):
            saved = client.put(
                "/settings/groq",
                headers=headers,
                json={"api_key": "gsk_test_saved_key_value"},
            )
            assert saved.status_code == 200, saved.text
            assert saved.json()["configured"] is True
            assert "gsk_" in (saved.json()["hint"] or "")
            assert "test_saved_key_value" not in saved.json()["hint"]
            summary = client.post(f"/documents/{document_id}/summary", headers=headers)
            assert summary.status_code == 200, summary.text
            assert "Contoso" in summary.json()["summary"]
            asked = client.post(
                f"/documents/{document_id}/chat",
                headers=headers,
                json={"question": "Who are the parties?"},
            )
            assert asked.status_code == 200, asked.text
            assert asked.json()["answer"]
        client.delete("/settings/groq", headers=headers)
        client.delete(f"/documents/{document_id}", headers=headers)


QUIZ_JSON = """
{
  "topics": ["Parties", "Dates"],
  "questions": [
    {
      "kind": "multiple_choice",
      "prompt": "Who is the buyer named in this file?",
      "choices": ["Acme Ltd", "Contoso plc", "Northwind", "Fabrikam"],
      "answer": "Contoso plc",
      "explanation": "The memo names Contoso as the counterparty.",
      "topic": "Parties"
    },
    {
      "kind": "multiple_choice",
      "prompt": "What date does the file record?",
      "choices": ["1 Jan 2025", "12 Mar 2026", "30 Aug 2026", "4 Jul 2024"],
      "answer": "12 Mar 2026",
      "explanation": "The agreement is dated 12 Mar 2026.",
      "topic": "Dates"
    },
    {
      "kind": "short_answer",
      "prompt": "Name the seller in this agreement.",
      "answer": "Acme",
      "explanation": "Acme is named as the seller.",
      "topic": "Parties"
    },
    {
      "kind": "short_answer",
      "prompt": "What kind of agreement is this file?",
      "answer": "Service agreement",
      "explanation": "The opening line calls it a service agreement.",
      "topic": "Dates"
    }
  ]
}
"""


def test_quiz_requires_key_hides_answers_and_grades():
    import uuid

    from fastapi.testclient import TestClient

    from app.main import app

    email = f"quiz-{uuid.uuid4().hex[:8]}@example.com"
    with TestClient(app) as client:
        registered = client.post(
            "/auth/register",
            json={"email": email, "password": "testpass123", "name": "Quiz Test"},
        )
        assert registered.status_code == 200, registered.text
        headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}
        uploaded = client.post(
            "/documents/upload",
            headers=headers,
            files=[
                (
                    "files",
                    (
                        "memo.txt",
                        b"Service agreement between Acme and Contoso dated 12 Mar 2026.",
                        "text/plain",
                    ),
                )
            ],
        )
        assert uploaded.status_code == 200, uploaded.text
        document_id = uploaded.json()[0]["id"]
        missing = client.post(f"/documents/{document_id}/quiz", headers=headers, json={"count": 8})
        assert missing.status_code == 400
        assert "language-model key" in missing.json()["detail"]
        with patch("app.routers.llm.validate_api_key"), patch(
            "app.routers.llm.chat_completion",
            return_value=QUIZ_JSON,
        ):
            saved = client.put(
                "/settings/groq",
                headers=headers,
                json={"api_key": "gsk_test_saved_key_value"},
            )
            assert saved.status_code == 200, saved.text
            created = client.post(
                f"/documents/{document_id}/quiz",
                headers=headers,
                json={"count": 8},
            )
            assert created.status_code == 200, created.text
            body = created.json()
            assert len(body["questions"]) == 4
            first = body["questions"][0]
            assert first["answer"] is None
            assert first["explanation"] is None
            assert first["revealed"] is False
            answered = client.post(
                f"/documents/{document_id}/quiz/answers",
                headers=headers,
                json={"question_id": first["id"], "answer": "Contoso plc"},
            )
            assert answered.status_code == 200, answered.text
            revealed = next(item for item in answered.json()["questions"] if item["id"] == first["id"])
            assert revealed["revealed"] is True
            assert revealed["last_correct"] is True
            assert "Contoso" in (revealed["answer"] or "")
            fetched = client.get(f"/documents/{document_id}/quiz", headers=headers)
            assert fetched.status_code == 200
            assert fetched.json()["mastery"]["answered"] == 1
            reset = client.post(f"/documents/{document_id}/quiz/reset", headers=headers)
            assert reset.status_code == 200
            hidden_again = reset.json()["questions"][0]
            assert hidden_again["revealed"] is False
            assert hidden_again["answer"] is None
        client.delete("/settings/groq", headers=headers)
        client.delete(f"/documents/{document_id}", headers=headers)

