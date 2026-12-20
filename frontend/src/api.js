import { API_BASE } from "./config";

const TOKEN_KEY = "lexguard-token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage blocked: the user stays signed in only until the page closes.
  }
}

// Errors carry a translation key in `code` so the interface can show them
// in the selected language; `message` keeps the server's English text.
export class ApiError extends Error {
  constructor(code, message, status) {
    super(message || code);
    this.code = code;
    this.status = status;
  }
}

// Server error codes that have their own translated message.
const KNOWN_CODES = new Set([
  "no_text",
  "too_long",
  "too_large",
  "unsupported_type",
  "unreadable",
  "ocr_unavailable",
  "missing_version",
  "ai_disabled",
  "ai_busy",
  "ai_unavailable",
  "rate_limited",
  "invalid_email",
  "weak_password",
  "email_taken",
  "bad_credentials",
  "not_signed_in",
  "not_found",
]);

async function request(path, { method = "GET", body, json } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: json !== undefined ? JSON.stringify(json) : body,
    });
  } catch {
    throw new ApiError("errors.backend_down");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON reply, usually a proxy error page when the backend is down.
  }

  if (!response.ok || !data) {
    const code = data?.code;
    const key = KNOWN_CODES.has(code)
      ? `errors.${code}`
      : response.status >= 500
        ? "errors.backend_down"
        : "errors.generic";
    throw new ApiError(key, data?.detail, response.status);
  }
  return data;
}

export const getConfig = () => request("/api/config");

export function analyzeFile(file, docType) {
  const form = new FormData();
  form.append("file", file);
  if (docType) form.append("doc_type", docType);
  return request("/api/analyze", { method: "POST", body: form });
}

export function analyzeText(text, title, docType) {
  return request("/api/analyze-text", {
    method: "POST",
    json: { text, title, doc_type: docType || null },
  });
}

// Each version is { file } or { text }.
export function compareVersions(before, after, docType) {
  const form = new FormData();
  if (before.file) form.append("file_a", before.file);
  else form.append("text_a", before.text || "");
  if (after.file) form.append("file_b", after.file);
  else form.append("text_b", after.text || "");
  if (docType) form.append("doc_type", docType);
  return request("/api/compare", { method: "POST", body: form });
}

export const aiReview = (text, language, docType) =>
  request("/api/ai/review", { method: "POST", json: { text, language, doc_type: docType } });

export const aiRewrite = (clause, language) =>
  request("/api/ai/rewrite", { method: "POST", json: { clause, language } });

export const aiChat = (messages, language, documentText) =>
  request("/api/ai/chat", {
    method: "POST",
    json: { messages, language, document_text: documentText || null },
  });

export const register = (name, email, password) =>
  request("/api/auth/register", { method: "POST", json: { name, email, password } });

export const login = (email, password) =>
  request("/api/auth/login", { method: "POST", json: { email, password } });

export const logout = () => request("/api/auth/logout", { method: "POST" });

export const getMe = () => request("/api/auth/me");

export const listReports = () => request("/api/reports");

export const getReport = (id) => request(`/api/reports/${id}`);

export const deleteReport = (id) => request(`/api/reports/${id}`, { method: "DELETE" });
