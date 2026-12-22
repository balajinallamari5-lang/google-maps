import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.mcp.maps_mcp_client import GoogleMapsMcpClient
from app.security.auth import hash_password, verify_password
from app.services.budget_calculator import BudgetInput, calculate_budget

client = TestClient(app)


def test_calculate_budget_within_limit() -> None:
    result = calculate_budget(
        BudgetInput(
            total_budget=10000,
            transportation=2500,
            accommodation=3500,
            food=2000,
            activities=1000,
            other=500,
            currency="inr",
        )
    )
    assert result.total_estimated == 9500.0
    assert result.remaining_budget == 500.0
    assert result.is_over_budget is False
    assert result.currency == "INR"


def test_calculate_budget_over_limit() -> None:
    result = calculate_budget(
        BudgetInput(
            total_budget=5000,
            transportation=2000,
            accommodation=2500,
            food=1000,
            activities=500,
            other=0,
            currency="USD",
        )
    )
    assert result.total_estimated == 6000.0
    assert result.remaining_budget == -1000.0
    assert result.is_over_budget is True


def test_budget_rejects_negative_values() -> None:
    with pytest.raises(Exception):
        BudgetInput(
            total_budget=-100,
            transportation=0,
            accommodation=0,
            food=0,
            activities=0,
            other=0,
        )


def test_password_hashing_argon2() -> None:
    digest = hash_password("StrongTravelPass#2026")
    assert digest != "StrongTravelPass#2026"
    assert verify_password("StrongTravelPass#2026", digest) is True
    assert verify_password("WrongPassword", digest) is False


def test_health_endpoint() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "google-maps-ai-fastapi"


def test_budget_endpoint_validation() -> None:
    response = client.post(
        "/api/v1/budget/calculate",
        json={
            "total_budget": 15000,
            "transportation": 3000,
            "accommodation": 5000,
            "food": 3000,
            "activities": 2000,
            "other": 1000,
            "currency": "INR",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total_estimated"] == 14000.0
    assert data["remaining_budget"] == 1000.0


@pytest.mark.asyncio
async def test_mcp_client_graceful_fallback_without_key() -> None:
    mcp = GoogleMapsMcpClient(api_key="")
    result = await mcp.search_places("Coorg coffee estates")
    assert result.available is False
    assert result.verification_status == "unverified"
