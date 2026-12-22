# Google Maps AI — Companion Python FastAPI Backend

This directory contains the **separately deployable** Python companion backend designed for Google Cloud Run.

> **Runtime Note:** Inside AI Studio Build, the live application runs on the Node.js Express (`server.ts`) + Cloud SQL PostgreSQL + Firebase Authentication runtime. This `/backend` package mirrors the same 9-table PostgreSQL domain schema using SQLAlchemy 2.x, Pydantic v2, Argon2 + JWT auth, a modular Google ADK `TravelPlanningAgent`, and the Google Maps MCP client (`https://mapstools.googleapis.com/mcp`).

## Local Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
```

## Required Environment Variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | SQLAlchemy PostgreSQL URL (`postgresql+psycopg://...`) |
| `JWT_SECRET_KEY` | Cryptographically random secret for signing JWT access tokens |
| `GEMINI_API_KEY` | Server-side Gemini API key |
| `GOOGLE_MAPS_API_KEY` | Server-side Google Maps Platform API key for MCP (`X-Goog-Api-Key`) |
| `MAPS_MCP_ENDPOINT` | Defaults to `https://mapstools.googleapis.com/mcp` |
| `ALLOWED_ORIGINS` | JSON array of allowed CORS origins |

## Running Tests

```bash
pytest -v
```

## Deploying to Google Cloud Run

```bash
gcloud run deploy google-maps-ai-fastapi \
  --source ./backend \
  --region asia-south1 \
  --allow-unauthenticated
```
