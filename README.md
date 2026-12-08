# Anand Thombre — Portfolio

A responsive personal portfolio with a Next.js frontend and a Python/FastAPI backend.

## Project structure

```text
frontend/       Next.js App Router portfolio
backend/        FastAPI API and SQLite persistence
backend/data/   Local database (created automatically; ignored by Git)
```

## Requirements

- Node.js 20.9 or later and npm
- Python 3.10 or later

## Run locally on Windows

Open two Command Prompt windows from the project directory.

### Backend

```cmd
cd /d "C:\Users\prana\Desktop\My Portfolio\backend"
py -m venv .venv
.venv\Scripts\activate
python -m pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --env-file .env
```

The API is at <http://127.0.0.1:8000>; interactive documentation is at <http://127.0.0.1:8000/docs>. The SQLite database is created at `backend/data/portfolio.db` when the API starts.

### Frontend

```cmd
cd /d "C:\Users\prana\Desktop\My Portfolio\frontend"
npm install
copy .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. The frontend uses `NEXT_PUBLIC_API_URL` from `frontend/.env.local` (defaults to `http://localhost:8000`).

## Features

- Responsive portfolio with collapsible navigation, persistent Glass Mode, profile, skills, projects, education, internships, certificates, and contact links.
- Review, suggestion, and contact forms backed by SQLite, with input validation, a honeypot, and per-process request limits.
- Gemini-powered portfolio Q&A and speaking-practice feedback. Both features require a Google AI Studio API key in the backend environment; voice recordings are sent to Gemini only after the user confirms consent and are not saved by the backend.
- Reviews are private until approved. To approve a review, inspect the local database and set its `approved` field to `1`; the public API only returns approved reviews.
- The hero loads `frontend/public/profile-photo.jpg` when present and falls back to initials when the photo is absent. Add Anand's supplied photo at that path.

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/reviews` | List approved reviews |
| POST | `/api/reviews` | Submit a review for moderation |
| POST | `/api/suggestions` | Save a private suggestion |
| POST | `/api/contact` | Save a contact message |
| POST | `/api/assistant/chat` | Answer a portfolio or general question with Gemini |
| POST | `/api/coach/analyze` | Transcribe and provide feedback on an opted-in audio recording |

## Environment configuration

Copy the relevant example files before local development:

- `backend/.env.example` — `FRONTEND_ORIGINS`, `DATABASE_PATH`, `GEMINI_API_KEY`, and `GEMINI_MODEL`
- `frontend/.env.example` — `NEXT_PUBLIC_API_URL`

Set `GEMINI_API_KEY` in `backend/.env` to enable AI chat and speaking feedback. Create a key in [Google AI Studio](https://aistudio.google.com/apikey), then restart the backend. Gemini free-tier content may be reviewed or used to improve services; do not submit private, sensitive, or confidential information. The API key remains on the backend. Audio is sent only after explicit consent and is not stored by the backend; the frontend keeps practice history in the current browser.

The backend validates and stores form submissions in SQLite. Reviews remain hidden until approved. In-memory request limits are a basic safeguard; configure a gateway/WAF rate limit for public production deployments.

## Deployment notes

For local containers, run `docker compose up --build` from the project root. Set `GEMINI_API_KEY` in the project-root `.env` file when using Compose; for direct local backend runs, use `backend/.env`. The frontend and backend Dockerfiles can also be deployed as separate services. Set `NEXT_PUBLIC_API_URL` to the public API URL at frontend build time, and set `FRONTEND_ORIGINS` to the deployed frontend origin on the backend. SQLite is suitable for local development; use a managed persistent database for production deployments where the host filesystem is ephemeral or runs multiple instances. No service is deployed by this starter; deployment requires your hosting accounts and configuration.
