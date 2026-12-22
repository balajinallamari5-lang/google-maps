"""Modular Google ADK TravelPlanningAgent orchestration wrapper.

Separates LLM-driven reasoning from deterministic arithmetic (BudgetCalculator)
and live geospatial verification (GoogleMapsMcpClient).
"""

from dataclasses import dataclass, field
from typing import Any

from app.mcp.maps_mcp_client import GoogleMapsMcpClient
from app.services.budget_calculator import BudgetInput, calculate_budget

SYSTEM_INSTRUCTION = """You are Google Maps AI, an intelligent travel planning assistant.
Rules:
1. Never invent live opening hours, distances, or exact ticket prices.
2. Mark AI-suggested items clearly as "ai_suggestion" unless verified by Google Maps MCP.
3. Delegate all budget arithmetic to the deterministic calculate_trip_budget tool.
4. Return structured, realistic day-by-day itineraries tailored to traveler budget and pace.
"""


@dataclass
class TravelAgentConfig:
    name: str = "TravelPlanningAgent"
    model: str = "gemini-2.5-flash"
    instruction: str = SYSTEM_INSTRUCTION
    tools: list[str] = field(
        default_factory=lambda: [
            "search_places_mcp",
            "compute_routes_mcp",
            "calculate_trip_budget",
        ]
    )


class TravelPlanningAgent:
    """Orchestrates Google ADK-compatible planning tools and Maps MCP verification."""

    def __init__(self, mcp_client: GoogleMapsMcpClient | None = None) -> None:
        self.config = TravelAgentConfig()
        self.mcp = mcp_client or GoogleMapsMcpClient()

    def run_budget_tool(self, payload: dict[str, Any]) -> dict[str, Any]:
        result = calculate_budget(BudgetInput(**payload))
        return result.model_dump()

    async def plan_trip(
        self,
        origin: str,
        destination: str,
        duration_days: int,
        budget: float,
        currency: str = "INR",
        travelers: int = 2,
    ) -> dict[str, Any]:
        route_result = await self.mcp.compute_routes(origin, destination)
        places_result = await self.mcp.search_places(f"top attractions in {destination}")

        # Deterministic allocation percentages computed in Python (never by an LLM).
        allocated = self.run_budget_tool(
            {
                "total_budget": budget,
                "transportation": budget * 0.25,
                "accommodation": budget * 0.35,
                "food": budget * 0.20,
                "activities": budget * 0.12,
                "other": budget * 0.08,
                "currency": currency,
            }
        )

        return {
            "agent": self.config.name,
            "origin": origin,
            "destination": destination,
            "duration_days": duration_days,
            "travelers": travelers,
            "budget_breakdown": allocated,
            "route_verification": {
                "status": route_result.verification_status,
                "message": route_result.message,
                "data": route_result.data,
            },
            "places_verification": {
                "status": places_result.verification_status,
                "message": places_result.message,
                "data": places_result.data,
            },
            "note": (
                "Connect google-adk Runner and GEMINI_API_KEY in Cloud Run to stream "
                "multi-turn ADK agent responses."
            ),
        }
