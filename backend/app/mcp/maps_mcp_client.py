"""Google Maps Grounding Lite MCP client with graceful fallback.

Communicates with Google Maps MCP (`https://mapstools.googleapis.com/mcp`) using
the `X-Goog-Api-Key` header. Never fabricates live Google Maps verification when
the API key or endpoint is unavailable.
"""

from dataclasses import dataclass
from typing import Any
import httpx

from app.config import settings


@dataclass
class McpToolResult:
    available: bool
    verification_status: str
    data: dict[str, Any]
    message: str


class GoogleMapsMcpClient:
    """Thin JSON-RPC 2.0 client for the Google Maps MCP endpoint."""

    def __init__(
        self,
        endpoint: str | None = None,
        api_key: str | None = None,
        timeout_seconds: float = 15.0,
    ) -> None:
        self.endpoint = endpoint or settings.maps_mcp_endpoint
        self.api_key = api_key if api_key is not None else settings.google_maps_api_key
        self.timeout_seconds = timeout_seconds

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key and self.endpoint)

    async def _call_tool(self, tool_name: str, arguments: dict[str, Any]) -> McpToolResult:
        if not self.is_configured:
            return McpToolResult(
                available=False,
                verification_status="unverified",
                data={},
                message="Google Maps MCP is not configured (missing GOOGLE_MAPS_API_KEY).",
            )

        payload = {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": {
                "name": tool_name,
                "arguments": arguments,
            },
        }
        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": self.api_key,
        }

        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.post(self.endpoint, json=payload, headers=headers)
                response.raise_for_status()
                body = response.json()
        except httpx.HTTPError as exc:
            return McpToolResult(
                available=False,
                verification_status="unverified",
                data={},
                message=f"Google Maps MCP request unavailable: {exc.__class__.__name__}",
            )

        if "error" in body:
            return McpToolResult(
                available=False,
                verification_status="unverified",
                data={"error": body["error"]},
                message="Google Maps MCP returned a tool error.",
            )

        return McpToolResult(
            available=True,
            verification_status="verified_google_maps",
            data=body.get("result", {}),
            message="Verified via Google Maps MCP.",
        )

    async def search_places(self, text_query: str, location_bias: dict[str, Any] | None = None) -> McpToolResult:
        args: dict[str, Any] = {"textQuery": text_query}
        if location_bias:
            args["locationBias"] = location_bias
        return await self._call_tool("search_places", args)

    async def compute_routes(
        self,
        origin: str,
        destination: str,
        travel_mode: str = "DRIVE",
    ) -> McpToolResult:
        return await self._call_tool(
            "compute_routes",
            {
                "origin": {"address": origin},
                "destination": {"address": destination},
                "travelMode": travel_mode,
            },
        )
