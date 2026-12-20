import io

import pymupdf
import pytest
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
    response = client.post("/api/analyze", files={"file": ("notes.txt", b"hello", "text/plain")})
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
