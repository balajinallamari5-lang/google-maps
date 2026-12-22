# System Architecture

## High-Level Architecture Diagram

```mermaid
flowchart TB
    User["Traveler (Browser)"] --> ReactUI["React 19 + TypeScript + Vite SPA"]
    ReactUI -->|"Maps JS API, Places (New), Routes API"| GMP["Google Maps Platform"]
    ReactUI -->|"Google Sign-In"| FBAuth["Firebase Authentication"]
    ReactUI -->|"REST + Bearer ID Token"| Express["Live Express Server (server.ts)"]

    Express -->|"verifyIdToken()"| FBAdmin["Firebase Admin SDK"]
    Express -->|"Parameterized Drizzle Queries"| CloudSQL[("Cloud SQL (PostgreSQL) — 9 Tables")]
    Express -->|"Deterministic Math"| BudgetTS["Budget Calculator (TS)"]
    Express -->|"Interactions API + google_maps grounding"| Gemini["Gemini API (gemini-helium)"]

    subgraph Companion["Separately Deployable Companion (/backend)"]
        FastAPI["FastAPI Service (Cloud Run)"] --> ADK["Google ADK TravelPlanningAgent"]
        FastAPI --> BudgetPY["Deterministic Budget Calculator (Python)"]
        FastAPI --> SA[("SQLAlchemy 2.x PostgreSQL")]
        ADK --> MCP["Google Maps MCP (mapstools.googleapis.com/mcp)"]
    end
```

## Request & Data Flow

```mermaid
sequenceDiagram
    actor U as Traveler
    participant FE as React SPA
    participant BE as Express API (server.ts)
    participant AI as Gemini Interactions API
    participant DB as Cloud SQL (PostgreSQL)

    U->>FE: Submit trip parameters & budget
    FE->>BE: POST /api/v1/ai/generate-itinerary (Bearer Token)
    BE->>BE: Verify Firebase ID Token & validate input (Zod)
    BE->>AI: Request structured itinerary JSON
    AI-->>BE: Proposed days, places & tips
    BE->>BE: Run deterministic calculateBudget()
    BE-->>FE: Itinerary + verified budget math + AI labels
    U->>FE: Confirm save
    FE->>BE: POST /api/v1/trips
    BE->>DB: Insert trip, itinerary_days, itinerary_places
    DB-->>BE: Persisted UUID records
    BE-->>FE: Saved trip response
```
