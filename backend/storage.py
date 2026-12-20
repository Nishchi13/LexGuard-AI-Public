"""User accounts and saved reports, stored in SQLite.

Set DATABASE_PATH to choose where the database file lives. On hosts whose disk
is wiped on restart (such as free web services), point it at a persistent disk
or saved reports will be lost.
"""

import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import threading
import time
from pathlib import Path

DATABASE_PATH = os.getenv(
    "DATABASE_PATH", str(Path(__file__).resolve().parent / "data" / "lexguard.db")
)
SESSION_DAYS = int(os.getenv("SESSION_DAYS", "30"))
MAX_REPORTS_PER_USER = int(os.getenv("MAX_REPORTS_PER_USER", "200"))

_local = threading.local()

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    risk_score INTEGER NOT NULL,
    risk_level TEXT NOT NULL,
    language TEXT,
    document_type TEXT,
    created_at REAL NOT NULL,
    data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reports_by_user ON reports(user_id, created_at DESC);
"""


def _connect():
    connection = getattr(_local, "connection", None)
    if connection is None or getattr(_local, "path", None) != DATABASE_PATH:
        Path(DATABASE_PATH).parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(DATABASE_PATH)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        connection.executescript(SCHEMA)
        _local.connection = connection
        _local.path = DATABASE_PATH
    return connection


# ---------------------------------------------------------------------------
# Passwords and sessions
# ---------------------------------------------------------------------------
def _hash_password(password, salt=None):
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"scrypt${salt.hex()}${digest.hex()}"


def _check_password(password, stored):
    try:
        _, salt_hex, digest_hex = stored.split("$")
    except ValueError:
        return False
    expected = _hash_password(password, bytes.fromhex(salt_hex)).split("$")[2]
    return hmac.compare_digest(expected, digest_hex)


def _token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def _public_user(row):
    return {"id": row["id"], "email": row["email"], "name": row["name"]}


class AccountError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def create_user(email, name, password):
    email = email.strip().lower()
    if "@" not in email or len(email) > 200:
        raise AccountError("invalid_email", "Enter a valid email address.")
    if len(password) < 8:
        raise AccountError("weak_password", "Use a password of at least 8 characters.")
    name = (name or "").strip()[:100] or email.split("@")[0]

    db = _connect()
    try:
        with db:
            cursor = db.execute(
                "INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)",
                (email, name, _hash_password(password), time.time()),
            )
    except sqlite3.IntegrityError:
        raise AccountError("email_taken", "An account with this email already exists.")
    return {"id": cursor.lastrowid, "email": email, "name": name}


def authenticate(email, password):
    row = _connect().execute(
        "SELECT * FROM users WHERE email = ?", (email.strip().lower(),)
    ).fetchone()
    if not row or not _check_password(password, row["password_hash"]):
        raise AccountError("bad_credentials", "The email or password is incorrect.")
    return _public_user(row)


def create_session(user_id):
    token = secrets.token_urlsafe(32)
    db = _connect()
    with db:
        db.execute("DELETE FROM sessions WHERE expires_at < ?", (time.time(),))
        db.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (_token_hash(token), user_id, time.time() + SESSION_DAYS * 86400),
        )
    return token


def user_for_token(token):
    if not token:
        return None
    row = _connect().execute(
        "SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id "
        "WHERE sessions.token_hash = ? AND sessions.expires_at > ?",
        (_token_hash(token), time.time()),
    ).fetchone()
    return _public_user(row) if row else None


def delete_session(token):
    db = _connect()
    with db:
        db.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))


# ---------------------------------------------------------------------------
# Reports
# ---------------------------------------------------------------------------
def save_report(user_id, report):
    analysis = report["analysis"]
    db = _connect()
    with db:
        cursor = db.execute(
            "INSERT INTO reports (user_id, title, risk_score, risk_level, language, "
            "document_type, created_at, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                user_id,
                report.get("filename") or "Document",
                analysis["overall_risk_score"],
                analysis["overall_risk_level"],
                analysis.get("language"),
                analysis.get("document_type"),
                time.time(),
                json.dumps(report, ensure_ascii=False),
            ),
        )
        # Keep only the newest reports for each user.
        db.execute(
            "DELETE FROM reports WHERE user_id = ? AND id NOT IN "
            "(SELECT id FROM reports WHERE user_id = ? ORDER BY created_at DESC LIMIT ?)",
            (user_id, user_id, MAX_REPORTS_PER_USER),
        )
    return cursor.lastrowid


def list_reports(user_id):
    rows = _connect().execute(
        "SELECT id, title, risk_score, risk_level, language, document_type, created_at "
        "FROM reports WHERE user_id = ? ORDER BY created_at DESC",
        (user_id,),
    ).fetchall()
    return [dict(row) for row in rows]


def get_report(user_id, report_id):
    row = _connect().execute(
        "SELECT id, created_at, data FROM reports WHERE user_id = ? AND id = ?",
        (user_id, report_id),
    ).fetchone()
    if not row:
        return None
    report = json.loads(row["data"])
    report["report_id"] = row["id"]
    report["saved_at"] = row["created_at"]
    return report


def delete_report(user_id, report_id):
    db = _connect()
    with db:
        cursor = db.execute(
            "DELETE FROM reports WHERE user_id = ? AND id = ?", (user_id, report_id)
        )
    return cursor.rowcount > 0
