# Deployment Guide

## 1. Live Web Application (AI Studio / Node.js)
1. Provision Cloud SQL for PostgreSQL and configure discrete env vars (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`).
2. Configure `GEMINI_API_KEY` (server-side) and `VITE_GOOGLE_MAPS_API_KEY` (restricted by HTTP referrer and allowed APIs).
3. Run `npm run build` to compile the Vite bundle into `dist/`.
4. Run `npm start` (`tsx server.ts`) to serve both `/api/*` and the compiled SPA on port `3000`.

## 2. Companion Python FastAPI Backend (Google Cloud Run)
```bash
gcloud run deploy google-maps-ai-fastapi \
  --source ./backend \
  --region asia-south1 \
  --set-env-vars ENVIRONMENT=production \
  --allow-unauthenticated
```
Supply `DATABASE_URL`, `JWT_SECRET_KEY`, `GEMINI_API_KEY`, and `GOOGLE_MAPS_API_KEY` via Google Secret Manager in production.
