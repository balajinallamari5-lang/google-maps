# Google Maps AI – Your Intelligent Travel Planning Assistant

**Google Maps AI** is a full-stack intelligent travel planning capstone application that combines live **Google Maps Platform** mapping, routing, and place discovery with **Gemini AI** itinerary generation, **Google Maps grounding**, **deterministic budget arithmetic**, **Firebase Authentication**, and **Cloud SQL (PostgreSQL)**.

## Dual-Runtime Architecture

To support both live interactive hosting inside AI Studio and standalone academic/Cloud Run deployment, the repository cleanly separates two backend runtimes:

1. **Live Web Application (Active in AI Studio):**
   - **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, `@vis.gl/react-google-maps`, Recharts, Lucide icons.
   - **Backend:** Express (`server.ts`) with TypeScript, Drizzle ORM (`pg`), Firebase Admin SDK token verification, and the `@google/genai` Interactions API (`gemini-helium`).
   - **Database:** Cloud SQL for PostgreSQL (9 relational tables with UUID primary keys, foreign keys, unique constraints, and timezone-aware timestamps).
2. **Companion Python Backend (`/backend` — Separately Deployable):**
   - FastAPI, Pydantic v2, SQLAlchemy 2.x, Argon2 + JWT authentication, modular Google ADK `TravelPlanningAgent`, Google Maps MCP client (`https://mapstools.googleapis.com/mcp`), deterministic Python budget calculator, Dockerfile, and Pytest suite.

## Key Features

- **Interactive Map & Route Planner:** Live Google Maps JavaScript API (`AdvancedMarker`, `Pin`, `InfoWindow`), modern `Routes API` route computation and polyline rendering, and `Places API (New)` autocomplete & text search.
- **Grounded AI Travel Assistant:** Conversational trip assistant powered by Gemini Interactions API with Google Maps grounding and source citation links.
- **Deterministic Budget Calculator:** All sums, remainders, and over-budget checks run via deterministic arithmetic in TypeScript (`src/lib/budget.ts`) and Python (`backend/app/services/budget_calculator.py`) — never delegated to LLM math.
- **Safe AI Refinement:** Refining an existing itinerary previews proposed changes before overwriting saved plans.
- **Transparent Data Labels:** Every place, route, and trip item clearly distinguishes `Verified Google Maps`, `AI suggestion`, `Demo sample`, or `Unverified`.
- **Cloud Persistence & Auth:** Google Sign-In via Firebase Authentication with ownership-scoped CRUD across 9 PostgreSQL tables.

## Repository Structure

```text
├── src/
│   ├── components/
│   │   ├── maps/         # Google Maps Platform wrappers & Places search
│   │   ├── pages/        # Landing, Dashboard, Plan Trip, Assistant, Explore, Map, Trips, Library, Auth
│   │   └── ui/           # Verification labels, dialogs, toasts
│   ├── data/             # Clearly labeled demo samples & generated asset references
│   ├── db/               # Drizzle ORM schema (9 tables), pool config, CRUD queries
│   ├── lib/              # Deterministic budget math, Firebase client & admin setup
│   ├── middleware/       # Express Bearer token verification
│   └── types/            # Shared TypeScript interfaces
├── server.ts             # Live Express API + Gemini Interactions API + Vite/static host
├── backend/              # Separately deployable FastAPI + Google ADK + Maps MCP backend
└── docs/                 # Academic capstone documentation & Mermaid diagrams
```

## Environment Variables

Configure runtime variables securely in the host environment (never commit real secrets):

- `GEMINI_API_KEY`: Server-side Gemini API key used by `server.ts`.
- `VITE_GOOGLE_MAPS_API_KEY`: Browser-side Maps JavaScript API key (restrict by HTTP referrer & APIs).
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`: Cloud SQL PostgreSQL connection parameters.
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`: Used only for Drizzle schema migration tooling.
- `APP_URL`: Public application URL.

## Verification & Documentation

- Run `npm run build` to build the Vite production bundle.
- Run `npm run lint` to run TypeScript checking.
- See `/docs/system-architecture.md`, `/docs/database-design.md`, `/docs/api-documentation.md`, and `/docs/deployment.md` for full capstone documentation and Mermaid diagrams.
