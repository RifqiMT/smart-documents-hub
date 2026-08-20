import uuid

from fastapi.testclient import TestClient

from app.main import app
from app.models import DocumentCategory

INVOICE_TEXT = """
TAX INVOICE
Acme Supplies Pte Ltd
12 Marina Boulevard
Singapore 018982
GST No: 201234567M

Bill To:
Contoso Ltd
88 Market Street
Singapore 048948

Invoice No: INV-1042
Invoice Date: 12 Mar 2026
Due Date: 26 Mar 2026
PO Number: PO-7788
Payment Terms: Net 14

Description                  Qty    Unit Price    Amount
A4 paper, case               10     40.00         400.00
Consulting services          12     150.00        1,800.00

Subtotal                                  2,200.00
GST 9%                                      198.00
Amount Due SGD 2,423.00
""".strip()


def _register(client: TestClient) -> dict:
    email = f"jobs-{uuid.uuid4().hex[:8]}@example.com"
    registered = client.post(
        "/auth/register",
        json={"email": email, "password": "testpass123", "name": "Jobs Test"},
    )
    assert registered.status_code == 200, registered.text
    return {"Authorization": f"Bearer {registered.json()['access_token']}"}


def _upload_text(client: TestClient, headers: dict, name: str, text: str) -> str:
    uploaded = client.post(
        "/documents/upload",
        headers=headers,
        files=[("files", (name, text.encode("utf-8"), "text/plain"))],
    )
    assert uploaded.status_code == 200, uploaded.text
    return uploaded.json()[0]["id"]


def test_convert_output_is_classified_like_ocr():
    with TestClient(app) as client:
        headers = _register(client)
        document_id = _upload_text(client, headers, "invoice.txt", INVOICE_TEXT)
        job = client.post("/jobs/convert", headers=headers, json={"document_ids": [document_id], "target": "pdf"})
        assert job.status_code == 200, job.text
        body = job.json()
        assert body["status"] == "completed"
        output_id = body["output_document_id"]
        assert output_id
        assert body.get("ocr_result_id")
        assert body["meta"].get("category") == DocumentCategory.INVOICE.value

        listed = client.get("/documents", headers=headers)
        assert listed.status_code == 200
        output = next(row for row in listed.json() if row["id"] == output_id)
        assert output["has_ocr"] is True
        assert output["ocr_category"] == DocumentCategory.INVOICE.value

        ocr = client.get(f"/ocr/{output_id}", headers=headers)
        assert ocr.status_code == 200
        assert ocr.json()["category"] == DocumentCategory.INVOICE.value
        assert "INV-1042" in ocr.json()["raw_text"]


def test_merge_output_is_classified_like_ocr():
    with TestClient(app) as client:
        headers = _register(client)
        first = _upload_text(client, headers, "cover.txt", "Cover sheet for the packet.")
        second = _upload_text(client, headers, "invoice.txt", INVOICE_TEXT)
        job = client.post("/jobs/merge", headers=headers, json={"document_ids": [first, second]})
        assert job.status_code == 200, job.text
        body = job.json()
        assert body["status"] == "completed"
        output_id = body["output_document_id"]
        assert output_id
        assert body.get("ocr_result_id")
        assert body["meta"].get("category") == DocumentCategory.INVOICE.value

        listed = client.get("/documents", headers=headers)
        output = next(row for row in listed.json() if row["id"] == output_id)
        assert output["has_ocr"] is True
        assert output["ocr_category"] == DocumentCategory.INVOICE.value
