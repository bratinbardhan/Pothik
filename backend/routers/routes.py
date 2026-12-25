"""Corridor routing, proactive checks, live geo, Fair Meet-Up, safety POIs, and weather router."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Request

from collab_safety_engine import fetch_nearby_safety
from crew_engine import solve_fair_meetup
from geo_live_engine import reverse_geocode, search_places
from logistics_pdf_engine import get_weather_and_packing
from middleware.rate_limit import enforce_rate_limit
from proactive_engine import evaluate_proactive_triggers
from route_engine import compute_corridor_routes, get_enroute_hub, replan_mid_trip
from schemas import (
    MeetupRequest,
    ProactiveCheckRequest,
    ProactiveCheckResponse,
    ReplanRequest,
    RouteRequest,
)

router = APIRouter()


@router.get("/api/geo/search")
def geo_search(
    q: str = "",
    limit: int = 5,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
):
    return {"query": q, "results": search_places(q, limit=limit, lat=lat, lng=lng)}


@router.get("/api/geo/reverse")
def geo_reverse(lat: float, lng: float):
    try:
        return reverse_geocode(lat, lng)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/api/routes/plan")
def plan_corridor_routes(req: RouteRequest):
    return compute_corridor_routes(
        origin=req.origin,
        destination=req.destination,
        blocked_corridor_id=req.blocked_corridor_id,
        origin_lat=req.origin_lat,
        origin_lng=req.origin_lng,
        dest_lat=req.dest_lat,
        dest_lng=req.dest_lng,
        age_group=req.age_group,
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )


@router.get("/api/routes/enroute")
def enroute_hub(
    destination: str = "Darjeeling",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
):
    return get_enroute_hub(destination=destination, lat=lat, lng=lng)


@router.post("/api/routes/replan")
def replan_route(req: ReplanRequest):
    return replan_mid_trip(
        destination=req.destination,
        origin=req.origin,
        disruption=req.disruption,
        disruption_type=req.disruption_type,
        days_left=req.days_left,
        remaining_days=req.remaining_days,
        current_route_name=req.current_route_name,
        travelers=req.travelers,
        requested_changes=req.requested_changes,
        target_budget_inr=req.target_budget_inr,
        custom_note=req.custom_note,
        current_days_plan=req.current_days_plan,
        current_total_inr=req.current_total_inr,
        age_group=req.age_group,
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )


@router.post("/api/routes/proactive-check", response_model=ProactiveCheckResponse)
def proactive_route_check(req: ProactiveCheckRequest, request: Request):
    enforce_rate_limit(request, "proactive_check")
    return evaluate_proactive_triggers(
        origin=req.origin,
        destination=req.destination,
        corridor_id=req.corridor_id,
        days=req.days,
        travelers=req.travelers,
        age_group=req.age_group,
        route_eta_mins=req.route_eta_mins,
        departure_hour=req.departure_hour,
        eta_delay_mins=req.eta_delay_mins,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        forecast_override=req.forecast_override,
    )


@router.get("/api/nearby-safety")
def nearby_safety(lat: float = 26.7271, lng: float = 88.3953, radius_m: int = 6000):
    return fetch_nearby_safety(lat=lat, lng=lng, radius_m=radius_m)


@router.post("/api/meetup")
def fair_meetup_endpoint(req: MeetupRequest):
    return solve_fair_meetup(
        origins=[o.model_dump() for o in req.origins],
        mode=req.mode,
    )


@router.get("/api/weather-pack")
def weather_pack_endpoint(
    destination: str = "Darjeeling",
    days: int = 3,
    age_group: str = "Youth",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
):
    return get_weather_and_packing(
        destination=destination,
        days=days,
        age_group=age_group,
        lat=lat,
        lng=lng,
    )
