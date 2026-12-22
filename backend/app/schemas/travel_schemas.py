from datetime import datetime
from typing import Any
from uuid import UUID
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=120)


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    full_name: str
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class UserPreferenceUpdate(BaseModel):
    default_currency: str = Field(default="INR", min_length=3, max_length=3)
    travel_style: str = Field(default="Balanced", max_length=60)
    preferred_transport: str = Field(default="Road Trip (Car)", max_length=80)
    accommodation_style: str = Field(default="Mid-range Hotel", max_length=80)
    interests: list[str] = Field(default_factory=list)


class TripCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    origin: str = Field(min_length=2, max_length=160)
    destination: str = Field(min_length=2, max_length=160)
    duration_days: int = Field(ge=1, le=30, default=3)
    travelers: int = Field(ge=1, le=20, default=2)
    budget: int = Field(ge=0, default=10000)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    budget_breakdown: dict[str, Any] = Field(default_factory=dict)
    travel_tips: list[str] = Field(default_factory=list)


class TripResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    origin: str
    destination: str
    duration_days: int
    travelers: int
    budget: int
    currency: str
    status: str
    is_demo: bool
    budget_breakdown: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class FavoriteCreateRequest(BaseModel):
    place_key: str = Field(min_length=1, max_length=255)
    name: str = Field(min_length=1, max_length=200)
    category: str = Field(default="Destination", max_length=80)
    address: str = Field(default="", max_length=400)
    verification_status: str = Field(default="demo_sample", max_length=40)


class AgentPlanRequest(BaseModel):
    origin: str = Field(min_length=2, max_length=160)
    destination: str = Field(min_length=2, max_length=160)
    duration_days: int = Field(ge=1, le=30, default=3)
    travelers: int = Field(ge=1, le=20, default=2)
    budget: float = Field(ge=0, default=15000)
    currency: str = Field(default="INR", min_length=3, max_length=3)
