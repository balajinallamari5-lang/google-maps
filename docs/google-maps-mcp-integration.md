# Google Maps & MCP Integration

## Live Browser Integration
The active React SPA uses `@vis.gl/react-google-maps` with:
- **Maps JavaScript API:** Vector map rendering with `AdvancedMarker`, `Pin`, and `InfoWindow`.
- **Routes API:** Modern route calculation via `Route.computeRoutes()` with polyline rendering.
- **Places API (New):** Session-tokenized `AutocompleteSuggestion` and `Place.searchByText`.
- **Grounding with Google Maps (Server-Side):** Gemini Interactions API attaches the `google_maps` tool for conversational place citations.

## Companion Maps MCP Client
The `/backend/app/mcp/maps_mcp_client.py` module connects to the Google Maps Grounding Lite MCP server (`https://mapstools.googleapis.com/mcp`) using JSON-RPC 2.0 and the `X-Goog-Api-Key` header. If the key is absent or the endpoint cannot be reached, it gracefully returns `verification_status: "unverified"` rather than fabricating live map data.
