"""Trip discovery, seed catalog, planning, budget, Hot Picks, and auth router."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Header, HTTPException

from auth_engine import get_user_by_token, login_user, logout_token, signup_user
from budget_engine import calculate_group_budget
from planner_engine import plan_by_budget, plan_by_vibe
from route_engine import build_itinerary_details
from schemas import (
    BudgetOptionsRequest,
    BudgetRecalculateRequest,
    ItineraryLogisticsRequest,
    LoginRequest,
    SignupRequest,
    TrendingPickRecordRequest,
    VibePlanRequest,
)
from trending_engine import get_trending_picks, record_selection

SEED_PATH = Path(__file__).resolve().parent.parent / "data" / "north_bengal_seed.json"

router = APIRouter()


def load_seed() -> dict:
    if not SEED_PATH.exists():
        return {
            "destinations": [],
            "corridors": [],
            "stays_and_dining": [],
            "transport_options": [],
            "emergency_directory": {},
            "essentials_pois": [],
        }
    with SEED_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def _extract_bearer(authorization: Optional[str]) -> str:
    if not authorization:
        return ""
    stripped = authorization.strip()
    if stripped.lower() == "bearer":
        return ""
    parts = stripped.split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return stripped


@router.get("/api/destinations")
def get_destinations():
    return {"destinations": load_seed().get("destinations", [])}


@router.get("/api/corridors")
def get_corridors():
    return {"corridors": load_seed().get("corridors", [])}


@router.get("/api/stays-dining")
def get_stays_dining():
    return {"stays_and_dining": load_seed().get("stays_and_dining", [])}


@router.get("/api/transport")
def get_transport():
    return {"transport_options": load_seed().get("transport_options", [])}


@router.post("/api/auth/signup")
def auth_signup(req: SignupRequest):
    try:
        return signup_user(
            name=req.name,
            email=req.email,
            password=req.password,
            home_city=req.home_city,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/api/auth/login")
def auth_login(req: LoginRequest):
    try:
        return login_user(email=req.email, password=req.password)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@router.get("/api/auth/me")
def auth_me(authorization: Optional[str] = Header(default=None)):
    user = get_user_by_token(_extract_bearer(authorization))
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    return {"user": user}


@router.post("/api/auth/logout")
def auth_logout(authorization: Optional[str] = Header(default=None)):
    logout_token(_extract_bearer(authorization))
    return {"logged_out": True}


@router.post("/api/plan/vibe")
def plan_from_vibe(req: VibePlanRequest):
    return plan_by_vibe(
        prompt=req.prompt,
        origin=req.origin,
        origin_lat=req.origin_lat,
        origin_lng=req.origin_lng,
        days=req.days,
        travelers=req.travelers,
        budget_inr=req.budget_inr,
        age_group=req.age_group,
        food_pref=req.food_pref,
        budget_per_person_inr=req.budget_per_person_inr,
        total_budget_inr=req.total_budget_inr,
        strict_budget=req.strict_budget,
        seed=load_seed(),
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )


@router.post("/api/plan/budget-options")
def plan_from_budget(req: BudgetOptionsRequest):
    result = plan_by_budget(
        budget_inr=req.budget_inr,
        travelers=req.travelers,
        days=req.days,
        age_group=req.age_group,
        origin=req.origin,
        food_pref=req.food_pref,
        vibe=req.vibe,
        origin_lat=req.origin_lat,
        origin_lng=req.origin_lng,
        preferred_destination=req.preferred_destination,
        destination=req.destination,
        dest_lat=req.dest_lat,
        dest_lng=req.dest_lng,
        strict_budget=req.strict_budget,
        budget_per_person_inr=req.budget_per_person_inr,
        total_budget_inr=req.total_budget_inr,
        seed=load_seed(),
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )
    return {"query": req.model_dump(), **result}


@router.post("/api/budget/recalculate")
def recalculate_budget(req: BudgetRecalculateRequest):
    return calculate_group_budget(
        members=[m.model_dump() for m in req.members],
        days=req.days,
        base_daily_stay_inr=req.base_daily_stay_inr,
        base_daily_food_per_person_inr=req.base_daily_food_per_person_inr,
        base_daily_transport_inr=req.base_daily_transport_inr,
        base_activities_per_person_inr=req.base_activities_per_person_inr,
        distance_km=req.distance_km,
        destination=req.destination,
        budget_per_person_inr=req.budget_per_person_inr,
        total_budget_inr=req.total_budget_inr,
        tier=req.tier,
    )


@router.get("/api/trending-picks")
def trending_picks(
    origin: str = "Siliguri",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
):
    return get_trending_picks(origin=origin, lat=lat, lng=lng)


@router.post("/api/trending-picks/record")
def record_trending_pick_endpoint(req: TrendingPickRecordRequest):
    if not req.destination_name.strip():
        raise HTTPException(status_code=400, detail="destination_name is required.")
    return record_selection(
        destination_id=req.destination_id,
        destination_name=req.destination_name,
        origin=req.origin,
        room_code=(req.room_code or "").strip().upper() or "LOCAL-DRAFT",
    )


@router.post("/api/itinerary/details")
def itinerary_details_endpoint(req: ItineraryLogisticsRequest):
    return build_itinerary_details(
        origin=req.origin,
        destination=req.destination,
        days=req.days,
        budget_inr=req.budget_inr,
        food_pref=req.food_pref,
        stay_and_dine_only=req.stay_and_dine_only,
        origin_lat=req.origin_lat,
        origin_lng=req.origin_lng,
        dest_lat=req.dest_lat,
        dest_lng=req.dest_lng,
        travelers=req.travelers,
        age_group=req.age_group,
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )
