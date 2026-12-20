import { API_BASE } from "./config";

const BACKEND_DOWN =
  "Could not reach the LexGuard AI server. Make sure the backend is running and try again.";

async function request(path, options) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error(BACKEND_DOWN);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON reply, usually a proxy error page when the backend is down.
  }

  if (!response.ok || !data) {
    const detail = data && typeof data.detail === "string" ? data.detail : null;
    throw new Error(detail || (response.status >= 500 ? BACKEND_DOWN : "Unable to analyze the document."));
  }
  return data;
}

export function analyzeFile(file) {
  const formData = new FormData();
  formData.append("file", file);
  return request("/api/analyze", { method: "POST", body: formData });
}

export function analyzeText(text, title) {
  return request("/api/analyze-text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, title }),
  });
}
