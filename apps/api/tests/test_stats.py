import uuid

from fastapi.testclient import TestClient

from app.main import app


def test_stats_overview_includes_extended_metrics():
    email = f"stats-{uuid.uuid4().hex[:8]}@example.com"
    with TestClient(app) as client:
        registered = client.post(
            "/auth/register",
            json={"email": email, "password": "testpass123", "name": "Stats Test"},
        )
        assert registered.status_code == 200, registered.text
        headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}

        uploaded = client.post(
            "/documents/upload",
            headers=headers,
            files=[("files", ("memo.txt", b"Invoice 4412 for Contoso dated 12 Mar 2026.", "text/plain"))],
        )
        assert uploaded.status_code == 200, uploaded.text
        document_id = uploaded.json()[0]["id"]

        stats = client.get("/stats/overview", headers=headers)
        assert stats.status_code == 200, stats.text
        body = stats.json()

        assert body["scope"] == "existing"
        assert body["scope_counts"]["existing"] == 1
        assert body["scope_counts"]["deleted"] == 0
        assert body["scope_counts"]["all"] == 1
        assert body["total_documents"] == 1
        assert body["jobs"]["total"] >= 0
        assert "success_rate" in body["jobs"]
        assert body["library"]["with_ocr"] == 0
        assert body["library"]["kinds"]["original"] == 1
        assert body["ocr_volume"]["total_words"] == 0
        assert "documents_with_brief" in body["engagement"]
        assert isinstance(body["top_entity_types"], list)

        deleted = client.delete(f"/documents/{document_id}", headers=headers)
        assert deleted.status_code == 204, deleted.text

        listed = client.get("/documents", headers=headers)
        assert listed.status_code == 200
        assert listed.json() == []

        existing = client.get("/stats/overview?scope=existing", headers=headers)
        assert existing.status_code == 200
        assert existing.json()["total_documents"] == 0
        assert existing.json()["scope_counts"]["deleted"] == 1

        removed = client.get("/stats/overview?scope=deleted", headers=headers)
        assert removed.status_code == 200
        assert removed.json()["scope"] == "deleted"
        assert removed.json()["total_documents"] == 1
        assert removed.json()["library"]["kinds"]["original"] == 1

        combined = client.get("/stats/overview?scope=all", headers=headers)
        assert combined.status_code == 200
        assert combined.json()["total_documents"] == 1
        assert combined.json()["scope_counts"]["all"] == 1

        # Upload and hard-reference orphan: soft-delete keeps the row for deleted scope.
        uploaded2 = client.post(
            "/documents/upload",
            headers=headers,
            files=[("files", ("keep.txt", b"Second memo", "text/plain"))],
        )
        assert uploaded2.status_code == 200
        assert client.get("/stats/overview?scope=existing", headers=headers).json()["scope_counts"]["existing"] == 1
