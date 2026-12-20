import io
import os
from pathlib import Path

import pymupdf
from docx import Document
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from analyzer import analyze_document

# ---------------------------------------------------------------------------
# Configuration (all optional; override with environment variables)
# ---------------------------------------------------------------------------
# Comma-separated list of origins allowed to call the API from a browser.
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]
MAX_UPLOAD_MB = float(os.getenv("MAX_UPLOAD_MB", "10"))
MAX_UPLOAD_BYTES = int(MAX_UPLOAD_MB * 1024 * 1024)
MAX_TEXT_CHARS = int(os.getenv("MAX_TEXT_CHARS", "200000"))

# Built React app. When it exists, this server also serves the website.
FRONTEND_DIST = Path(
    os.getenv("FRONTEND_DIST", Path(__file__).resolve().parent.parent / "frontend" / "dist")
)

app = FastAPI(title="LexGuard AI API")

# Allow the React frontend to communicate with the backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def extract_pdf_text(file_bytes: bytes):
    """Extract text from a PDF document."""
    with pymupdf.open(stream=file_bytes, filetype="pdf") as document:
        return "".join(page.get_text() for page in document)


def extract_docx_text(file_bytes: bytes):
    """Extract text from a DOCX document, including text inside tables."""
    document = Document(io.BytesIO(file_bytes))
    lines = [p.text for p in document.paragraphs if p.text.strip()]

    for table in document.tables:
        for row in table.rows:
            for cell in row.cells:
                lines.extend(p.text for p in cell.paragraphs if p.text.strip())

    return "\n".join(lines)


def run_analysis(text: str, filename: str):
    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="No readable text was found in this document.",
        )

    if len(text) > MAX_TEXT_CHARS:
        raise HTTPException(
            status_code=413,
            detail=f"This document is too long. The limit is {MAX_TEXT_CHARS:,} characters.",
        )

    return {
        "filename": filename,
        "text_length": len(text),
        "analysis": analyze_document(text),
    }


@app.get("/api")
def api_home():
    return {
        "message": "Welcome to LexGuard AI Backend!",
        "status": "Backend is running successfully",
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/analyze")
@app.post("/analyze", include_in_schema=False)  # kept for older clients
async def analyze_uploaded_document(file: UploadFile = File(...)):
    filename = file.filename or ""
    lower_name = filename.lower()

    if not lower_name.endswith((".pdf", ".docx")):
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported.",
        )

    file_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"This file is too large. The limit is {MAX_UPLOAD_MB:g} MB.",
        )

    try:
        if lower_name.endswith(".pdf"):
            extracted_text = extract_pdf_text(file_bytes)
        else:
            extracted_text = extract_docx_text(file_bytes)
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="This file could not be read. Check that it is a valid, unprotected PDF or DOCX.",
        )

    return run_analysis(extracted_text, filename)


class TextRequest(BaseModel):
    text: str
    title: str = "Pasted text"


@app.post("/api/analyze-text")
def analyze_text(request: TextRequest):
    """Analyze plain text, for pasted clauses or the built-in sample contract."""
    return run_analysis(request.text, request.title[:200])


# ---------------------------------------------------------------------------
# Website (production): serve the built React app from the same server.
# ---------------------------------------------------------------------------
if (FRONTEND_DIST / "index.html").is_file():
    if (FRONTEND_DIST / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def serve_frontend(path: str):
        if path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = (FRONTEND_DIST / path).resolve()
        if path and candidate.is_file() and FRONTEND_DIST.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")

else:

    @app.get("/")
    def home():
        return api_home()
