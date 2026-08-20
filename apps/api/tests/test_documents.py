import uuid

from fastapi.testclient import TestClient

from app.main import app


def test_document_view_is_inline_and_download_is_attachment():
    email = f"view-{uuid.uuid4().hex[:8]}@example.com"
    with TestClient(app) as client:
        registered = client.post(
            "/auth/register",
            json={"email": email, "password": "testpass123", "name": "View Test"},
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

        viewed = client.get(f"/documents/{document_id}/view", headers=headers)
        assert viewed.status_code == 200
        assert "inline" in viewed.headers.get("content-disposition", "").lower()
        assert viewed.content == b"Invoice 4412 for Contoso dated 12 Mar 2026."

        listed = client.get("/documents", headers=headers)
        assert listed.status_code == 200
        row = listed.json()[0]
        assert row["has_ocr"] is False
        assert row["ocr_category"] is None

        downloaded = client.get(f"/documents/{document_id}/download", headers=headers)
        assert downloaded.status_code == 200
        assert "attachment" in downloaded.headers.get("content-disposition", "").lower()

        text = client.get(f"/documents/{document_id}/text", headers=headers)
        assert text.status_code == 200
        body = text.json()
        assert body["available"] is True
        assert "Contoso" in body["text"]


def test_bulk_delete_removes_selected_documents():
    email = f"bulk-{uuid.uuid4().hex[:8]}@example.com"
    with TestClient(app) as client:
        registered = client.post(
            "/auth/register",
            json={"email": email, "password": "testpass123", "name": "Bulk Delete"},
        )
        assert registered.status_code == 200, registered.text
        headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}
        uploaded = client.post(
            "/documents/upload",
            headers=headers,
            files=[
                ("files", ("a.txt", b"Alpha memo", "text/plain")),
                ("files", ("b.txt", b"Beta memo", "text/plain")),
                ("files", ("c.txt", b"Gamma memo", "text/plain")),
            ],
        )
        assert uploaded.status_code == 200, uploaded.text
        ids = [row["id"] for row in uploaded.json()]
        assert len(ids) == 3

        deleted = client.post(
            "/documents/bulk-delete",
            headers=headers,
            json={"document_ids": ids[:2]},
        )
        assert deleted.status_code == 200, deleted.text
        assert deleted.json()["deleted"] == 2

        listed = client.get("/documents", headers=headers)
        assert listed.status_code == 200
        remaining = listed.json()
        assert len(remaining) == 1
        assert remaining[0]["id"] == ids[2]

        missing = client.post(
            "/documents/bulk-delete",
            headers=headers,
            json={"document_ids": [ids[0]]},
        )
        assert missing.status_code == 404


def test_library_preview_covers_images_and_office_files():
    from io import BytesIO

    from PIL import Image
    from pptx import Presentation
    from openpyxl import Workbook

    email = f"preview-{uuid.uuid4().hex[:8]}@example.com"
    with TestClient(app) as client:
        registered = client.post(
            "/auth/register",
            json={"email": email, "password": "testpass123", "name": "Preview Test"},
        )
        assert registered.status_code == 200, registered.text
        headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}

        png = BytesIO()
        Image.new("RGB", (32, 24), "white").save(png, format="PNG")
        image = client.post(
            "/documents/upload",
            headers=headers,
            files=[("files", ("scan.png", png.getvalue(), "image/png"))],
        )
        assert image.status_code == 200, image.text
        image_id = image.json()[0]["id"]
        preview = client.get(f"/documents/{image_id}/preview", headers=headers)
        assert preview.status_code == 200
        assert preview.headers.get("content-type", "").startswith("image/jpeg")
        assert preview.content[:2] == b"\xff\xd8"

        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Sales"
        sheet.append(["Month", "Revenue"])
        sheet.append(["Jan", 1200])
        xlsx = BytesIO()
        workbook.save(xlsx)
        sheet_up = client.post(
            "/documents/upload",
            headers=headers,
            files=[
                (
                    "files",
                    (
                        "sales.xlsx",
                        xlsx.getvalue(),
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    ),
                )
            ],
        )
        assert sheet_up.status_code == 200, sheet_up.text
        sheet_id = sheet_up.json()[0]["id"]
        sheet_text = client.get(f"/documents/{sheet_id}/text", headers=headers)
        assert sheet_text.status_code == 200
        assert "Revenue" in sheet_text.json()["text"]
        assert sheet_text.json()["available"] is True
        missing = client.get(f"/documents/{sheet_id}/preview", headers=headers)
        assert missing.status_code == 404
        sheet_pdf = client.get(f"/documents/{sheet_id}/preview-pdf", headers=headers)
        assert sheet_pdf.status_code == 200, sheet_pdf.text
        assert sheet_pdf.headers.get("content-type", "").startswith("application/pdf")
        assert sheet_pdf.content[:4] == b"%PDF"

        deck = Presentation()
        slide = deck.slides.add_slide(deck.slide_layouts[0])
        slide.shapes.title.text = "Quarterly Review"
        pptx = BytesIO()
        deck.save(pptx)
        slides = client.post(
            "/documents/upload",
            headers=headers,
            files=[
                (
                    "files",
                    (
                        "review.pptx",
                        pptx.getvalue(),
                        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                    ),
                )
            ],
        )
        assert slides.status_code == 200, slides.text
        slide_id = slides.json()[0]["id"]
        slide_text = client.get(f"/documents/{slide_id}/text", headers=headers)
        assert slide_text.status_code == 200
        assert "Quarterly Review" in slide_text.json()["text"]
        slide_pdf = client.get(f"/documents/{slide_id}/preview-pdf", headers=headers)
        assert slide_pdf.status_code == 200, slide_pdf.text
        assert slide_pdf.headers.get("content-type", "").startswith("application/pdf")
        assert slide_pdf.content[:4] == b"%PDF"
