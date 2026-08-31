import uuid

from fastapi.testclient import TestClient

from app.main import app


def _register(client: TestClient, name="Profile Test", password="testpass123"):
    email = f"auth-{uuid.uuid4().hex[:8]}@example.com"
    registered = client.post(
        "/auth/register",
        json={"email": email, "password": password, "name": name},
    )
    assert registered.status_code == 200, registered.text
    token = registered.json()["access_token"]
    return email, {"Authorization": f"Bearer {token}"}


def test_update_profile_name():
    with TestClient(app) as client:
        _, headers = _register(client, name="Ada Okonkwo")
        updated = client.patch("/auth/me", headers=headers, json={"name": "  Amina Okonkwo  "})
        assert updated.status_code == 200, updated.text
        body = updated.json()
        assert body["name"] == "Amina Okonkwo"
        assert "hashed_password" not in body

        me = client.get("/auth/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["name"] == "Amina Okonkwo"


def test_update_profile_rejects_blank_name():
    with TestClient(app) as client:
        _, headers = _register(client)
        blank = client.patch("/auth/me", headers=headers, json={"name": "   "})
        assert blank.status_code == 422


def test_update_profile_requires_auth():
    with TestClient(app) as client:
        response = client.patch("/auth/me", json={"name": "Ada"})
        assert response.status_code == 401


def test_change_password_and_login_with_new_credentials():
    with TestClient(app) as client:
        email, headers = _register(client, password="oldpass123")
        changed = client.post(
            "/auth/password",
            headers=headers,
            json={"current_password": "oldpass123", "new_password": "newpass123"},
        )
        assert changed.status_code == 204, changed.text

        old = client.post("/auth/login", json={"email": email, "password": "oldpass123"})
        assert old.status_code == 401

        fresh = client.post("/auth/login", json={"email": email, "password": "newpass123"})
        assert fresh.status_code == 200
        assert fresh.json()["access_token"]


def test_change_password_rejects_wrong_current():
    with TestClient(app) as client:
        _, headers = _register(client, password="oldpass123")
        response = client.post(
            "/auth/password",
            headers=headers,
            json={"current_password": "wrongpass", "new_password": "newpass123"},
        )
        assert response.status_code == 401
        assert "incorrect" in response.json()["detail"].lower()


def test_change_password_rejects_same_password():
    with TestClient(app) as client:
        _, headers = _register(client, password="oldpass123")
        response = client.post(
            "/auth/password",
            headers=headers,
            json={"current_password": "oldpass123", "new_password": "oldpass123"},
        )
        assert response.status_code == 400
