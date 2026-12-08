from typing import List, Optional
from pydantic import BaseModel

class DestinationItem(BaseModel):
    id: str
    name: str
    region: str
    lat: float
    lng: float
    elevation_m: int
    best_months: str
    weekday_rush: str
    weekend_rush: str
    age_groups: List[str]
    min_budget_per_day_inr: int
    permit_required: bool
    permit_notes: str
    wb_sk_border_note: str
    summary: str

class CorridorOption(BaseModel):
    label: str
    route_type: str
    waypoints: List[List[float]]
    risk_level: str
    road_notes: str
    vehicle_advice: str
    extra_minutes_vs_primary: int

class EnRouteStop(BaseModel):
    name: str
    lat: float
    lng: float
    stop_type: str
    note: str

class CorridorItem(BaseModel):
    id: str
    origin: str
    destination: str
    distance_km_approx: float
    duration_min_approx: int
    routes: List[CorridorOption]
    en_route_stops: List[EnRouteStop]
