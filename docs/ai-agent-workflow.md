# AI Agent Workflow

## Separation of Responsibilities
1. **Language & Planning (`Gemini API` / `TravelPlanningAgent`):** Interprets natural-language travel prompts, extracts constraints (origin, destination, duration, budget, interests), and suggests daily itineraries.
2. **Geospatial Verification (`Google Maps Platform` / `Maps MCP`):** Supplies real-world place data, route distance/duration, and grounded map citation URLs.
3. **Budget Arithmetic (`budget.ts` / `budget_calculator.py`):** Performs exact addition, subtraction, and over-budget checks deterministically in application code.
4. **Safe Refinement Gate:** Refinements return a proposed revision object alongside the original trip; the UI requires explicit confirmation before replacing saved records.
