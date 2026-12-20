# LexGuard AI

LexGuard AI is a full-stack legal-document risk analyser. The React frontend accepts a PDF or DOCX document, and the FastAPI backend extracts its text and returns the rule-based analysis. In production the backend also serves the built website, so the whole site runs from one server or one Docker container.

## Features

- Upload a PDF or DOCX (drag and drop or browse), paste text, or try the built-in sample contract
- Overall risk score and level, risk distribution, and every flagged clause with the triggering phrase highlighted
- Filter clauses by risk level, print or save the report as PDF, or download it as JSON
- "How it works", "What we check" and FAQ sections, and a printable report layout
- Upload limits (10 MB, 200,000 characters) and clear error messages; documents are never stored

## Project layout

```text
LexGuard-AI/
��� backend/
�   ��� analyzer.py            # Risk-analysis rules
�   ��� main.py                # FastAPI API, document extraction, serves the built site
�   ��� requirements.txt       # Python dependencies
�   ��� requirements-dev.txt   # Adds pytest for the tests
�   ��� tests/                 # Analyzer and API tests
��� frontend/                  # Vite + React client
�   ��� src/components/        # Navbar, Hero, Analyzer, Results, info sections
��� Dockerfile                 # One container for the website and the API
��� .gitignore
��� README.md
```

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/analyze` | Analyze an uploaded PDF or DOCX (`file` form field). `/analyze` still works. |
| `POST` | `/api/analyze-text` | Analyze JSON `{"text": "...", "title": "..."}` |
| `GET` | `/api/health` | Health check |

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

### Put it online (Render, free)

The repository includes `render.yaml`, so Render can set everything up in a few clicks:

1. Sign in at [render.com](https://render.com) with your GitHub account (no card needed for the free plan).
2. Choose **New > Blueprint**, allow Render to see this repository, and select it.
3. Click **Apply**. Render builds the Dockerfile and gives the site a public address such as `https://lexguard-ai.onrender.com`.

Every push to `main` redeploys the site. On the free plan the site sleeps after about 15 minutes without visitors, so the first visit afterwards takes up to a minute to load.

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated origins allowed to call the API from another domain |
| `MAX_UPLOAD_MB` | `10` | Largest accepted upload |
| `MAX_TEXT_CHARS` | `200000` | Longest accepted document text |
| `FRONTEND_DIST` | `../frontend/dist` | Built site the backend serves |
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
