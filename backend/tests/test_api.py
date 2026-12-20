import io

import httpx
import pymupdf
import pytest
from PIL import Image, ImageDraw, ImageFont

import ai
import documents
from docx import Document
from fastapi.testclient import TestClient

import main

CONTRACT = (
    "The client may immediately terminate this agreement at its sole discretion.\n"
    "All invoices must be paid within thirty days of receipt by the client.\n"
)


@pytest.fixture
def client():
    return TestClient(main.app)


def make_pdf(text):
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_textbox(pymupdf.Rect(50, 50, 550, 800), text)
    data = doc.tobytes()
    doc.close()
    return data


def make_docx(text, table_text=None):
    doc = Document()
    for line in text.splitlines():
        doc.add_paragraph(line)
    if table_text:
        doc.add_table(rows=1, cols=1).cell(0, 0).text = table_text
    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_analyze_pdf(client):
    response = client.post(
        "/api/analyze", files={"file": ("contract.pdf", make_pdf(CONTRACT), "application/pdf")}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["filename"] == "contract.pdf"
    assert body["analysis"]["overall_risk_level"] in {"Low", "Medium", "High"}
    assert any(r["risk_level"] == "High" for r in body["analysis"]["analysis_results"])


def test_analyze_docx_reads_tables(client):
    data = make_docx(CONTRACT, table_text="The vendor accepts unlimited liability for all losses.")
    response = client.post("/api/analyze", files={"file": ("c.docx", data, "")})
    assert response.status_code == 200
    clauses = [r["clause"] for r in response.json()["analysis"]["analysis_results"]]
    assert any("unlimited liability" in c for c in clauses)


def test_legacy_route_still_works(client):
    response = client.post(
        "/analyze", files={"file": ("contract.pdf", make_pdf(CONTRACT), "application/pdf")}
    )
    assert response.status_code == 200


def test_rejects_unsupported_type(client):
    response = client.post("/api/analyze", files={"file": ("notes.exe", b"hello", "application/octet-stream")})
    assert response.status_code == 400


def test_rejects_corrupt_file(client):
    response = client.post("/api/analyze", files={"file": ("bad.pdf", b"not a pdf", "application/pdf")})
    assert response.status_code == 400


def test_rejects_empty_document(client):
    response = client.post("/api/analyze", files={"file": ("empty.docx", make_docx(""), "")})
    assert response.status_code == 400
    assert "No readable text" in response.json()["detail"]


def test_rejects_large_file(client, monkeypatch):
    monkeypatch.setattr(main, "MAX_UPLOAD_BYTES", 10)
    response = client.post(
        "/api/analyze", files={"file": ("contract.pdf", make_pdf(CONTRACT), "application/pdf")}
    )
    assert response.status_code == 413


def test_analyze_text(client):
    response = client.post("/api/analyze-text", json={"text": CONTRACT, "title": "Sample"})
    assert response.status_code == 200
    assert response.json()["filename"] == "Sample"


def test_errors_carry_a_code(client):
    response = client.post("/api/analyze-text", json={"text": "   "})
    assert response.status_code == 400
    assert response.json()["code"] == "no_text"


def test_config(client, monkeypatch):
    monkeypatch.delenv("AI_API_KEY", raising=False)
    body = client.get("/api/config").json()
    assert body["ai_enabled"] is False
    assert "kn" in body["languages"] and "loan" in body["document_types"]


def test_document_type_can_be_chosen(client):
    response = client.post("/api/analyze-text", json={"text": CONTRACT, "doc_type": "loan"})
    assert response.json()["analysis"]["document_type"] == "loan"
    assert response.json()["document_text"].startswith("The client")


def test_txt_upload(client):
    response = client.post("/api/analyze", files={"file": ("c.txt", CONTRACT.encode(), "text/plain")})
    assert response.status_code == 200


def test_compare_versions(client):
    before = "The client will pay all invoices within thirty days of receipt.\nThe agreement lasts one year from signing."
    after = (
        "The client will pay all invoices within thirty days of receipt.\n"
        "The agreement lasts one year from signing.\n"
        "The contractor accepts unlimited liability for any breach of this agreement.\n"
    )
    response = client.post("/api/compare", data={"text_a": before, "text_b": after})
    assert response.status_code == 200
    comparison = response.json()["comparison"]
    assert comparison["direction"] == "up"
    assert comparison["changes"][0]["type"] == "added"
    assert len(comparison["new_risks"]) == 1


def test_compare_needs_both_versions(client):
    response = client.post("/api/compare", data={"text_a": "Only one version of the agreement here."})
    assert response.status_code == 400
    assert response.json()["code"] == "missing_version"


def test_accounts_and_history(client):
    response = client.post(
        "/api/auth/register", json={"email": "Asha@Example.com", "password": "secret-pass", "name": "Asha"}
    )
    assert response.status_code == 200
    token = response.json()["token"]
    auth = {"Authorization": f"Bearer {token}"}

    duplicate = client.post("/api/auth/register", json={"email": "asha@example.com", "password": "another-pass"})
    assert duplicate.json()["code"] == "email_taken"

    assert client.post("/api/auth/login", json={"email": "asha@example.com", "password": "wrong-pass"}).status_code == 401
    assert client.get("/api/auth/me", headers=auth).json()["user"]["name"] == "Asha"

    saved = client.post("/api/analyze-text", json={"text": CONTRACT, "title": "Lease"}, headers=auth).json()
    assert "report_id" in saved
    client.post("/api/analyze-text", json={"text": CONTRACT, "save": False}, headers=auth)

    reports = client.get("/api/reports", headers=auth).json()["reports"]
    assert [r["title"] for r in reports] == ["Lease"]
    full = client.get(f"/api/reports/{reports[0]['id']}", headers=auth).json()
    assert full["analysis"]["clauses_analyzed"] == saved["analysis"]["clauses_analyzed"]

    # Another user cannot see it.
    other = client.post("/api/auth/register", json={"email": "b@example.com", "password": "password-b"}).json()
    other_auth = {"Authorization": f"Bearer {other['token']}"}
    assert client.get(f"/api/reports/{reports[0]['id']}", headers=other_auth).status_code == 404

    assert client.delete(f"/api/reports/{reports[0]['id']}", headers=auth).status_code == 200
    client.post("/api/auth/logout", headers=auth)
    assert client.get("/api/reports", headers=auth).status_code == 401


def test_ai_disabled_without_key(client, monkeypatch):
    monkeypatch.delenv("AI_API_KEY", raising=False)
    response = client.post("/api/ai/chat", json={"messages": [{"role": "user", "content": "Hi"}]})
    assert response.status_code == 503
    assert response.json()["code"] == "ai_disabled"


def fake_ai(monkeypatch, content):
    calls = []

    def fake_post(url, headers, json, timeout):
        calls.append({"url": url, "headers": headers, "json": json})
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": content}}]},
            request=httpx.Request("POST", url),
        )

    monkeypatch.setenv("AI_API_KEY", "test-key")
    monkeypatch.setattr(ai.httpx, "post", fake_post)
    ai._recent_calls.clear()
    return calls


def test_ai_chat(client, monkeypatch):
    calls = fake_ai(monkeypatch, "You can leave with 30 days notice.")
    response = client.post(
        "/api/ai/chat",
        json={
            "messages": [{"role": "user", "content": "Can I leave early?"}],
            "language": "kn",
            "document_text": CONTRACT,
        },
    )
    assert response.json() == {"reply": "You can leave with 30 days notice."}
    sent = calls[0]["json"]
    assert calls[0]["url"].startswith("https://generativelanguage.googleapis.com/")
    assert calls[0]["headers"]["Authorization"] == "Bearer test-key"
    assert "Kannada" in sent["messages"][0]["content"]
    assert "terminate this agreement" in sent["messages"][0]["content"]


def test_ai_review(client, monkeypatch):
    fake_ai(
        monkeypatch,
        '```json\n{"summary": "One risky clause.", "findings": [{"clause": "sole discretion", '
        '"risk_level": "Extreme", "category": "Termination", "explanation": "One-sided.", '
        '"suggestion": "Use 30 days notice."}, {"clause": ""}]}\n```',
    )
    body = client.post("/api/ai/review", json={"text": CONTRACT}).json()
    assert body["summary"] == "One risky clause."
    assert body["findings"] == [{
        "clause": "sole discretion", "risk_level": "Medium", "category": "Termination",
        "explanation": "One-sided.", "suggestion": "Use 30 days notice.",
    }]


def test_ai_rate_limit(client, monkeypatch):
    fake_ai(monkeypatch, '{"rewrite": "Fair clause.", "explanation": "Balanced."}')
    monkeypatch.setattr(ai, "REQUESTS_PER_MINUTE", 2)
    for _ in range(2):
        assert client.post("/api/ai/rewrite", json={"clause": "Unfair clause."}).status_code == 200
    response = client.post("/api/ai/rewrite", json={"clause": "Unfair clause."})
    assert response.status_code == 429


def make_photo(text):
    image = Image.new("RGB", (1400, 200), "white")
    font = ImageFont.load_default(size=40)
    ImageDraw.Draw(image).text((20, 60), text, fill="black", font=font)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


needs_ocr = pytest.mark.skipif(not documents.ocr_available(), reason="tesseract is not installed")


@needs_ocr
def test_photo_is_read_with_ocr(client):
    photo = make_photo("The vendor accepts unlimited liability.")
    response = client.post("/api/analyze", files={"file": ("scan.png", photo, "image/png")})
    assert response.status_code == 200
    assert "unlimited liability" in response.json()["document_text"]
    assert response.json()["analysis"]["analysis_results"][0]["risk_level"] == "High"


@needs_ocr
def test_scanned_pdf_is_read_with_ocr(client):
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_image(page.rect, stream=make_photo("The vendor accepts unlimited liability."))
    response = client.post("/api/analyze", files={"file": ("scan.pdf", doc.tobytes(), "application/pdf")})
    assert "unlimited liability" in response.json()["document_text"]


def test_scan_without_ocr_explains_why(client, monkeypatch):
    monkeypatch.setattr(documents, "ocr_available", lambda: False)
    response = client.post("/api/analyze", files={"file": ("scan.png", b"png", "image/png")})
    assert response.json()["code"] == "ocr_unavailable"
