"""AI features: clause review, rewrites and the chatbot.

Works with any provider that offers an OpenAI-compatible chat completions API.
Google Gemini is the default. Configure with environment variables:

    AI_API_KEY   required; without it the AI features are switched off
    AI_PROVIDER  gemini (default), openai or groq; picks the defaults below
    AI_BASE_URL  optional, overrides the provider's API address
    AI_MODEL     optional, overrides the provider's default model
"""

import json
import os
import re
import threading
import time
from collections import defaultdict, deque

import httpx

PROVIDERS = {
    "gemini": {
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
        "model": "gemini-3.5-flash-lite",
    },
    "openai": {"base_url": "https://api.openai.com/v1", "model": "gpt-4o-mini"},
    "groq": {"base_url": "https://api.groq.com/openai/v1", "model": "llama-3.3-70b-versatile"},
}

LANGUAGE_NAMES = {
    "en": "English",
    "hi": "Hindi",
    "kn": "Kannada",
    "ta": "Tamil",
    "te": "Telugu",
    "mr": "Marathi",
}

# Keep prompts within a size every provider accepts.
MAX_DOCUMENT_CHARS = int(os.getenv("AI_MAX_DOCUMENT_CHARS", "60000"))
TIMEOUT_SECONDS = float(os.getenv("AI_TIMEOUT_SECONDS", "60"))
REQUESTS_PER_MINUTE = int(os.getenv("AI_REQUESTS_PER_MINUTE", "10"))


class AIError(Exception):
    """Raised when the AI service is off, busy or returns something unusable."""

    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def _settings():
    provider = os.getenv("AI_PROVIDER", "gemini").strip().lower()
    preset = PROVIDERS.get(provider, PROVIDERS["gemini"])
    return {
        "api_key": os.getenv("AI_API_KEY", "").strip(),
        "base_url": os.getenv("AI_BASE_URL", preset["base_url"]).rstrip("/"),
        "model": os.getenv("AI_MODEL", preset["model"]),
    }


def ai_enabled():
    return bool(_settings()["api_key"])


# ---------------------------------------------------------------------------
# A small per-visitor limit so one person cannot use up the API quota.
# ---------------------------------------------------------------------------
_recent_calls = defaultdict(deque)
_lock = threading.Lock()


def check_rate_limit(client_id):
    now = time.monotonic()
    with _lock:
        calls = _recent_calls[client_id]
        while calls and now - calls[0] > 60:
            calls.popleft()
        if len(calls) >= REQUESTS_PER_MINUTE:
            raise AIError("rate_limited", "Too many AI requests. Please wait a minute and try again.")
        calls.append(now)


def _chat(messages, json_mode=False, temperature=0.2):
    settings = _settings()
    if not settings["api_key"]:
        raise AIError("ai_disabled", "AI features are not configured on this server.")

    payload = {
        "model": settings["model"],
        "messages": messages,
        "temperature": temperature,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    try:
        response = httpx.post(
            f"{settings['base_url']}/chat/completions",
            headers={"Authorization": f"Bearer {settings['api_key']}"},
            json=payload,
            timeout=TIMEOUT_SECONDS,
        )
    except httpx.HTTPError:
        raise AIError("ai_unavailable", "The AI service could not be reached.")

    if response.status_code == 429:
        raise AIError("ai_busy", "The AI service is busy or its daily limit was reached.")
    if response.status_code >= 400:
        raise AIError("ai_unavailable", f"The AI service returned an error ({response.status_code}).")

    try:
        return response.json()["choices"][0]["message"]["content"] or ""
    except (ValueError, KeyError, IndexError, TypeError):
        raise AIError("ai_unavailable", "The AI service returned an unexpected reply.")


def _parse_json(text):
    """Read a JSON object from a model reply, tolerating code fences or extra text."""
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if not match:
        raise AIError("ai_unavailable", "The AI reply could not be read.")
    try:
        return json.loads(match.group(0))
    except json.JSONDecodeError:
        raise AIError("ai_unavailable", "The AI reply could not be read.")


def _language_name(code):
    return LANGUAGE_NAMES.get(code, "English")


SYSTEM_ROLE = (
    "You are LexGuard AI, an assistant that helps ordinary people in India understand "
    "legal documents such as rent agreements, employment contracts, NDAs and loan papers. "
    "You explain in plain, friendly language. You are not a lawyer and do not give legal "
    "advice; for important decisions you suggest consulting a qualified lawyer."
)


def review_document(text, language="en", document_type="general"):
    """Ask the model to find risky clauses the keyword rules may have missed."""
    document = text[:MAX_DOCUMENT_CHARS]
    prompt = (
        f"Review this {document_type} document and find the clauses that are risky, "
        "one-sided or unusual for the person signing it.\n"
        f"Write every explanation and suggestion in {_language_name(language)}. "
        "Quote each clause exactly as it appears in the document, in its original language.\n"
        "Reply with JSON only, in this shape:\n"
        '{"summary": "2-3 sentence overview", "findings": [{"clause": "exact quote", '
        '"risk_level": "High|Medium|Low", "category": "Termination|Payment|Confidentiality|'
        'Liability|General", "explanation": "why it matters, in plain words", '
        '"suggestion": "fairer wording the signer could ask for"}]}\n'
        "List at most 10 findings, most serious first.\n\n"
        f"DOCUMENT:\n{document}"
    )
    data = _parse_json(_chat(
        [{"role": "system", "content": SYSTEM_ROLE}, {"role": "user", "content": prompt}],
        json_mode=True,
    ))

    findings = []
    for item in data.get("findings") or []:
        if not isinstance(item, dict) or not str(item.get("clause", "")).strip():
            continue
        level = item.get("risk_level") if item.get("risk_level") in ("High", "Medium", "Low") else "Medium"
        category = item.get("category")
        if category not in ("Termination", "Payment", "Confidentiality", "Liability", "General"):
            category = "General"
        findings.append({
            "clause": str(item["clause"]).strip(),
            "risk_level": level,
            "category": category,
            "explanation": str(item.get("explanation", "")).strip(),
            "suggestion": str(item.get("suggestion", "")).strip(),
        })

    return {"summary": str(data.get("summary", "")).strip(), "findings": findings[:10]}


def rewrite_clause(clause, language="en"):
    """Suggest fairer wording for one clause, in the clause's own language."""
    prompt = (
        "Rewrite this contract clause so it is fair and balanced for both parties, "
        "keeping its purpose. Keep the same language as the clause. Reply with JSON only: "
        '{"rewrite": "the new clause", "explanation": "one sentence on what changed, in '
        f'{_language_name(language)}"}}\n\nCLAUSE:\n{clause[:4000]}'
    )
    data = _parse_json(_chat(
        [{"role": "system", "content": SYSTEM_ROLE}, {"role": "user", "content": prompt}],
        json_mode=True,
    ))
    rewrite = str(data.get("rewrite", "")).strip()
    if not rewrite:
        raise AIError("ai_unavailable", "The AI reply could not be read.")
    return {"rewrite": rewrite, "explanation": str(data.get("explanation", "")).strip()}


def chat(messages, language="en", document_text=None):
    """Answer questions about a document, or general questions about legal documents."""
    system = (
        f"{SYSTEM_ROLE}\nAlways reply in {_language_name(language)}, unless the user writes "
        "in another language, then reply in theirs. Keep answers short and practical. "
        "You can also explain how to use the LexGuard AI website: upload a PDF, DOCX or "
        "photo, or paste text; read the risk report; compare two drafts; sign in to save "
        "reports."
    )
    if document_text:
        system += (
            "\nThe user is asking about the document below. Base your answers on it, quote "
            "the relevant clause when helpful, and say clearly when the document does not "
            f"answer the question.\n\nDOCUMENT:\n{document_text[:MAX_DOCUMENT_CHARS]}"
        )

    history = [
        {"role": m["role"], "content": m["content"][:4000]}
        for m in messages[-12:]
        if m.get("role") in ("user", "assistant") and m.get("content")
    ]
    if not history or history[-1]["role"] != "user":
        raise AIError("bad_request", "The last message must be from the user.")

    reply = _chat([{"role": "system", "content": system}, *history], temperature=0.4).strip()
    if not reply:
        raise AIError("ai_unavailable", "The AI service returned an empty reply.")
    return reply
