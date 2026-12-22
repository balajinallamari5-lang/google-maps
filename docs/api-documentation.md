# API Documentation

## Live Express API (`server.ts`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Live service availability status |
| `POST` | `/api/v1/budget/calculate` | Public | Deterministic server-side budget math |
| `GET` | `/api/v1/auth/me` | Bearer | Current authenticated traveler profile |
| `PUT` | `/api/v1/users/profile` | Bearer | Update traveler display name |
| `PUT` | `/api/v1/users/preferences` | Bearer | Update currency, travel style, interests |
| `GET` | `/api/v1/trips` | Bearer | List authenticated user's trips |
| `POST` | `/api/v1/trips` | Bearer | Create trip with days & places |
| `DELETE` | `/api/v1/trips/:id` | Bearer | Delete an owned trip |
| `GET` | `/api/v1/favorites` | Bearer | List saved favorite places |
| `POST` | `/api/v1/favorites` | Bearer | Add a favorite place |
| `DELETE` | `/api/v1/favorites/:id` | Bearer | Remove an owned favorite place |
| `GET` | `/api/v1/saved-plans` | Bearer | List saved AI travel plans |
| `POST` | `/api/v1/saved-plans` | Bearer | Save a generated travel plan |
| `GET` | `/api/v1/ai/conversations` | Bearer | List chat history |
| `POST` | `/api/v1/ai/chat` | Optional | Grounded Gemini chat with Google Maps citations |
| `POST` | `/api/v1/ai/generate-itinerary` | Optional | Structured itinerary JSON + server budget math |
| `POST` | `/api/v1/ai/refine-itinerary` | Optional | Non-destructive revision preview |

## Companion FastAPI Backend (`/backend/app/main.py`)

Exposes `/health`, `/api/v1/budget/calculate`, `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/users/me`, `/api/v1/users/preferences`, `/api/v1/trips`, `/api/v1/favorites`, `/api/v1/places/search` (Maps MCP), and `/api/v1/ai/plan-trip` (ADK agent orchestration).
