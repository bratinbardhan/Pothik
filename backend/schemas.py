from typing import Any, Dict, List, Optional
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


class VibePlanRequest(BaseModel):
    prompt: str
    origin: Optional[str] = None
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    days: Optional[int] = None
    travelers: Optional[int] = None
    budget_inr: Optional[int] = None
    age_group: Optional[str] = "Youth"
    food_pref: Optional[str] = "All"


class BudgetOptionsRequest(BaseModel):
    budget_inr: int = 8000
    travelers: int = 2
    days: int = 2
    age_group: str = "Youth"
    origin: str = "Siliguri"
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    food_pref: str = "All"
    vibe: str = "Balanced"


class GroupMemberInput(BaseModel):
    name: str
    origin: str = "Siliguri"


class BudgetRecalculateRequest(BaseModel):
    members: List[GroupMemberInput]
    days: int = 2
    base_daily_stay_inr: Optional[int] = None
    base_daily_food_per_person_inr: Optional[int] = None
    base_daily_transport_inr: Optional[int] = None
    base_activities_per_person_inr: Optional[int] = None
    distance_km: Optional[float] = None
    destination: Optional[str] = None


class ExpenseCreateRequest(BaseModel):
    room_code: str = "LOCAL-DRAFT"
    paid_by: str
    category: str = "General"
    amount: float
    note: str = ""


class TrendingPickRecordRequest(BaseModel):
    destination_id: str = ""
    destination_name: str
    origin: str = "Siliguri"
    room_code: str = "LOCAL-DRAFT"


class RouteRequest(BaseModel):
    origin: str = "Siliguri"
    destination: str = "Darjeeling"
    blocked_corridor_id: Optional[str] = None
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    dest_lat: Optional[float] = None
    dest_lng: Optional[float] = None


class ReplanRequest(BaseModel):
    destination: str = "Darjeeling"
    disruption_type: str = "Heavy Fog / Rain"
    remaining_days: int = 2
    current_route_name: str = ""
    travelers: int = 2


class RoomMemberPayload(BaseModel):
    name: str
    origin: str = "Siliguri"


class RoomCreateRequest(BaseModel):
    destination: str = "Darjeeling"
    origin: str = "Siliguri"
    days: int = 3
    age_group: str = "Youth"
    season: str = "Winter / Cool"
    members: List[RoomMemberPayload] = []
    custom_room_code: Optional[str] = None


class RoomJoinRequest(BaseModel):
    member_name: str
    origin: str = "Siliguri"


class ChecklistUpdateRequest(BaseModel):
    checklist: List[Dict[str, Any]]


class ChecklistGenerateRequest(BaseModel):
    destination: str = "Darjeeling"
    days: int = 3
    age_group: str = "Youth"
    season: str = "Winter / Cool"


class MeetupOriginInput(BaseModel):
    name: str
    location: str = "Siliguri"
    lat: Optional[float] = None
    lng: Optional[float] = None


class MeetupRequest(BaseModel):
    origins: List[MeetupOriginInput]
    mode: str = "hangout"


class ItineraryLogisticsRequest(BaseModel):
    origin: str = "Siliguri"
    destination: str = "Darjeeling"
    days: int = 3
    budget_inr: int = 12000
    food_pref: str = "All"
    stay_and_dine_only: bool = False
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    dest_lat: Optional[float] = None
    dest_lng: Optional[float] = None
    travelers: int = 2


class PdfExportRequest(BaseModel):
    destination: str = "Darjeeling"
    origin: str = "Siliguri"
    days: int = 3
    room_code: str = "LOCAL-DRAFT"
    members: List[Dict[str, Any]] = []
    routes: List[Dict[str, Any]] = []
    day_plans: List[Dict[str, Any]] = []
    stays_and_dining: List[Dict[str, Any]] = []
    permits: List[Dict[str, Any]] = []
    checklist: List[Dict[str, Any]] = []
    weather: Dict[str, Any] = {}
    budget: Dict[str, Any] = {}


class SignupRequest(BaseModel):
    name: str
    email: str
    password: str
    home_city: str = "Siliguri"


class LoginRequest(BaseModel):
    email: str
    password: str
