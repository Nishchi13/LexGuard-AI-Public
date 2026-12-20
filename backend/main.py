import os
from pathlib import Path
from typing import Literal, Optional

from fastapi import Depends, FastAPI, File, Form, Header, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import ai
import storage
from analyzer import DOCUMENT_TYPES, SUPPORTED_LANGUAGES, analyze_document, normalize
from documents import (
    SUPPORTED_EXTENSIONS,
    ExtractionError,
    compare_documents,
    extract_text,
    ocr_available,
)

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
ACCOUNTS_ENABLED = os.getenv("ACCOUNTS_ENABLED", "true").lower() != "false"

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
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)


class ApiError(Exception):
    """An error with a stable code the website translates into the user's language."""

    def __init__(self, status, code, message):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


@app.exception_handler(ApiError)
def handle_api_error(request: Request, error: ApiError):
    return JSONResponse(status_code=error.status, content={"detail": error.message, "code": error.code})


@app.exception_handler(ai.AIError)
def handle_ai_error(request: Request, error: ai.AIError):
    status = {"ai_disabled": 503, "rate_limited": 429, "ai_busy": 429, "bad_request": 400}.get(error.code, 502)
    return JSONResponse(status_code=status, content={"detail": str(error), "code": error.code})


@app.exception_handler(storage.AccountError)
def handle_account_error(request: Request, error: storage.AccountError):
    status = 401 if error.code == "bad_credentials" else 400
    return JSONResponse(status_code=status, content={"detail": str(error), "code": error.code})


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def bearer_token(authorization: Optional[str] = Header(default=None)):
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def current_user(token: Optional[str] = Depends(bearer_token)):
    if not ACCOUNTS_ENABLED or not token:
        return None
    return storage.user_for_token(token)


def require_user(user=Depends(current_user)):
    if not user:
        raise ApiError(401, "not_signed_in", "Please sign in first.")
    return user


def client_id(request: Request, user=None):
    if user:
        return f"user:{user['id']}"
    forwarded = request.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or (request.client.host if request.client else "unknown")


def clean_doc_type(doc_type):
    return doc_type if doc_type in DOCUMENT_TYPES else None


def check_text(text: str):
    if not text.strip():
        raise ApiError(400, "no_text", "No readable text was found in this document.")
    if len(text) > MAX_TEXT_CHARS:
        raise ApiError(
            413, "too_long", f"This document is too long. The limit is {MAX_TEXT_CHARS:,} characters."
        )


async def read_upload(file: UploadFile):
    filename = file.filename or ""
    if not filename.lower().endswith(SUPPORTED_EXTENSIONS):
        raise ApiError(400, "unsupported_type", "Only PDF, DOCX, TXT and image files are supported.")

    file_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise ApiError(413, "too_large", f"This file is too large. The limit is {MAX_UPLOAD_MB:g} MB.")

    try:
        text = extract_text(filename, file_bytes)
    except ExtractionError as error:
        raise ApiError(400, error.code, str(error))
    except Exception:
        raise ApiError(
            400,
            "unreadable",
            "This file could not be read. Check that it is a valid, unprotected PDF, DOCX or image.",
        )
    return filename, text


def build_report(text: str, filename: str, doc_type=None):
    # One Unicode form, so the website can find each clause in the full text.
    text = normalize(text)
    check_text(text)
    analysis = analyze_document(text, clean_doc_type(doc_type))
    return {
        "filename": filename,
        "text_length": len(text),
        "document_text": text,
        "analysis": analysis,
    }


def finish_report(report, user, save: bool):
    if user and save:
        report["report_id"] = storage.save_report(user["id"], report)
    return report


# ---------------------------------------------------------------------------
# General
# ---------------------------------------------------------------------------
@app.get("/api")
def api_home():
    return {
        "message": "Welcome to LexGuard AI Backend!",
        "status": "Backend is running successfully",
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/config")
def config():
    """Tell the website which optional features this server has switched on."""
    return {
        "ai_enabled": ai.ai_enabled(),
        "ocr_enabled": ocr_available(),
        "accounts_enabled": ACCOUNTS_ENABLED,
        "languages": list(SUPPORTED_LANGUAGES),
        "document_types": list(DOCUMENT_TYPES),
        "max_upload_mb": MAX_UPLOAD_MB,
    }


# ---------------------------------------------------------------------------
# Analysis
# ---------------------------------------------------------------------------
@app.post("/api/analyze")
@app.post("/analyze", include_in_schema=False)  # kept for older clients
async def analyze_uploaded_document(
    file: UploadFile = File(...),
    doc_type: Optional[str] = Form(default=None),
    save: bool = Form(default=True),
    user=Depends(current_user),
):
    filename, text = await read_upload(file)
    return finish_report(build_report(text, filename, doc_type), user, save)


class TextRequest(BaseModel):
    text: str
    title: str = "Pasted text"
    doc_type: Optional[str] = None
    save: bool = True


@app.post("/api/analyze-text")
def analyze_text(request: TextRequest, user=Depends(current_user)):
    """Analyze plain text, for pasted clauses or the built-in sample contract."""
    report = build_report(request.text, request.title[:200], request.doc_type)
    return finish_report(report, user, request.save)


@app.post("/api/compare")
async def compare(
    file_a: Optional[UploadFile] = File(default=None),
    file_b: Optional[UploadFile] = File(default=None),
    text_a: Optional[str] = Form(default=None),
    text_b: Optional[str] = Form(default=None),
    doc_type: Optional[str] = Form(default=None),
):
    """Compare two versions of a document: what changed and how the risk moved."""

    async def side(file, text, label):
        if file is not None and file.filename:
            return await read_upload(file)
        if text and text.strip():
            return label, text
        raise ApiError(400, "missing_version", "Add both versions of the document to compare them.")

    name_a, text_a = await side(file_a, text_a, "Version 1")
    name_b, text_b = await side(file_b, text_b, "Version 2")
    check_text(text_a)
    check_text(text_b)

    # Analyze both with the same document type so the scores are comparable.
    doc_type = clean_doc_type(doc_type) or analyze_document(text_b)["document_type"]
    analysis_a = analyze_document(text_a, doc_type)
    analysis_b = analyze_document(text_b, doc_type)

    return {
        "before": {"filename": name_a, "analysis": analysis_a},
        "after": {"filename": name_b, "analysis": analysis_b},
        "comparison": compare_documents(text_a, analysis_a, text_b, analysis_b),
    }


# ---------------------------------------------------------------------------
# AI features
# ---------------------------------------------------------------------------
Language = Literal["en", "hi", "kn", "ta", "te", "mr"]


class ReviewRequest(BaseModel):
    text: str = Field(min_length=1)
    language: Language = "en"
    doc_type: Optional[str] = None


class RewriteRequest(BaseModel):
    clause: str = Field(min_length=1, max_length=4000)
    language: Language = "en"


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=40)
    language: Language = "en"
    document_text: Optional[str] = None


@app.post("/api/ai/review")
def ai_review(body: ReviewRequest, request: Request, user=Depends(current_user)):
    check_text(body.text)
    ai.check_rate_limit(client_id(request, user))
    return ai.review_document(body.text, body.language, clean_doc_type(body.doc_type) or "general")


@app.post("/api/ai/rewrite")
def ai_rewrite(body: RewriteRequest, request: Request, user=Depends(current_user)):
    ai.check_rate_limit(client_id(request, user))
    return ai.rewrite_clause(body.clause, body.language)


@app.post("/api/ai/chat")
def ai_chat(body: ChatRequest, request: Request, user=Depends(current_user)):
    if body.document_text and len(body.document_text) > MAX_TEXT_CHARS:
        raise ApiError(413, "too_long", "This document is too long.")
    ai.check_rate_limit(client_id(request, user))
    reply = ai.chat([m.model_dump() for m in body.messages], body.language, body.document_text)
    return {"reply": reply}


# ---------------------------------------------------------------------------
# Accounts and saved reports
# ---------------------------------------------------------------------------
class RegisterRequest(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(max_length=200)
    name: str = Field(default="", max_length=100)


class LoginRequest(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(max_length=200)


def accounts_on():
    if not ACCOUNTS_ENABLED:
        raise ApiError(404, "accounts_disabled", "Accounts are switched off on this server.")


@app.post("/api/auth/register", dependencies=[Depends(accounts_on)])
def register(body: RegisterRequest):
    user = storage.create_user(body.email, body.name, body.password)
    return {"token": storage.create_session(user["id"]), "user": user}


@app.post("/api/auth/login", dependencies=[Depends(accounts_on)])
def login(body: LoginRequest):
    user = storage.authenticate(body.email, body.password)
    return {"token": storage.create_session(user["id"]), "user": user}


@app.post("/api/auth/logout", dependencies=[Depends(accounts_on)])
def logout(token: Optional[str] = Depends(bearer_token)):
    if token:
        storage.delete_session(token)
    return {"status": "ok"}


@app.get("/api/auth/me", dependencies=[Depends(accounts_on)])
def me(user=Depends(require_user)):
    return {"user": user}


@app.get("/api/reports", dependencies=[Depends(accounts_on)])
def reports(user=Depends(require_user)):
    return {"reports": storage.list_reports(user["id"])}


@app.get("/api/reports/{report_id}", dependencies=[Depends(accounts_on)])
def report(report_id: int, user=Depends(require_user)):
    found = storage.get_report(user["id"], report_id)
    if not found:
        raise ApiError(404, "not_found", "This report was not found.")
    return found


@app.delete("/api/reports/{report_id}", dependencies=[Depends(accounts_on)])
def remove_report(report_id: int, user=Depends(require_user)):
    if not storage.delete_report(user["id"], report_id):
        raise ApiError(404, "not_found", "This report was not found.")
    return {"status": "deleted"}


# ---------------------------------------------------------------------------
# Website (production): serve the built React app from the same server.
# ---------------------------------------------------------------------------
if (FRONTEND_DIST / "index.html").is_file():
    if (FRONTEND_DIST / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def serve_frontend(path: str):
        if path.startswith("api/"):
            raise ApiError(404, "not_found", "Not found")
        candidate = (FRONTEND_DIST / path).resolve()
        if path and candidate.is_file() and FRONTEND_DIST.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")

else:

    @app.get("/")
    def home():
        return api_home()
