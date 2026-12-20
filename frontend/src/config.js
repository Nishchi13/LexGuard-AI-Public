// Base URL of the LexGuard AI API.
// Leave VITE_API_URL unset when the backend serves this site (production)
// or when running `npm run dev` (Vite proxies /api to the backend).
// Set it, e.g. VITE_API_URL=https://api.example.com, when the API is hosted elsewhere.
export const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export const MAX_UPLOAD_MB = 10;

// "auto" lets the server detect the type from the document's wording.
export const DOCUMENT_TYPES = ["auto", "general", "rent", "employment", "nda", "loan"];
