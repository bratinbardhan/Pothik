"""Deterministic F29 Syndicate and Cab Fare Benchmark engine (100% offline)."""

from __future__ import annotations

from functools import lru_cache
import json
import math
from pathlib import Path
import re
from typing import Any

from engines.intelligence_models import (
    FareBenchmarkRequest,
    FareBenchmarkResponse,
    FareRouteCatalogItem,
    FareRouteCatalogResponse,
    FareTierEstimate,
    RangpoSplitEstimate,
    SeasonKey,
    VehicleTierId,
)

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "syndicate_fares.json"

_TIER_ORDER: tuple[VehicleTierId, ...] = (
    "shared_sumo_seat",
    "reserved_hatchback",
    "reserved_suv",
)

_TIER_LABELS: dict[VehicleTierId, str] = {
    "shared_sumo_seat": "Shared Sumo / Bolero",
    "reserved_hatchback": "Reserved Hatchback",
    "reserved_suv": "Reserved SUV",
}

_SEASON_LABELS: dict[SeasonKey, str] = {
    "off_peak": "Off-Peak (Monsoon)",
    "standard": "Standard Winter",
    "peak_spring_autumn": "Peak (Spring / Autumn)",
    "puja_winter_holiday": "Holiday Peak (Puja / Winter)",
}

_HUB_ALIASES: dict[str, tuple[str, ...]] = {
    "siliguri": (
        "siliguri",
        "siliguri njp",
        "njp",
        "new jalpaiguri",
        "siliguri junction",
        "snt",
        "siliguri snt",
        "siliguri snt stand",
        "pc mittal",
    ),
    "bagdogra": (
        "bagdogra",
        "ixb",
        "bagdogra ixb",
        "bagdogra airport",
    ),
    "darjeeling": (
        "darjeeling",
        "darjeeling town",
        "ghoom",
        "ghum",
        "chowrasta",
    ),
    "manebhanjan": (
        "manebhanjan",
        "manebhanjan gate",
    ),
    "sandakphu": (
        "sandakphu",
        "sandakphu summit",
        "singalila",
    ),
    "mirik": (
        "mirik",
        "sumendu",
        "sumendu lake",
    ),
    "kurseong": ("kurseong",),
    "kalimpong": ("kalimpong", "deolo"),
    "lava_rishyap": (
        "lava",
        "rishyap",
        "rishop",
        "lava rishyap",
    ),
    "gangtok": (
        "gangtok",
        "mg marg",
        "deorali",
        "rumtek",
    ),
    "pelling": (
        "pelling",
        "upper pelling",
        "pemayangtse",
    ),
    "namchi": ("namchi", "char dham"),
    "lataguri_dooars": (
        "lataguri",
        "gorumara",
        "dooars",
        "lataguri gorumara dooars",
        "lataguri dooars",
        "gorumara dooars",
        "murti",
        "chalsa",
        "ramsai",
    ),
    "jaldapara_dooars": (
        "jaldapara",
        "jaldapara dooars",
        "madarihat",
    ),
    "lachung_yumthang": (
        "lachung",
        "yumthang",
        "yumthang valley",
        "lachung yumthang",
        "lachung yumthang valley",
    ),
}

_ALIAS_TO_HUB: dict[str, str] = {
    alias: hub for hub, aliases in _HUB_ALIASES.items() for alias in aliases
}

_AIRPORT_PICKUP_BUFFER_INR = 300
_HATCHBACK_CAPACITY = 4
_SUV_HILL_COMFORT_CAPACITY = 6
_SUMO_CAPACITY = 10

_FALLBACK_DISTANCE_KM = 65.0
_FALLBACK_DURATION_MIN = 150
_FALLBACK_FARES: dict[VehicleTierId, tuple[int, int]] = {
    "shared_sumo_seat": (250, 350),
    "reserved_hatchback": (2400, 3100),
    "reserved_suv": (3400, 4400),
}

_PAREN_RE = re.compile(r"\([^)]*\)")
_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


@lru_cache(maxsize=1)
def _load_fares_dataset() -> dict[str, Any]:
    return json.loads(DATA_PATH.read_text(encoding="utf-8"))


def _clean_text(value: str) -> str:
    return _NON_ALNUM_RE.sub(" ", value.lower()).strip()


def _resolve_hub(raw: str) -> str | None:
    cleaned = _clean_text(raw)
    if not cleaned:
        return None
    if cleaned in _ALIAS_TO_HUB:
        return _ALIAS_TO_HUB[cleaned]

    stripped_parens = _clean_text(_PAREN_RE.sub(" ", raw))
    if stripped_parens in _ALIAS_TO_HUB:
        return _ALIAS_TO_HUB[stripped_parens]

    # Exact whole-segment match for combined names like "Lataguri / Gorumara (Dooars)".
    for part in raw.split("/"):
        part_clean = _clean_text(_PAREN_RE.sub(" ", part))
        if part_clean in _ALIAS_TO_HUB:
            return _ALIAS_TO_HUB[part_clean]
    return None


def _round_to_step(amount: float, step: int) -> int:
    # Deterministic half-up rounding to keep INR fare bands stable and predictable.
    if amount <= 0:
        return 0
    return int(math.floor((amount / step) + 0.5)) * step


def _round_int(amount: float) -> int:
    return int(math.floor(amount + 0.5))


def _resolve_season(travel_month: int, season_override: SeasonKey | None) -> tuple[SeasonKey, str, float]:
    dataset = _load_fares_dataset()
    multipliers = dataset.get("season_multipliers", {})

    if season_override is not None:
        key: SeasonKey = season_override
    elif travel_month in (10, 12):
        key = "puja_winter_holiday"
    elif travel_month in (3, 4, 5, 11):
        key = "peak_spring_autumn"
    elif travel_month in (6, 7, 8, 9):
        key = "off_peak"
    else:
        key = "standard"

    multiplier = float(multipliers.get(key, 1.0))
    return key, _SEASON_LABELS[key], multiplier


def _route_hub_pair(route: dict[str, Any]) -> tuple[str | None, str | None]:
    return _resolve_hub(str(route["origin"])), _resolve_hub(str(route["destination"]))


def _match_route(
    origin: str,
    destination: str,
    routes: list[dict[str, Any]],
) -> tuple[dict[str, Any] | None, int]:
    """Return (matched_route, airport_pickup_buffer_inr). Returns (None, 0) for unknown towns."""
    orig_hub = _resolve_hub(origin)
    dest_hub = _resolve_hub(destination)
    if orig_hub is None or dest_hub is None or orig_hub == dest_hub:
        return None, 0

    route_pairs = [(r, *_route_hub_pair(r)) for r in routes]

    # 1. Exact forward match.
    for route, r_orig, r_dest in route_pairs:
        if (orig_hub, dest_hub) == (r_orig, r_dest):
            return route, 0

    # Special hub alias: direct Manebhanjan -> Sandakphu maps to the Sandakphu 4x4 route.
    if {orig_hub, dest_hub} == {"manebhanjan", "sandakphu"}:
        for route in routes:
            if route.get("route_id") == "darjeeling_sandakphu_manebhanjan":
                return route, 0

    # 2. Exact symmetric reverse match.
    for route, r_orig, r_dest in route_pairs:
        if (dest_hub, orig_hub) == (r_orig, r_dest):
            return route, 0

    # 3. Bagdogra (IXB) airport substitution against Siliguri/NJP routes.
    if orig_hub == "bagdogra" and dest_hub != "siliguri":
        for route, r_orig, r_dest in route_pairs:
            if (r_orig, r_dest) in (("siliguri", dest_hub), (dest_hub, "siliguri")):
                return route, _AIRPORT_PICKUP_BUFFER_INR
    if dest_hub == "bagdogra" and orig_hub != "siliguri":
        for route, r_orig, r_dest in route_pairs:
            if (r_orig, r_dest) in (("siliguri", orig_hub), (orig_hub, "siliguri")):
                return route, _AIRPORT_PICKUP_BUFFER_INR

    return None, 0


def _build_tier_estimates(
    fares_raw: dict[str, Any],
    travelers: int,
    season_multiplier: float,
    airport_buffer_inr: int,
) -> list[FareTierEstimate]:
    tiers: list[FareTierEstimate] = []

    # Tier 1: Shared Sumo / Bolero (per seat)
    shared = fares_raw.get("shared_sumo_seat") or {}
    if shared.get("available"):
        per_seat_min = _round_to_step(float(shared["min"]) * season_multiplier, 10)
        per_seat_max = _round_to_step(float(shared["max"]) * season_multiplier, 10)
        total_min = per_seat_min * travelers
        total_max = per_seat_max * travelers
        sumo_note = "Per-seat syndicate rate; confirm departure batch at stand counter."
        if airport_buffer_inr > 0:
            sumo_note = (
                "Shared stands depart from Siliguri Junction / Darjeeling More; "
                "airport arrivals connect via prepaid cab or local shuttle."
            )
        tiers.append(
            FareTierEstimate(
                tier_id="shared_sumo_seat",
                label=_TIER_LABELS["shared_sumo_seat"],
                available=True,
                unit_basis="per_seat",
                vehicles_needed=math.ceil(travelers / _SUMO_CAPACITY),
                per_unit_min_inr=per_seat_min,
                per_unit_max_inr=per_seat_max,
                total_min_inr=total_min,
                total_max_inr=total_max,
                per_person_min_inr=per_seat_min,
                per_person_max_inr=per_seat_max,
                stand_name=shared.get("stand_name"),
                notes=sumo_note,
            )
        )
    else:
        tiers.append(
            FareTierEstimate(
                tier_id="shared_sumo_seat",
                label=_TIER_LABELS["shared_sumo_seat"],
                available=False,
                unit_basis="per_seat",
                vehicles_needed=0,
                stand_name=None,
                notes="Shared stand seats are not authorized on this permit or 4x4 route.",
            )
        )

    # Tier 2: Reserved Hatchback (per vehicle, up to 4 pax)
    hatch = fares_raw.get("reserved_hatchback") or {}
    if hatch.get("available"):
        unit_min = _round_to_step(float(hatch["min"]) * season_multiplier + airport_buffer_inr, 50)
        unit_max = _round_to_step(float(hatch["max"]) * season_multiplier + airport_buffer_inr, 50)
        vehicles = math.ceil(travelers / _HATCHBACK_CAPACITY)
        total_min = unit_min * vehicles
        total_max = unit_max * vehicles
        note = str(hatch.get("notes") or "Point-to-point reserved hatchback rate.")
        if airport_buffer_inr > 0:
            note = f"{note} Includes INR {airport_buffer_inr} Bagdogra (IXB) prepaid taxi buffer."
        tiers.append(
            FareTierEstimate(
                tier_id="reserved_hatchback",
                label=_TIER_LABELS["reserved_hatchback"],
                available=True,
                unit_basis="per_vehicle",
                vehicles_needed=vehicles,
                per_unit_min_inr=unit_min,
                per_unit_max_inr=unit_max,
                total_min_inr=total_min,
                total_max_inr=total_max,
                per_person_min_inr=_round_int(total_min / travelers),
                per_person_max_inr=_round_int(total_max / travelers),
                stand_name=None,
                notes=note,
            )
        )
    else:
        tiers.append(
            FareTierEstimate(
                tier_id="reserved_hatchback",
                label=_TIER_LABELS["reserved_hatchback"],
                available=False,
                unit_basis="per_vehicle",
                vehicles_needed=0,
                stand_name=None,
                notes=str(
                    hatch.get("notes")
                    or "Hatchbacks are restricted on this steep or permit-regulated corridor."
                ),
            )
        )

    # Tier 3: Reserved SUV (per vehicle, 6 pax hill comfort cap)
    suv = fares_raw.get("reserved_suv") or {}
    unit_min = _round_to_step(float(suv["min"]) * season_multiplier + airport_buffer_inr, 50)
    unit_max = _round_to_step(float(suv["max"]) * season_multiplier + airport_buffer_inr, 50)
    vehicles = math.ceil(travelers / _SUV_HILL_COMFORT_CAPACITY)
    total_min = unit_min * vehicles
    total_max = unit_max * vehicles
    note = str(suv.get("notes") or "Reserved SUV rate sized for 6 passengers with hill luggage.")
    if airport_buffer_inr > 0:
        note = f"{note} Includes INR {airport_buffer_inr} Bagdogra (IXB) prepaid taxi buffer."
    tiers.append(
        FareTierEstimate(
            tier_id="reserved_suv",
            label=_TIER_LABELS["reserved_suv"],
            available=True,
            unit_basis="per_vehicle",
            vehicles_needed=vehicles,
            per_unit_min_inr=unit_min,
            per_unit_max_inr=unit_max,
            total_min_inr=total_min,
            total_max_inr=total_max,
            per_person_min_inr=_round_int(total_min / travelers),
            per_person_max_inr=_round_int(total_max / travelers),
            stand_name=None,
            notes=note,
        )
    )

    return tiers


def _choose_recommended_tier(
    tiers: list[FareTierEstimate],
    travelers: int,
    cross_border_wb_sk: bool,
) -> tuple[VehicleTierId, str]:
    by_id = {t.tier_id: t for t in tiers}

    if by_id["shared_sumo_seat"].available and travelers <= 2:
        return (
            "shared_sumo_seat",
            "Most economical per-seat choice for 1 to 2 travelers on a regulated stand route.",
        )

    if by_id["reserved_hatchback"].available and travelers <= 4 and not cross_border_wb_sk:
        return (
            "reserved_hatchback",
            "Best value private cab for up to 4 travelers on paved single-state hill roads.",
        )

    if not by_id["reserved_hatchback"].available:
        return (
            "reserved_suv",
            "Only authorized vehicle class for permit-regulated or steep 4x4 terrain.",
        )
    if cross_border_wb_sk:
        return (
            "reserved_suv",
            "Recommended for WB-to-SK cross-border comfort, luggage clearance, and smoother climbs.",
        )
    return (
        "reserved_suv",
        "Recommended for groups of 5 or more travelers with hill luggage.",
    )


def _build_rangpo_split(
    route: dict[str, Any],
    dataset: dict[str, Any],
    season_multiplier: float,
    suv_vehicles_needed: int,
    airport_buffer_inr: int,
) -> RangpoSplitEstimate | None:
    if not route.get("cross_border_wb_sk"):
        return None
    raw_split = route.get("rangpo_split_estimate_inr")
    if not isinstance(raw_split, dict):
        return None

    handoff_hub = str(route.get("handoff_hub") or "Rangpo")
    scale = season_multiplier * suv_vehicles_needed
    wb_leg = _round_to_step(float(raw_split["wb_leg_suv_inr"]) * scale + (airport_buffer_inr * suv_vehicles_needed), 50)
    sk_leg = _round_to_step(float(raw_split["sk_leg_suv_inr"]) * scale, 50)
    handoff_rules = dataset.get("wb_sk_handoff_rules") or {}
    wait_mins = str(handoff_rules.get("typical_wait_mins") or "15-30")

    return RangpoSplitEstimate(
        handoff_hub=handoff_hub,
        wb_leg_suv_inr=wb_leg,
        sk_leg_suv_inr=sk_leg,
        total_suv_inr=wb_leg + sk_leg,
        handoff_wait_note=(
            f"Typical {wait_mins} min WB-to-SK commercial cab handoff wait at {handoff_hub}. "
            "Book an SK-plated cab from Siliguri SNT Stand to skip the border transfer."
        ),
    )


def list_fare_routes() -> FareRouteCatalogResponse:
    """Return the verified regional corridor catalog from syndicate_fares.json."""
    dataset = _load_fares_dataset()
    items = [
        FareRouteCatalogItem(
            route_id=str(route["route_id"]),
            origin=str(route["origin"]),
            destination=str(route["destination"]),
            corridor_id=route.get("corridor_id"),
            distance_km=float(route["distance_km"]),
            typical_duration_min=int(route["typical_duration_min"]),
            cross_border_wb_sk=bool(route.get("cross_border_wb_sk", False)),
            handoff_hub=route.get("handoff_hub"),
        )
        for route in dataset.get("routes", [])
    ]
    return FareRouteCatalogResponse(
        schema_version=str(dataset.get("schema_version", "3.0")),
        currency="INR",
        total_routes=len(items),
        routes=items,
    )


def evaluate_fare_benchmark(req: FareBenchmarkRequest) -> FareBenchmarkResponse:
    """Compute deterministic INR syndicate fare bands for a corridor and group size."""
    dataset = _load_fares_dataset()
    routes = list(dataset.get("routes", []))
    season_key, season_label, season_multiplier = _resolve_season(
        req.travel_month, req.season_override
    )

    matched_route, airport_buffer_inr = _match_route(req.origin, req.destination, routes)

    if matched_route is not None:
        fares_raw = matched_route["fares_inr"]
        is_fallback = False
        matched_route_id: str | None = str(matched_route["route_id"])
        corridor_id: str | None = matched_route.get("corridor_id")
        distance_km = float(matched_route["distance_km"])
        typical_duration_min = int(matched_route["typical_duration_min"])
        cross_border = bool(matched_route.get("cross_border_wb_sk", False))
        handoff_hub: str | None = matched_route.get("handoff_hub")
        anti_overcharge_tip = str(matched_route["anti_overcharge_tip"])
    else:
        is_fallback = True
        matched_route_id = None
        corridor_id = None
        distance_km = _FALLBACK_DISTANCE_KM
        typical_duration_min = _FALLBACK_DURATION_MIN
        cross_border = False
        handoff_hub = None
        fares_raw = {
            "shared_sumo_seat": {
                "available": True,
                "min": _FALLBACK_FARES["shared_sumo_seat"][0],
                "max": _FALLBACK_FARES["shared_sumo_seat"][1],
                "stand_name": "Siliguri Junction / SNT Shared Stand (estimated)",
            },
            "reserved_hatchback": {
                "available": True,
                "min": _FALLBACK_FARES["reserved_hatchback"][0],
                "max": _FALLBACK_FARES["reserved_hatchback"][1],
                "notes": "Regional fallback estimate for paved hill approach; verify steepness before dispatch.",
            },
            "reserved_suv": {
                "available": True,
                "min": _FALLBACK_FARES["reserved_suv"][0],
                "max": _FALLBACK_FARES["reserved_suv"][1],
                "notes": "Regional fallback SUV estimate for up to 6 travelers; confirm exact distance at stand.",
            },
        }
        anti_overcharge_tip = (
            "Route is outside the verified syndicate chart; confirm the fixed one-way INR rate "
            "at Siliguri SNT or Junction syndicate stand before departure."
        )

    tiers = _build_tier_estimates(
        fares_raw=fares_raw,
        travelers=req.travelers,
        season_multiplier=season_multiplier,
        airport_buffer_inr=airport_buffer_inr,
    )
    recommended_tier, recommended_reason = _choose_recommended_tier(
        tiers=tiers,
        travelers=req.travelers,
        cross_border_wb_sk=cross_border,
    )

    suv_vehicles_needed = next(
        t.vehicles_needed for t in tiers if t.tier_id == "reserved_suv"
    )
    rangpo_split = (
        _build_rangpo_split(
            route=matched_route,
            dataset=dataset,
            season_multiplier=season_multiplier,
            suv_vehicles_needed=suv_vehicles_needed,
            airport_buffer_inr=airport_buffer_inr,
        )
        if matched_route is not None
        else None
    )

    return FareBenchmarkResponse(
        currency="INR",
        matched_route_id=matched_route_id,
        is_estimated_fallback=is_fallback,
        origin=req.origin,
        destination=req.destination,
        corridor_id=corridor_id,
        distance_km=distance_km,
        typical_duration_min=typical_duration_min,
        travelers=req.travelers,
        travel_month=req.travel_month,
        season_key=season_key,
        season_label=season_label,
        season_multiplier=season_multiplier,
        recommended_tier=recommended_tier,
        recommended_reason=recommended_reason,
        tiers=tiers,
        cross_border_wb_sk=cross_border,
        handoff_hub=handoff_hub,
        rangpo_split_inr=rangpo_split,
        anti_overcharge_tip=anti_overcharge_tip,
    )
