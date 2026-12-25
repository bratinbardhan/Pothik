"""Pydantic v2 request and response schemas for F29 Fare Benchmark and F30 AMS engines."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

SeasonKey = Literal["off_peak", "standard", "peak_spring_autumn", "puja_winter_holiday"]
VehicleTierId = Literal["shared_sumo_seat", "reserved_hatchback", "reserved_suv"]
TravelerProfile = Literal["Youth", "Family", "Seniors", "Mixed"]
AmsRiskLevel = Literal["low", "moderate", "high"]


class FareBenchmarkRequest(BaseModel):
    """Input parameters for deterministic regional syndicate fare estimation (F29)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    origin: str = Field(default="Siliguri", min_length=1, max_length=80)
    destination: str = Field(..., min_length=1, max_length=80)
    travelers: int = Field(default=4, ge=1, le=20)
    travel_month: int = Field(default=11, ge=1, le=12)
    season_override: SeasonKey | None = None


class FareTierEstimate(BaseModel):
    """Single vehicle tier fare band scaled by season and passenger count."""

    tier_id: VehicleTierId
    label: str
    available: bool
    unit_basis: Literal["per_seat", "per_vehicle"]
    vehicles_needed: int = Field(ge=0)
    per_unit_min_inr: int | None = None
    per_unit_max_inr: int | None = None
    total_min_inr: int | None = None
    total_max_inr: int | None = None
    per_person_min_inr: int | None = None
    per_person_max_inr: int | None = None
    stand_name: str | None = None
    notes: str


class RangpoSplitEstimate(BaseModel):
    """Estimated WB-to-SK commercial SUV fare split at Rangpo or Melli checkpost."""

    handoff_hub: str
    wb_leg_suv_inr: int = Field(ge=0)
    sk_leg_suv_inr: int = Field(ge=0)
    total_suv_inr: int = Field(ge=0)
    handoff_wait_note: str


class FareBenchmarkResponse(BaseModel):
    """Complete deterministic F29 Syndicate Fare Benchmark payload (INR-canonical)."""

    currency: Literal["INR"] = "INR"
    matched_route_id: str | None = None
    is_estimated_fallback: bool
    origin: str
    destination: str
    corridor_id: str | None = None
    distance_km: float = Field(gt=0)
    typical_duration_min: int = Field(gt=0)
    travelers: int = Field(ge=1, le=20)
    travel_month: int = Field(ge=1, le=12)
    season_key: SeasonKey
    season_label: str
    season_multiplier: float = Field(gt=0)
    recommended_tier: VehicleTierId
    recommended_reason: str
    tiers: list[FareTierEstimate]
    cross_border_wb_sk: bool
    handoff_hub: str | None = None
    rangpo_split_inr: RangpoSplitEstimate | None = None
    anti_overcharge_tip: str


class FareRouteCatalogItem(BaseModel):
    """Lightweight summary entry for the verified syndicate fare route catalog."""

    route_id: str
    origin: str
    destination: str
    corridor_id: str | None = None
    distance_km: float = Field(gt=0)
    typical_duration_min: int = Field(gt=0)
    cross_border_wb_sk: bool
    handoff_hub: str | None = None


class FareRouteCatalogResponse(BaseModel):
    """Response catalog listing all verified North Bengal, Dooars, and Sikkim fare corridors."""

    schema_version: str
    currency: Literal["INR"] = "INR"
    total_routes: int = Field(ge=0)
    routes: list[FareRouteCatalogItem]


class AmsAssessmentRequest(BaseModel):
    """Input parameters for deterministic elevation and AMS acclimatization assessment (F30)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    origin: str = Field(default="Siliguri", min_length=1, max_length=80)
    destination: str = Field(..., min_length=1, max_length=80)
    days: int = Field(default=3, ge=1, le=14)
    travel_month: int = Field(default=11, ge=1, le=12)
    traveler_profile: TravelerProfile = "Youth"
    overnight_stops: list[str] | None = Field(default=None, max_length=15)


class ElevationProfilePoint(BaseModel):
    """Single stop or day excursion on the elevation and oxygen profile curve."""

    day_number: int = Field(ge=0)
    stop_name: str
    elevation_m: int = Field(ge=0)
    sleep_gain_m: int = Field(ge=0)
    oxygen_pct: int = Field(ge=45, le=100)
    estimated_night_temp_c: int
    risk_level: AmsRiskLevel
    is_day_excursion: bool
    note: str


class AmsWarningFlag(BaseModel):
    """Deterministic AMS, excursion, profile, or cold-exposure advisory or alert."""

    code: str
    severity: Literal["advisory", "alert"]
    day_number: int = Field(ge=0)
    title: str
    message: str
    recommended_action: str


class AmsAssessmentResponse(BaseModel):
    """Complete deterministic F30 Elevation and AMS Acclimatization Guard response."""

    origin: str
    destination: str
    days: int = Field(ge=1, le=14)
    travel_month: int = Field(ge=1, le=12)
    traveler_profile: TravelerProfile
    is_estimated_fallback: bool
    max_elevation_m: int = Field(ge=0)
    max_sleep_elevation_m: int = Field(ge=0)
    max_single_night_gain_m: int = Field(ge=0)
    overall_risk: AmsRiskLevel
    requires_acclimatization_night: bool
    flags: list[AmsWarningFlag]
    elevation_profile: list[ElevationProfilePoint]
    acclimatization_tips: list[str]
    nearest_medical_hub: str


NationalityType = Literal["indian", "foreign", "oci_nri"]
WeekdayName = Literal["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
PermitStatusLevel = Literal[
    "no_permit",
    "permit_required",
    "restricted_entry",
    "closed_season",
]


class PermitEvaluationRequest(BaseModel):
    """Input parameters for deterministic regional permit compliance evaluation (F28)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    destination: str = Field(..., min_length=1, max_length=80)
    nationality: NationalityType = "indian"
    travelers: int = Field(default=4, ge=1, le=20)
    travel_month: int = Field(default=11, ge=1, le=12)
    travel_weekday: WeekdayName = "Thu"
    lead_time_hours: int = Field(default=48, ge=0, le=720)
    includes_child_under_5: bool = False


class PermitAlertItem(BaseModel):
    """Deterministic compliance advisory or hard alert for permit eligibility."""

    code: str
    severity: Literal["advisory", "alert"]
    title: str
    message: str
    action_tip: str


class CheckpostStep(BaseModel):
    """Sequential border or forest checkpost step for a matched corridor."""

    order: int = Field(ge=1)
    checkpoint_name: str
    location_note: str
    requirement: str


class PermitDocumentRequirement(BaseModel):
    """Single document checklist entry for permit submission."""

    id: str
    label: str
    mandatory: bool
    copies_per_person: int = Field(ge=1)
    note: str


class PermitEvaluationResponse(BaseModel):
    """Complete deterministic F28 Permit & Checkpost Compliance Desk payload."""

    currency: Literal["INR"] = "INR"
    matched_zone_id: str | None = None
    zone_name: str
    destination: str
    is_estimated_fallback: bool
    status: PermitStatusLevel
    permit_code: str
    permit_label: str
    issuing_authority: str
    minimum_lead_time_hours: int = Field(ge=0)
    estimated_fee_per_person_inr: int = Field(ge=0)
    estimated_total_fee_inr: int = Field(ge=0)
    aadhaar_accepted: bool
    accepted_ids: list[str]
    rejected_ids: list[str]
    closed_weekdays: list[str]
    alerts: list[PermitAlertItem]
    documents: list[PermitDocumentRequirement]
    checkpost_steps: list[CheckpostStep]
    wb_sk_handoff_note: str | None = None
    summary_note: str


class PermitZoneCatalogItem(BaseModel):
    """Summary entry for a verified permit or protected-area zone."""

    destination_id: str
    name: str
    state: str
    elevation_m: int = Field(ge=0)
    permit_code: str
    permit_type: str
    lead_time_hours: int = Field(ge=0)
    closed_weekdays: list[str]
    monsoon_closure_window: str | None = None
    checkpost_hub: str
    wb_sk_vehicle_handoff_required: bool
    aadhaar_alone_accepted_indian: bool
    foreign_eligible: bool


class PermitZoneCatalogResponse(BaseModel):
    """Catalog of all verified North Bengal, Dooars, and Sikkim permit zones."""

    schema_version: str
    total_zones: int = Field(ge=0)
    zones: list[PermitZoneCatalogItem]
