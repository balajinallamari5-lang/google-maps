from decimal import Decimal, ROUND_HALF_UP
from pydantic import BaseModel, Field


class BudgetInput(BaseModel):
    total_budget: float = Field(ge=0)
    transportation: float = Field(ge=0)
    accommodation: float = Field(ge=0)
    food: float = Field(ge=0)
    activities: float = Field(ge=0)
    other: float = Field(ge=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)


class BudgetResult(BaseModel):
    total_budget: float
    transportation: float
    accommodation: float
    food: float
    activities: float
    other: float
    total_estimated: float
    remaining_budget: float
    is_over_budget: bool
    currency: str


def _round_money(val: float) -> Decimal:
    return Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def calculate_budget(data: BudgetInput) -> BudgetResult:
    """Deterministic Python arithmetic budget calculation (never delegated to LLM math)."""
    total_budget = _round_money(data.total_budget)
    transportation = _round_money(data.transportation)
    accommodation = _round_money(data.accommodation)
    food = _round_money(data.food)
    activities = _round_money(data.activities)
    other = _round_money(data.other)

    total_estimated = transportation + accommodation + food + activities + other
    remaining = total_budget - total_estimated

    return BudgetResult(
        total_budget=float(total_budget),
        transportation=float(transportation),
        accommodation=float(accommodation),
        food=float(food),
        activities=float(activities),
        other=float(other),
        total_estimated=float(total_estimated),
        remaining_budget=float(remaining),
        is_over_budget=remaining < Decimal("0"),
        currency=data.currency.upper(),
    )
