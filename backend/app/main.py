from uuid import UUID
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.agents.travel_agent import TravelPlanningAgent
from app.config import settings
from app.database import get_db
from app.mcp.maps_mcp_client import GoogleMapsMcpClient
from app.models.travel_models import FavoritePlace, Trip, User, UserPreference
from app.schemas.travel_schemas import (
    AgentPlanRequest,
    FavoriteCreateRequest,
    TokenResponse,
    TripCreateRequest,
    TripResponse,
    UserLoginRequest,
    UserPreferenceUpdate,
    UserRegisterRequest,
    UserResponse,
)
from app.security.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.services.budget_calculator import BudgetInput, BudgetResult, calculate_budget

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "Separately deployable FastAPI + SQLAlchemy 2.x + Google ADK + Google Maps MCP "
        "companion backend for Google Maps AI."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["System"])
def health_check() -> dict[str, object]:
    mcp_client = GoogleMapsMcpClient()
    return {
        "status": "ok",
        "service": "google-maps-ai-fastapi",
        "environment": settings.environment,
        "maps_mcp_configured": mcp_client.is_configured,
        "gemini_configured": bool(settings.gemini_api_key),
    }


@app.post("/api/v1/budget/calculate", response_model=BudgetResult, tags=["Budget"])
def calculate_trip_budget(payload: BudgetInput) -> BudgetResult:
    return calculate_budget(payload)


@app.post("/api/v1/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, tags=["Auth"])
def register_user(payload: UserRegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")
    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
    )
    user.preferences = UserPreference()
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(str(user.id), {"email": user.email})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@app.post("/api/v1/auth/login", response_model=TokenResponse, tags=["Auth"])
def login_user(payload: UserLoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    token = create_access_token(str(user.id), {"email": user.email})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@app.get("/api/v1/users/me", response_model=UserResponse, tags=["Users"])
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@app.put("/api/v1/users/preferences", tags=["Users"])
def update_preferences(
    payload: UserPreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    prefs = current_user.preferences or UserPreference(user_id=current_user.id)
    prefs.default_currency = payload.default_currency.upper()
    prefs.travel_style = payload.travel_style
    prefs.preferred_transport = payload.preferred_transport
    prefs.accommodation_style = payload.accommodation_style
    prefs.interests = payload.interests
    db.add(prefs)
    db.commit()
    return {"status": "updated", "default_currency": prefs.default_currency}


@app.get("/api/v1/trips", response_model=list[TripResponse], tags=["Trips"])
def list_trips(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[TripResponse]:
    trips = (
        db.query(Trip)
        .filter(Trip.user_id == current_user.id)
        .order_by(Trip.updated_at.desc())
        .all()
    )
    return [TripResponse.model_validate(t) for t in trips]


@app.post("/api/v1/trips", response_model=TripResponse, status_code=status.HTTP_201_CREATED, tags=["Trips"])
def create_trip(
    payload: TripCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TripResponse:
    trip = Trip(
        user_id=current_user.id,
        title=payload.title,
        origin=payload.origin,
        destination=payload.destination,
        duration_days=payload.duration_days,
        travelers=payload.travelers,
        budget=payload.budget,
        currency=payload.currency.upper(),
        budget_breakdown=payload.budget_breakdown,
        travel_tips=payload.travel_tips,
    )
    db.add(trip)
    db.commit()
    db.refresh(trip)
    return TripResponse.model_validate(trip)


@app.delete("/api/v1/trips/{trip_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Trips"])
def delete_trip(
    trip_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    trip = db.query(Trip).filter(Trip.id == trip_id, Trip.user_id == current_user.id).first()
    if not trip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")
    db.delete(trip)
    db.commit()


@app.get("/api/v1/favorites", tags=["Favorites"])
def list_favorites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    rows = db.query(FavoritePlace).filter(FavoritePlace.user_id == current_user.id).all()
    return [
        {
            "id": str(row.id),
            "place_key": row.place_key,
            "name": row.name,
            "category": row.category,
            "address": row.address,
            "verification_status": row.verification_status,
        }
        for row in rows
    ]


@app.post("/api/v1/favorites", status_code=status.HTTP_201_CREATED, tags=["Favorites"])
def add_favorite(
    payload: FavoriteCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    existing = (
        db.query(FavoritePlace)
        .filter(FavoritePlace.user_id == current_user.id, FavoritePlace.place_key == payload.place_key)
        .first()
    )
    if existing:
        return {"id": str(existing.id), "place_key": existing.place_key, "status": "exists"}
    fav = FavoritePlace(
        user_id=current_user.id,
        place_key=payload.place_key,
        name=payload.name,
        category=payload.category,
        address=payload.address,
        verification_status=payload.verification_status,
    )
    db.add(fav)
    db.commit()
    db.refresh(fav)
    return {"id": str(fav.id), "place_key": fav.place_key, "status": "created"}


@app.get("/api/v1/places/search", tags=["Maps MCP"])
async def search_places_mcp(q: str = Query(..., min_length=2, max_length=200)) -> dict[str, object]:
    client = GoogleMapsMcpClient()
    result = await client.search_places(q)
    return {
        "query": q,
        "available": result.available,
        "verification_status": result.verification_status,
        "message": result.message,
        "data": result.data,
    }


@app.post("/api/v1/ai/plan-trip", tags=["AI Agent"])
async def run_agent_plan(payload: AgentPlanRequest) -> dict[str, object]:
    agent = TravelPlanningAgent()
    return await agent.plan_trip(
        origin=payload.origin,
        destination=payload.destination,
        duration_days=payload.duration_days,
        budget=payload.budget,
        currency=payload.currency,
        travelers=payload.travelers,
    )
