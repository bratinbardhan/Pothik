from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class ConstraintWarning(BaseModel):
    code: str
    severity: Literal["advisory", "violation"]
    title: str
    reason: str
    remediation: str
    time_buffer_mins: int = 0


class ConstraintAutoAdjustments(BaseModel):
    recommended_departure_hour: Optional[str] = None
    extra_buffer_mins: int = 0
    suggested_staging_hub: Optional[str] = None
    notes: List[str] = Field(default_factory=list)


class ConstraintReport(BaseModel):
    status: Literal["verified", "advisory", "violation"]
    summary: str
    checks_passed: List[str] = Field(default_factory=list)
    warnings: List[ConstraintWarning] = Field(default_factory=list)
    auto_adjustments: ConstraintAutoAdjustments
    rules_evaluated: int = 0
    badges: List[str] = Field(default_factory=list)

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
    budget_per_person_inr: Optional[int] = None
    total_budget_inr: Optional[int] = None
    strict_budget: bool = True
    departure_hour: Optional[float] = None
    travel_month: Optional[int] = None
    travel_weekday: Optional[str] = None
    lead_time_hours: Optional[float] = None
    include_return_transit: Optional[bool] = None
    excursions: Optional[List[str]] = None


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
    preferred_destination: Optional[str] = None
    destination: Optional[str] = None
    dest_lat: Optional[float] = None
    dest_lng: Optional[float] = None
    strict_budget: bool = True
    budget_per_person_inr: Optional[int] = None
    total_budget_inr: Optional[int] = None
    departure_hour: Optional[float] = None
    travel_month: Optional[int] = None
    travel_weekday: Optional[str] = None
    lead_time_hours: Optional[float] = None
    include_return_transit: Optional[bool] = None
    excursions: Optional[List[str]] = None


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
    budget_per_person_inr: Optional[int] = None
    total_budget_inr: Optional[int] = None
    tier: Optional[str] = None


class ExpenseCreateRequest(BaseModel):
    room_code: str = "LOCAL-DRAFT"
    paid_by: str
    category: str = "General"
    amount: float
    note: str = ""
    client_uuid: Optional[str] = None


class RoomSyncOp(BaseModel):
    op_id: str = Field(..., min_length=1)
    op_type: Literal[
        "EXPENSE_ADD",
        "EXPENSE_DELETE",
        "CHECKLIST_TOGGLE",
        "CHECKLIST_ADD",
        "STOP_VOTE",
        "MEMBER_JOIN",
        "SOS_OFFLINE_PING",
    ]
    client_ts: int
    payload: Dict[str, Any] = Field(default_factory=dict)


class RoomSyncOpsRequest(BaseModel):
    client_id: str = Field(..., min_length=1)
    ops: List[RoomSyncOp] = Field(default_factory=list, max_length=100)


class RoomSyncOpResult(BaseModel):
    op_id: str
    op_type: str
    status: Literal["applied", "duplicate", "rejected"]
    detail: Optional[str] = None
    server_id: Optional[int] = None
    client_uuid: Optional[str] = None


class RoomSyncOpsResponse(BaseModel):
    room_code: str
    client_id: str
    applied_op_ids: List[str] = Field(default_factory=list)
    duplicate_op_ids: List[str] = Field(default_factory=list)
    rejected_ops: List[RoomSyncOpResult] = Field(default_factory=list)
    results: List[RoomSyncOpResult] = Field(default_factory=list)
    room_state: Dict[str, Any]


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
    age_group: Optional[str] = None
    departure_hour: Optional[float] = None
    travel_month: Optional[int] = None
    travel_weekday: Optional[str] = None
    lead_time_hours: Optional[float] = None
    include_return_transit: Optional[bool] = None
    excursions: Optional[List[str]] = None


class ReplanRequest(BaseModel):
    destination: str = "Darjeeling"
    origin: str = "Siliguri"
    disruption: Optional[str] = None
    disruption_type: Optional[str] = None
    days_left: Optional[int] = None
    remaining_days: Optional[int] = None
    current_route_name: str = ""
    travelers: int = 2
    requested_changes: List[str] = Field(default_factory=list)
    target_budget_inr: Optional[int] = None
    custom_note: Optional[str] = None
    current_days_plan: Optional[List[Dict[str, Any]]] = None
    current_total_inr: Optional[int] = None
    age_group: Optional[str] = None
    departure_hour: Optional[float] = None
    travel_month: Optional[int] = None
    travel_weekday: Optional[str] = None
    lead_time_hours: Optional[float] = None
    include_return_transit: Optional[bool] = None
    excursions: Optional[List[str]] = None


class ProactiveTrigger(BaseModel):
    code: str
    severity: Literal["advisory", "alert"]
    title: str
    reason: str
    remediation: str
    bypass_corridor: Optional[str] = None
    inr_delta_estimate: int = 0
    time_buffer_mins: int = 0
    action_type: Literal["SWITCH_BYPASS", "SHIFT_DEPARTURE", "SWAP_VIEWPOINT"]
    suggested_window: Optional[str] = None
    recommended_departure_shift: Optional[str] = None


class ProactiveCheckRequest(BaseModel):
    origin: str = "Siliguri"
    destination: str = "Darjeeling"
    corridor_id: Optional[str] = None
    days: int = Field(default=2, ge=1, le=30)
    travelers: int = Field(default=2, ge=1, le=40)
    age_group: str = "Mixed"
    route_eta_mins: Optional[float] = Field(default=None, ge=0.0)
    departure_hour: Optional[float] = Field(default=None, ge=0.0, le=23.99)
    eta_delay_mins: float = Field(default=0.0, ge=0.0)
    travel_month: Optional[int] = Field(default=None, ge=1, le=12)
    travel_weekday: Optional[str] = None
    forecast_override: Optional[Dict[str, Any]] = None


class ProactiveCheckResponse(BaseModel):
    status: Literal["clear", "advisory", "alert"]
    summary: str
    checked_at_ist: str
    source: Literal["forecast", "fallback", "provided"]
    triggers: List[ProactiveTrigger] = Field(default_factory=list)
    recommended_actions: List[str] = Field(default_factory=list)
    total_inr_delta_estimate: int = 0
    constraint_report: ConstraintReport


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
    age_group: Optional[str] = None
    departure_hour: Optional[float] = None
    travel_month: Optional[int] = None
    travel_weekday: Optional[str] = None
    lead_time_hours: Optional[float] = None
    include_return_transit: Optional[bool] = None
    excursions: Optional[List[str]] = None


class PdfExportRequest(BaseModel):
    destination: str = "Darjeeling"
    origin: str = "Siliguri"
    days: int = 3
    travelers: Optional[int] = None
    room_code: str = "LOCAL-DRAFT"
    members: List[Any] = Field(default_factory=list)
    route_name: Optional[str] = None
    route_distance_km: Optional[float] = None
    route_duration_min: Optional[int] = None
    route_risk: Optional[str] = None
    enroute_stops: List[Any] = Field(default_factory=list)
    routes: List[Dict[str, Any]] = Field(default_factory=list)
    days_plan: List[Dict[str, Any]] = Field(default_factory=list)
    day_plans: List[Dict[str, Any]] = Field(default_factory=list)
    stays: List[Dict[str, Any]] = Field(default_factory=list)
    stays_and_dining: List[Dict[str, Any]] = Field(default_factory=list)
    permits: List[Dict[str, Any]] = Field(default_factory=list)
    packing_items: List[Any] = Field(default_factory=list)
    checklist: List[Dict[str, Any]] = Field(default_factory=list)
    weather: Dict[str, Any] = Field(default_factory=dict)
    budget_summary: Optional[Dict[str, Any]] = None
    budget: Dict[str, Any] = Field(default_factory=dict)
    display_currency: str = "INR"
    display_rate: float = 1.0
    replan_summary: Optional[Dict[str, Any]] = None
    meetup_summary: Optional[Dict[str, Any]] = None
    expenses_total_inr: Optional[int] = None
    settlements: List[Any] = Field(default_factory=list)
    generated_by: Optional[str] = None
    region: Optional[str] = None
    budget_cap_per_person_inr: Optional[int] = None
    matched_tier_label: Optional[str] = None
    vehicle_recommendation: Optional[str] = None
    stay_style: Optional[str] = None


class FieldDossierRequest(BaseModel):
    origin: str = "Siliguri"
    destination: str
    corridor_id: Optional[str] = None
    days: int = Field(default=3, ge=1, le=21)
    travelers: int = Field(default=2, ge=1, le=25)
    age_group: str = "Mixed"
    budget_inr: Optional[float] = None
    departure_hour: Optional[float] = None
    travel_month: Optional[int] = Field(default=None, ge=1, le=12)
    room_code: Optional[str] = None
    itinerary: List[Dict[str, Any]] = Field(default_factory=list, max_length=45)
    route_summary: Optional[Dict[str, Any]] = None
    constraint_report: Optional[Dict[str, Any]] = None
    proactive_report: Optional[Dict[str, Any]] = None


class SignupRequest(BaseModel):
    name: str
    email: str
    password: str
    home_city: str = "Siliguri"


class LoginRequest(BaseModel):
    email: str
    password: str
