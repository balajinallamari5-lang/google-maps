# Testing Guide

## Frontend & Node.js Checks
- **Type Check:** `npm run lint`
- **Production Build:** `npm run build`
- **Manual Smoke Flows:**
  1. Sign in with Google and confirm `/api/v1/auth/me` returns profile data.
  2. Calculate a budget both under and over the target limit to verify deterministic math.
  3. Generate an itinerary, preview an AI refinement, and verify existing data stays unchanged until confirmed.
  4. Verify Explore Places and Interactive Map display clear verification labels (`Verified Google Maps` vs `Demo sample`).

## Companion FastAPI Backend Tests (`/backend`)
A Pytest suite lives at `/backend/app/tests/test_budget_and_api.py`, covering:
- Deterministic budget math (under budget, over budget, negative-input rejection)
- Argon2 password hashing & verification
- `/health` and `/api/v1/budget/calculate` API endpoints
- Graceful `unverified` fallback when Google Maps MCP is unconfigured

Run locally with:
```bash
cd backend
pytest -v
```
