# LexGuard AI

LexGuard AI is a full-stack legal-document risk analyser for people in India. The React frontend accepts a contract as a file, photo or pasted text; the FastAPI backend extracts the text, checks it against risk rules in six languages, and can ask an AI model for a deeper review. In production the backend also serves the built website, so the whole site runs from one server or one Docker container.

## Features

- **Six languages:** English, Hindi, Kannada, Tamil, Telugu and Marathi, for both the website and the documents it analyzes (including documents that mix them)
- **Document types:** rent and lease agreements, employment contracts, NDAs and loan agreements each get extra rules; the type is detected automatically or chosen by the user
- **Fairer scoring:** each risky clause adds to the score with diminishing weight, so a few risks no longer max it out
- **Safer wording:** every flagged clause comes with fairer wording to ask for, in the document's language, ready to copy
- **Full-document view:** the original text with every flagged clause highlighted by risk level
- **Compare drafts:** see every changed sentence between two versions, which risks were added or removed, and whether the score went up or down
- **Scanned PDFs and photos:** read with Tesseract OCR in all six languages
- **AI review, rewrite and chatbot** (optional, Google Gemini by default): a whole-document review that catches risks the rules miss, AI rewrites of single clauses, and an assistant that answers questions about the analyzed document or legal documents in general
- **Accounts and history:** sign in to save every report, then reopen, print or delete it
- Print or save any report as PDF, or download it as JSON

## Screenshots

**Home page**

![LexGuard AI home page](docs/screenshots/home.jpg)

**Analysis results:** risk score, risk level and how the flagged clauses split by risk

![Analysis results for a sample services agreement](docs/screenshots/results.jpg)

**AI assistant:** answers questions using the analyzed document

![LexGuard Assistant answering a question about the analyzed document](docs/screenshots/chatbot.jpg)

**Kannada:** the website and the analysis in another language

![Analysis results with the website in Kannada](docs/screenshots/kannada.jpg)

**Mobile**

<img src="docs/screenshots/mobile.jpg" alt="LexGuard AI home page on a phone" width="320">

## Project layout

```text
LexGuard-AI/
├── backend/
│   ├── analyzer.py            # Risk rules, document types and scoring (six languages)
│   ├── rewrites.py            # Safer wording for each rule, in six languages
│   ├── documents.py           # Text extraction, OCR and draft comparison
│   ├── ai.py                  # AI review, rewrite and chat (any OpenAI-compatible API)
│   ├── storage.py             # Accounts and saved reports (SQLite)
│   ├── main.py                # FastAPI API, document extraction, serves the built site
│   ├── requirements.txt       # Python dependencies
│   ├── requirements-dev.txt   # Adds pytest for the tests
│   └── tests/                 # Analyzer and API tests
├── frontend/                  # Vite + React client
│   ├── src/components/        # Analyzer, Results, Compare, ChatWidget, accounts and history
│   └── src/i18n/locales/      # Interface text, one file per language
├── docs/screenshots/         # Screenshots used in this README
├── Dockerfile                 # One container for the website, the API and OCR
├── render.yaml                # Render Blueprint
├── .gitignore
└── README.md
```

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/analyze` | Analyze an uploaded file (`file`, optional `doc_type`). PDF, DOCX, TXT or image. |
| `POST` | `/api/analyze-text` | Analyze JSON `{"text": "...", "title": "...", "doc_type": "rent"}` |
| `POST` | `/api/compare` | Compare two versions (`file_a`/`text_a` and `file_b`/`text_b`) |
| `POST` | `/api/ai/review` | AI review of a whole document |
| `POST` | `/api/ai/rewrite` | AI rewrite of one clause |
| `POST` | `/api/ai/chat` | Chat about a document or legal documents in general |
| `POST` | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Accounts; send the token as `Authorization: Bearer <token>` |
| `GET`, `DELETE` | `/api/reports`, `/api/reports/{id}` | Saved reports of the signed-in user |
| `GET` | `/api/config` | Which optional features (AI, OCR, accounts) are switched on |
| `GET` | `/api/health` | Health check |

Errors return `{"detail": "...", "code": "..."}`; the website translates the `code`.

Interactive documentation is at `/docs`.

## Run locally (development)

Backend (PowerShell):

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
uvicorn main:app --reload
```

Frontend (a second terminal):

```powershell
cd frontend
npm install
npm run dev
```

To read scanned PDFs and photos locally, install [Tesseract](https://github.com/tesseract-ocr/tesseract) with the Hindi, Kannada, Tamil, Telugu and Marathi language packs. Without it everything else works and scans show a clear message.

To try the AI features locally, set your key first (PowerShell): `$env:AI_API_KEY = "your-key"`.

Open `http://localhost:5173`. The Vite dev server forwards `/api` calls to the backend at `http://127.0.0.1:8000`, so no extra setup is needed.

## Run as one website (production)

Build the frontend once; the backend then serves the website and the API together:

```powershell
cd frontend
npm run build
cd ..\backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

Open `http://localhost:8000`.

Or with Docker:

```bash
docker build -t lexguard-ai .
docker run -p 8000:8000 lexguard-ai
```

The image works on any host that runs a container (Render, Railway, Fly.io, Azure App Service, Google Cloud Run and so on). It listens on `$PORT`, default 8000.

### Deploy on Render

1. In Render, choose **New > Blueprint** and select this repository. `render.yaml` creates the web service.
2. Create a free Gemini API key at [Google AI Studio](https://aistudio.google.com/apikey).
3. In the service's **Environment** tab, set `AI_API_KEY` to that key and save. The site restarts with the AI features switched on.

The free plan sleeps after about 15 minutes without visitors, and its disk is wiped on every restart, so saved accounts and reports do not last there. For lasting history, attach a persistent disk (paid plan) and point `DATABASE_PATH` at it.

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated origins allowed to call the API from another domain |
| `MAX_UPLOAD_MB` | `10` | Largest accepted upload |
| `MAX_TEXT_CHARS` | `200000` | Longest accepted document text |
| `FRONTEND_DIST` | `../frontend/dist` | Built site the backend serves |
| `AI_API_KEY` | empty | Key for the AI provider. Without it the AI features are hidden. Set it on the host, never in the repository. |
| `AI_PROVIDER` | `gemini` | `gemini`, `openai` or `groq`; picks the default address and model |
| `AI_MODEL` | provider default (`gemini-3.5-flash-lite`) | Model name |
| `AI_BASE_URL` | provider default | Any OpenAI-compatible chat completions API |
| `AI_REQUESTS_PER_MINUTE` | `10` | AI requests allowed per visitor per minute |
| `DATABASE_PATH` | `backend/data/lexguard.db` | SQLite file for accounts and saved reports. Put it on a persistent disk in production. |
| `ACCOUNTS_ENABLED` | `true` | Set to `false` to switch accounts off |
| `OCR_LANGUAGES` | `eng+hin+kan+tam+tel+mar` | Tesseract languages used for scans |
| `VITE_API_URL` (frontend build) | empty | Set only when the API lives on a different domain from the site; see `frontend/.env.example` |

## Checks

```powershell
cd backend; python -m pytest
cd frontend; npm run lint; npm run build
```

## What belongs in Git

Commit source code, `package.json`, `package-lock.json`, `requirements.txt`, test code, and small anonymised training datasets when they are legally shareable. Never commit `.env` files, virtual environments, dependency folders, uploaded documents, or private data.

Generated ML model files (`.pkl`, `.joblib`, `.h5`, `.keras`, `.onnx`) are ignored. If the team needs to share a large trained model, use Git LFS or a versioned release and document where to obtain it. Keep the training script and any small, non-sensitive dataset in the repository.

## Team workflow

Keep `main` stable. Create a branch for each focused change, push it, and open a pull request for another member to review before merging.

```text
feature/frontend-ui       # React screens and styling
feature/document-analysis # File extraction and backend endpoints
feature/risk-rules        # analyzer.py rules and tests
feature/ml-training       # Future training code and approved dataset
```

Before starting work, update your copy of `main`. Before opening a pull request, run the relevant backend and frontend checks, describe the change, and resolve any merge conflicts on your branch rather than directly on `main`.
