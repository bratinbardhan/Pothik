from __future__ import annotations

import math
import sqlite3
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from db import get_connection
from geo_live_engine import haversine_km, resolve_location

SIKKIM_PERMIT_DESTS = (
    "gangtok",
    "pelling",
    "lachung",
    "lachen",
    "zuluk",
    "tsomgo",
    "nathula",
    "namchi",
    "ravangla",
    "sikkim",
)

HIGH_BAND_DESTS = (
    "darjeeling",
    "gangtok",
    "pelling",
    "lachung",
    "lachen",
    "tsomgo",
    "shillong",
)

MID_BAND_DESTS = (
    "kalimpong",
    "kurseong",
    "mirik",
    "lava",
    "rishop",
    "rishyap",
    "pedong",
    "zuluk",
    "namchi",
    "ravangla",
)

TIER_BAND_RATES: Dict[str, Dict[str, int]] = {
    "high": {"backpacker": 1100, "comfort": 2600, "boutique": 5200},
    "mid": {"backpacker": 950, "comfort": 2100, "boutique": 4200},
    "foothill": {"backpacker": 850, "comfort": 1850, "boutique": 3800},
}


def _destination_rate_profile(destination: str = "") -> Dict[str, Any]:
    """Classify North Bengal, Dooars, Sikkim, and NER hubs into room-rate bands and permit status."""
    dest_lower = (destination or "").strip().lower()
    is_sikkim = any(tok in dest_lower for tok in SIKKIM_PERMIT_DESTS)
    if any(tok in dest_lower for tok in HIGH_BAND_DESTS):
        tier_band = "high"
    elif any(tok in dest_lower for tok in MID_BAND_DESTS):
        tier_band = "mid"
    else:
        tier_band = "foothill"
    return {
        "tier_band": tier_band,
        "is_sikkim": is_sikkim,
        "rates": dict(TIER_BAND_RATES[tier_band]),
    }


def _destination_room_rate(destination: str = "") -> int:
    """Return baseline double-occupancy comfort room rate in INR for a destination."""
    return int(_destination_rate_profile(destination)["rates"]["comfort"])


def _is_sikkim_destination(destination: str = "") -> bool:
    """Return True if the destination falls within Sikkim permit-regulated circuits."""
    return bool(_destination_rate_profile(destination)["is_sikkim"])


def _normalize_tier_name(tier: Optional[str]) -> str:
    raw = (tier or "comfort").strip().lower()
    if raw in {"backpacker", "budget", "economy", "shared"}:
        return "backpacker"
    if raw in {"boutique", "luxury", "heritage", "premium"}:
        return "boutique"
    return "comfort"


def get_vehicle_tier(member_count: int, base_daily_transport_inr: int = 2400) -> Dict[str, Any]:
    if member_count <= 2:
        return {
            "tier": "Shared Sumo / Reserved Hatchback",
            "daily_group_transport_inr": max(900, int(round(base_daily_transport_inr * 0.55))),
            "note": "Shared seat or compact hatchback keeps 1-2 traveler hill transfers economical.",
        }
    if member_count <= 4:
        return {
            "tier": "Reserved Hill Sedan / WagonR",
            "daily_group_transport_inr": max(2000, int(round(base_daily_transport_inr * 1.0))),
            "note": "Best cost-to-flexibility ratio for 3 to 4 travelers on hill climbs.",
        }
    if member_count <= 7:
        return {
            "tier": "Reserved Hill SUV (Innova / Bolero / Xylo)",
            "daily_group_transport_inr": max(3000, int(round(base_daily_transport_inr * 1.35))),
            "note": "High-clearance SUV recommended for steep Darjeeling and Sikkim hairpins.",
        }
    vehicles = math.ceil(member_count / 6)
    return {
        "tier": f"{vehicles} Hill SUVs / Tempo Traveller",
        "daily_group_transport_inr": max(4500, int(round(base_daily_transport_inr * (1.25 * vehicles)))),
        "note": "Prefer Rohini Road or wide NH10 corridors over steep shortcuts for larger groups.",
    }


def calculate_tier_breakdown(
    distance_km: float,
    days: int,
    travelers: int,
    destination: str = "",
    tier: str = "comfort",
) -> Dict[str, Any]:
    """Compute realistic integer-INR regional trip pricing for backpacker, comfort, or boutique tiers."""
    safe_days = max(1, min(14, int(days or 2)))
    safe_pax = max(1, min(24, int(travelers or 2)))
    safe_km = max(5.0, float(distance_km or 60.0))
    nights = max(0, safe_days - 1)
    rooms = max(1, math.ceil(safe_pax / 2))
    round_km = max(14.0, safe_km * 2.0)
    local_km = nights * 30.0

    profile = _destination_rate_profile(destination)
    is_sikkim = bool(profile["is_sikkim"])
    rates = profile["rates"]
    norm_tier = _normalize_tier_name(tier)

    if norm_tier == "backpacker":
        tier_label = "Backpacker & Shared Transit"
        seat_one_way = max(160, min(950, int(round(safe_km * 5.5))))
        local_shared = safe_pax * (140 if safe_days == 1 else safe_days * 180)
        transport_inr = int(round((seat_one_way * 2 * safe_pax) + local_shared))
        vehicle_rec = "Shared Auto / Local Bus" if safe_km < 25.0 else "Shared Sumo / Local Hill Cab"
        vehicle_note = (
            "Shared local transit keeps short foothill transfers low cost."
            if safe_km < 25.0
            else "Shared Sumo seats and NBSTC buses keep long hill climbs affordable."
        )
        room_rate = int(rates["backpacker"])
        stay_inr = rooms * nights * room_rate
        stay_style = "Verified Local Homestay / Hostel"
        food_daily_pp = 450
        food_inr = safe_pax * safe_days * food_daily_pp
        act_daily_pp = 150
        sikkim_permit_inr = safe_pax * 350 if is_sikkim else 0
        activities_inr = (safe_pax * safe_days * act_daily_pp) + sikkim_permit_inr
        buffer_inr = max(200, int(round(safe_pax * 150)))
    elif norm_tier == "boutique":
        tier_label = "Boutique & Heritage"
        if safe_pax <= 4:
            vehicle_rec = "Private Innova Crysta / Hill SUV"
            transport_inr = max(3200, int(round(round_km * 28.0 + max(1, nights) * 2600)))
            vehicle_note = "Dedicated Innova Crysta with flexible scenic stops and driver waiting."
        else:
            vehicles = math.ceil(safe_pax / 5)
            vehicle_rec = f"{vehicles} Private Innova Crysta SUVs"
            per_vehicle = max(3200, int(round(round_km * 28.0 + max(1, nights) * 2600)))
            transport_inr = vehicles * per_vehicle
            vehicle_note = "Paired private Innova Crysta SUVs provide ample mountain luggage space."
        room_rate = int(rates["boutique"])
        stay_inr = rooms * nights * room_rate
        stay_style = "Heritage Bungalow / Boutique Tea Estate"
        food_daily_pp = 1250
        food_inr = safe_pax * safe_days * food_daily_pp
        act_daily_pp = 550
        sikkim_permit_inr = safe_pax * 600 if is_sikkim else 0
        activities_inr = (safe_pax * safe_days * act_daily_pp) + sikkim_permit_inr
        subtotal = transport_inr + stay_inr + food_inr + activities_inr
        buffer_inr = max(1000, int(round(subtotal * 0.10)))
    else:
        tier_label = "Smart Comfort"
        if safe_pax <= 2:
            vehicle_rec = "Shared Sumo / Reserved Hatchback"
            transport_inr = max(1100, int(round(round_km * 15.0 + local_km * 13.0)))
            vehicle_note = "Reserved hatchback or shared front-row cab balances cost and comfort."
        elif safe_pax <= 4:
            vehicle_rec = "Reserved Hill Sedan / WagonR"
            transport_inr = max(2200, int(round(round_km * 21.0 + nights * 1650)))
            vehicle_note = "Dedicated hill sedan or WagonR suits 3 to 4 travelers on paved climbs."
        elif safe_pax <= 7:
            vehicle_rec = "Reserved Hill SUV (Innova / Bolero / Xylo)"
            transport_inr = max(3400, int(round(round_km * 27.0 + nights * 2400)))
            vehicle_note = "High-clearance 6-7 seater SUV recommended for steep bends and luggage."
        else:
            vehicles = math.ceil(safe_pax / 6)
            vehicle_rec = f"{vehicles} Hill SUVs / Tempo Traveller"
            per_vehicle = max(3400, int(round(round_km * 27.0 + nights * 2400)))
            transport_inr = vehicles * per_vehicle
            vehicle_note = "Prefer Rohini Road or wide NH10 corridors over steep shortcuts for larger crews."
        room_rate = int(rates["comfort"])
        stay_inr = rooms * nights * room_rate
        stay_style = "Mid-Range Homestay / Hill Hotel"
        food_daily_pp = 750
        food_inr = safe_pax * safe_days * food_daily_pp
        act_daily_pp = 300
        sikkim_permit_inr = safe_pax * 450 if is_sikkim else 0
        activities_inr = (safe_pax * safe_days * act_daily_pp) + sikkim_permit_inr
        subtotal = transport_inr + stay_inr + food_inr + activities_inr
        buffer_inr = max(500, int(round(subtotal * 0.08)))

    total_inr = int(transport_inr + stay_inr + food_inr + activities_inr + buffer_inr)
    per_person_inr = int(math.ceil(total_inr / safe_pax))

    return {
        "tier": norm_tier,
        "tier_label": tier_label,
        "transport_inr": int(transport_inr),
        "stay_inr": int(stay_inr),
        "food_inr": int(food_inr),
        "activities_inr": int(activities_inr),
        "buffer_inr": int(buffer_inr),
        "total_inr": total_inr,
        "per_person_inr": per_person_inr,
        "days": safe_days,
        "nights": nights,
        "travelers": safe_pax,
        "rooms_needed": rooms,
        "room_rate_inr": room_rate,
        "food_daily_per_person_inr": food_daily_pp,
        "activities_daily_per_person_inr": act_daily_pp,
        "daily_transport_inr": max(400, int(round(transport_inr / safe_days))),
        "sikkim_permit_buffer_inr": int(sikkim_permit_inr),
        "is_sikkim": is_sikkim,
        "tier_band": profile["tier_band"],
        "vehicle_recommendation": vehicle_rec,
        "vehicle_note": vehicle_note,
        "stay_style": stay_style,
        "distance_km_used": round(safe_km, 1),
        "pricing_basis": f"Regional {tier_label} market model",
    }


def fit_trip_to_budget(
    distance_km: float,
    days: int,
    travelers: int,
    destination: str = "",
    budget_per_person_inr: Optional[int] = None,
    total_budget_inr: Optional[int] = None,
) -> Dict[str, Any]:
    """Select the highest regional tier strictly inside the entered INR budget, or report honest shortfall."""
    safe_days = max(1, min(14, int(days or 2)))
    safe_pax = max(1, min(24, int(travelers or 2)))
    safe_km = max(5.0, float(distance_km or 60.0))

    bp = calculate_tier_breakdown(safe_km, safe_days, safe_pax, destination, "backpacker")
    cm = calculate_tier_breakdown(safe_km, safe_days, safe_pax, destination, "comfort")
    bt = calculate_tier_breakdown(safe_km, safe_days, safe_pax, destination, "boutique")
    all_tiers = {"backpacker": bp, "comfort": cm, "boutique": bt}

    cap_total: Optional[int] = None
    cap_per_person: Optional[int] = None
    if total_budget_inr is not None and int(total_budget_inr) > 0:
        cap_total = int(total_budget_inr)
        cap_per_person = int(cap_total // safe_pax)
    elif budget_per_person_inr is not None and int(budget_per_person_inr) > 0:
        cap_per_person = int(budget_per_person_inr)
        cap_total = int(cap_per_person * safe_pax)

    if cap_total is None or cap_per_person is None:
        return {
            **cm,
            "matched_tier": cm["tier"],
            "matched_tier_label": cm["tier_label"],
            "fits": True,
            "fits_budget": True,
            "budget_cap_applied": False,
            "cap_total_inr": None,
            "cap_per_person_inr": None,
            "remaining_budget_inr": 0,
            "remaining_per_person_inr": 0,
            "shortfall_total_inr": 0,
            "shortfall_per_person_inr": 0,
            "min_viable_total_inr": bp["total_inr"],
            "min_viable_per_person_inr": bp["per_person_inr"],
            "suggested_days": safe_days,
            "all_tiers": all_tiers,
        }

    chosen: Optional[Dict[str, Any]] = None
    for candidate in (bt, cm, bp):
        if candidate["total_inr"] <= cap_total and candidate["per_person_inr"] <= cap_per_person:
            chosen = candidate
            break

    if chosen is not None:
        return {
            **chosen,
            "matched_tier": chosen["tier"],
            "matched_tier_label": chosen["tier_label"],
            "fits": True,
            "fits_budget": True,
            "budget_cap_applied": True,
            "cap_total_inr": cap_total,
            "cap_per_person_inr": cap_per_person,
            "remaining_budget_inr": max(0, cap_total - chosen["total_inr"]),
            "remaining_per_person_inr": max(0, cap_per_person - chosen["per_person_inr"]),
            "shortfall_total_inr": 0,
            "shortfall_per_person_inr": 0,
            "min_viable_total_inr": bp["total_inr"],
            "min_viable_per_person_inr": bp["per_person_inr"],
            "suggested_days": safe_days,
            "all_tiers": all_tiers,
        }

    shortfall_total_inr = max(1, bp["total_inr"] - cap_total)
    shortfall_per_person_inr = max(1, bp["per_person_inr"] - cap_per_person)
    suggested_days: Optional[int] = None
    for d in range(safe_days - 1, 0, -1):
        cand_bp = calculate_tier_breakdown(safe_km, d, safe_pax, destination, "backpacker")
        if cand_bp["total_inr"] <= cap_total and cand_bp["per_person_inr"] <= cap_per_person:
            suggested_days = d
            break

    return {
        **bp,
        "matched_tier": bp["tier"],
        "matched_tier_label": bp["tier_label"],
        "fits": False,
        "fits_budget": False,
        "budget_cap_applied": True,
        "cap_total_inr": cap_total,
        "cap_per_person_inr": cap_per_person,
        "remaining_budget_inr": 0,
        "remaining_per_person_inr": 0,
        "shortfall_total_inr": shortfall_total_inr,
        "shortfall_per_person_inr": shortfall_per_person_inr,
        "min_viable_total_inr": bp["total_inr"],
        "min_viable_per_person_inr": bp["per_person_inr"],
        "suggested_days": suggested_days,
        "all_tiers": all_tiers,
    }


def _apply_custom_rate_overrides(
    base: Dict[str, Any],
    base_daily_stay_inr: Optional[int] = None,
    base_daily_food_per_person_inr: Optional[int] = None,
    base_activities_per_person_inr: Optional[int] = None,
) -> Dict[str, Any]:
    """Apply explicit daily stay/food/activity rate overrides cleanly on top of a tier breakdown."""
    has_override = any(
        val is not None
        for val in (base_daily_stay_inr, base_daily_food_per_person_inr, base_activities_per_person_inr)
    )
    if not has_override:
        return base

    updated = dict(base)
    safe_pax = int(updated["travelers"])
    safe_days = int(updated["days"])
    nights = int(updated["nights"])
    rooms = int(updated["rooms_needed"])

    if base_daily_stay_inr is not None:
        room_rate = max(0, int(base_daily_stay_inr))
        updated["room_rate_inr"] = room_rate
        updated["stay_inr"] = rooms * nights * room_rate
    if base_daily_food_per_person_inr is not None:
        food_rate = max(0, int(base_daily_food_per_person_inr))
        updated["food_daily_per_person_inr"] = food_rate
        updated["food_inr"] = safe_pax * safe_days * food_rate
    if base_activities_per_person_inr is not None:
        act_rate = max(0, int(base_activities_per_person_inr))
        updated["activities_daily_per_person_inr"] = act_rate
        updated["activities_inr"] = (safe_pax * safe_days * act_rate) + int(
            updated.get("sikkim_permit_buffer_inr") or 0
        )

    total_inr = int(
        updated["transport_inr"]
        + updated["stay_inr"]
        + updated["food_inr"]
        + updated["activities_inr"]
        + updated["buffer_inr"]
    )
    updated["total_inr"] = total_inr
    updated["per_person_inr"] = int(math.ceil(total_inr / safe_pax))
    return updated


def estimate_trip_pricing(
    distance_km: float,
    days: int,
    travelers: int,
    destination: str = "",
    base_daily_stay_inr: Optional[int] = None,
    base_daily_food_per_person_inr: Optional[int] = None,
    base_activities_per_person_inr: Optional[int] = None,
    budget_per_person_inr: Optional[int] = None,
    total_budget_inr: Optional[int] = None,
    tier: Optional[str] = None,
) -> Dict[str, Any]:
    """Backwards-compatible pricing wrapper powered by the unified 3-tier regional model."""
    if tier and tier.strip().lower() in {"backpacker", "comfort", "boutique", "budget", "mid", "midrange", "luxury", "heritage"}:
        chosen = calculate_tier_breakdown(distance_km, days, travelers, destination, tier)
        fit_ref = fit_trip_to_budget(
            distance_km,
            days,
            travelers,
            destination,
            budget_per_person_inr=budget_per_person_inr,
            total_budget_inr=total_budget_inr,
        )
        base = {
            **fit_ref,
            **chosen,
            "matched_tier": chosen["tier"],
            "matched_tier_label": chosen["tier_label"],
        }
        return _apply_custom_rate_overrides(
            base,
            base_daily_stay_inr=base_daily_stay_inr,
            base_daily_food_per_person_inr=base_daily_food_per_person_inr,
            base_activities_per_person_inr=base_activities_per_person_inr,
        )

    fit = fit_trip_to_budget(
        distance_km=distance_km,
        days=days,
        travelers=travelers,
        destination=destination,
        budget_per_person_inr=budget_per_person_inr,
        total_budget_inr=total_budget_inr,
    )
    if not fit.get("budget_cap_applied"):
        fit = _apply_custom_rate_overrides(
            fit,
            base_daily_stay_inr=base_daily_stay_inr,
            base_daily_food_per_person_inr=base_daily_food_per_person_inr,
            base_activities_per_person_inr=base_activities_per_person_inr,
        )
    return fit


def _build_explicit_tier_result(
    distance_km: float,
    days: int,
    travelers: int,
    destination: str,
    tier: str,
    budget_per_person_inr: Optional[int] = None,
    total_budget_inr: Optional[int] = None,
) -> Dict[str, Any]:
    chosen = calculate_tier_breakdown(distance_km, days, travelers, destination, tier)
    fit_ref = fit_trip_to_budget(
        distance_km=distance_km,
        days=days,
        travelers=travelers,
        destination=destination,
        budget_per_person_inr=budget_per_person_inr,
        total_budget_inr=total_budget_inr,
    )
    cap_total = fit_ref.get("cap_total_inr")
    cap_pp = fit_ref.get("cap_per_person_inr")
    if cap_total is not None and cap_pp is not None:
        fits = chosen["total_inr"] <= cap_total and chosen["per_person_inr"] <= cap_pp
        remaining_total = max(0, cap_total - chosen["total_inr"]) if fits else 0
        remaining_pp = max(0, cap_pp - chosen["per_person_inr"]) if fits else 0
        shortfall_total = 0 if fits else max(1, chosen["total_inr"] - cap_total)
        shortfall_pp = 0 if fits else max(1, chosen["per_person_inr"] - cap_pp)
    else:
        fits = True
        remaining_total = 0
        remaining_pp = 0
        shortfall_total = 0
        shortfall_pp = 0

    return {
        **fit_ref,
        **chosen,
        "matched_tier": chosen["tier"],
        "matched_tier_label": chosen["tier_label"],
        "fits": fits,
        "fits_budget": fits,
        "remaining_budget_inr": remaining_total,
        "remaining_per_person_inr": remaining_pp,
        "shortfall_total_inr": shortfall_total,
        "shortfall_per_person_inr": shortfall_pp,
    }


def calculate_group_budget(
    members: List[Dict[str, Any]],
    days: int,
    base_daily_stay_inr: Optional[int] = None,
    base_daily_food_per_person_inr: Optional[int] = None,
    base_daily_transport_inr: Optional[int] = None,
    base_activities_per_person_inr: Optional[int] = None,
    distance_km: Optional[float] = None,
    destination: Optional[str] = None,
    budget_per_person_inr: Optional[int] = None,
    total_budget_inr: Optional[int] = None,
    tier: Optional[str] = None,
) -> Dict[str, Any]:
    """Compute unified group budget breakdown and per-member split using the 3-tier regional model."""
    safe_members = members if members else [{"name": "Solo Traveler", "origin": "Siliguri"}]
    member_count = max(1, min(24, len(safe_members)))
    safe_days = max(1, min(14, int(days or 2)))
    clean_dest = (destination or "").strip()

    resolved_dist_km: float
    if distance_km is not None and float(distance_km) > 0:
        resolved_dist_km = float(distance_km)
    elif clean_dest:
        first_origin = str(safe_members[0].get("origin") or "Siliguri").strip() or "Siliguri"
        orig_geo = resolve_location(first_origin)
        dest_geo = resolve_location(clean_dest)
        straight = haversine_km(orig_geo["lat"], orig_geo["lng"], dest_geo["lat"], dest_geo["lng"])
        resolved_dist_km = max(8.0, round(straight * 1.42, 1))
    else:
        resolved_dist_km = 60.0

    explicit_tier = (tier or "").strip().lower()
    if explicit_tier and explicit_tier != "auto" and explicit_tier in {
        "backpacker",
        "budget",
        "economy",
        "shared",
        "comfort",
        "mid",
        "midrange",
        "standard",
        "boutique",
        "luxury",
        "heritage",
        "premium",
    }:
        pricing = _build_explicit_tier_result(
            distance_km=resolved_dist_km,
            days=safe_days,
            travelers=member_count,
            destination=clean_dest,
            tier=explicit_tier,
            budget_per_person_inr=budget_per_person_inr,
            total_budget_inr=total_budget_inr,
        )
    else:
        pricing = fit_trip_to_budget(
            distance_km=resolved_dist_km,
            days=safe_days,
            travelers=member_count,
            destination=clean_dest,
            budget_per_person_inr=budget_per_person_inr,
            total_budget_inr=total_budget_inr,
        )
        if not pricing.get("budget_cap_applied"):
            pricing = _apply_custom_rate_overrides(
                pricing,
                base_daily_stay_inr=base_daily_stay_inr,
                base_daily_food_per_person_inr=base_daily_food_per_person_inr,
                base_activities_per_person_inr=base_activities_per_person_inr,
            )

    stay_total = int(pricing["stay_inr"])
    transport_total = int(pricing["transport_inr"])
    food_total = int(pricing["food_inr"])
    activities_total = int(pricing["activities_inr"])
    buffer_total = int(pricing["buffer_inr"])

    shared_fixed_total = stay_total + transport_total
    shared_per_person = int(round(shared_fixed_total / member_count))

    variable_group_total = food_total + activities_total + buffer_total
    variable_per_person_total = int(round(variable_group_total / member_count))

    total_trip_inr = int(pricing["total_inr"])
    per_person_inr = int(pricing["per_person_inr"])

    per_member_breakdown = [
        {
            "name": m.get("name", f"Member {idx + 1}"),
            "origin": m.get("origin", "Siliguri"),
            "shared_portion_inr": shared_per_person,
            "variable_portion_inr": variable_per_person_total,
            "total_per_person_inr": shared_per_person + variable_per_person_total,
        }
        for idx, m in enumerate(safe_members)
    ]

    return {
        "member_count": member_count,
        "days": safe_days,
        "nights": pricing["nights"],
        "rooms_needed": pricing["rooms_needed"],
        "vehicle_recommendation": pricing["vehicle_recommendation"],
        "vehicle_note": pricing["vehicle_note"],
        "stay_style": pricing["stay_style"],
        "stay_total_inr": stay_total,
        "transport_total_inr": transport_total,
        "shared_fixed_total_inr": shared_fixed_total,
        "shared_fixed_per_person_inr": shared_per_person,
        "food_total_inr": food_total,
        "activities_total_inr": activities_total,
        "per_person_variable_total_inr": variable_per_person_total,
        "total_trip_inr": total_trip_inr,
        "total_inr": total_trip_inr,
        "per_person_inr": per_person_inr,
        "transport_inr": transport_total,
        "stay_inr": stay_total,
        "food_inr": food_total,
        "activities_inr": activities_total,
        "buffer_inr": buffer_total,
        "per_member_breakdown": per_member_breakdown,
        "distance_km_used": pricing["distance_km_used"],
        "pricing_basis": pricing["pricing_basis"],
        "room_rate_inr": pricing["room_rate_inr"],
        "food_daily_per_person_inr": pricing["food_daily_per_person_inr"],
        "activities_daily_per_person_inr": pricing["activities_daily_per_person_inr"],
        "sikkim_permit_buffer_inr": pricing["sikkim_permit_buffer_inr"],
        "matched_tier": pricing["matched_tier"],
        "matched_tier_label": pricing["matched_tier_label"],
        "fits": pricing["fits"],
        "fits_budget": pricing["fits_budget"],
        "budget_cap_applied": pricing["budget_cap_applied"],
        "cap_total_inr": pricing["cap_total_inr"],
        "cap_per_person_inr": pricing["cap_per_person_inr"],
        "remaining_budget_inr": pricing["remaining_budget_inr"],
        "remaining_per_person_inr": pricing["remaining_per_person_inr"],
        "shortfall_total_inr": pricing["shortfall_total_inr"],
        "shortfall_per_person_inr": pricing["shortfall_per_person_inr"],
        "min_viable_total_inr": pricing["min_viable_total_inr"],
        "min_viable_per_person_inr": pricing["min_viable_per_person_inr"],
        "suggested_days": pricing["suggested_days"],
        "all_tiers": pricing["all_tiers"],
    }


recalculate_group_budget = calculate_group_budget


def settle_expenses(expenses: List[Dict[str, Any]], member_names: List[str]) -> Dict[str, Any]:
    names_ordered: List[str] = []
    for n in member_names:
        cleaned = (n or "").strip()
        if cleaned and cleaned not in names_ordered:
            names_ordered.append(cleaned)
    for exp in expenses:
        payer = str(exp.get("paid_by", "")).strip()
        if payer and payer not in names_ordered:
            names_ordered.append(payer)

    if not names_ordered:
        return {"total_spent_inr": 0.0, "equal_share_inr": 0.0, "balances": [], "settlements": []}

    paid_map = {name: 0.0 for name in names_ordered}
    total_spent = 0.0
    for exp in expenses:
        amt = float(exp.get("amount", 0.0))
        payer = str(exp.get("paid_by", "")).strip()
        if amt > 0 and payer in paid_map:
            paid_map[payer] += amt
            total_spent += amt

    equal_share = total_spent / len(names_ordered)
    balances = []
    creditors = []
    debtors = []

    for name in names_ordered:
        paid = round(paid_map[name], 2)
        net = round(paid - equal_share, 2)
        balances.append({
            "name": name,
            "paid_inr": paid,
            "share_inr": round(equal_share, 2),
            "net_balance_inr": net,
        })
        if net >= 1.0:
            creditors.append([name, net])
        elif net <= -1.0:
            debtors.append([name, -net])

    creditors.sort(key=lambda x: x[1], reverse=True)
    debtors.sort(key=lambda x: x[1], reverse=True)

    settlements = []
    i, j = 0, 0
    while i < len(debtors) and j < len(creditors):
        d_name, d_amt = debtors[i]
        c_name, c_amt = creditors[j]
        transfer = round(min(d_amt, c_amt), 2)
        if transfer >= 1.0:
            settlements.append({"from": d_name, "to": c_name, "amount_inr": transfer})
        debtors[i][1] = round(d_amt - transfer, 2)
        creditors[j][1] = round(c_amt - transfer, 2)
        if debtors[i][1] < 1.0:
            i += 1
        if creditors[j][1] < 1.0:
            j += 1

    return {
        "total_spent_inr": round(total_spent, 2),
        "equal_share_inr": round(equal_share, 2),
        "balances": balances,
        "settlements": settlements,
    }


def _row_to_expense_dict(row: sqlite3.Row) -> Dict[str, Any]:
    keys = set(row.keys())
    return {
        "id": int(row["id"]),
        "room_code": row["room_code"],
        "paid_by": row["paid_by"],
        "category": row["category"],
        "amount": float(row["amount"]),
        "note": row["note"] if row["note"] is not None else "",
        "created_at": row["created_at"],
        "client_uuid": row["client_uuid"] if "client_uuid" in keys else None,
    }


def create_expense_on_conn(
    conn: sqlite3.Connection,
    room_code: str,
    paid_by: str,
    category: str = "General",
    amount: float = 0.0,
    note: str = "",
    client_uuid: Optional[str] = None,
    created_at: Optional[str] = None,
) -> Tuple[Dict[str, Any], bool]:
    """Insert an INR expense idempotently on an open SQLite connection.

    Returns (expense_dict, created_new). If client_uuid already exists for the
    same room, returns the existing row without inserting a duplicate.
    """
    if isinstance(amount, bool):
        raise ValueError("Expense amount must be a valid number greater than zero.")
    try:
        numeric_amount = float(amount)
    except (TypeError, ValueError):
        raise ValueError("Expense amount must be a valid number greater than zero.")
    if not math.isfinite(numeric_amount) or numeric_amount <= 0:
        raise ValueError("Expense amount must be greater than zero.")

    payer = str(paid_by or "").strip()
    if not payer:
        raise ValueError("Payer name is required.")

    clean_room = (room_code or "").strip().upper() or "LOCAL-DRAFT"
    clean_cat = (category or "").strip() or "General"
    clean_note = (note or "").strip()
    clean_uuid = str(client_uuid).strip() if client_uuid is not None else ""
    clean_uuid_or_none: Optional[str] = clean_uuid or None
    now = created_at or datetime.now(timezone.utc).isoformat()

    if clean_uuid_or_none is not None:
        existing = conn.execute(
            "SELECT id, room_code, paid_by, category, amount, note, created_at, client_uuid "
            "FROM expenses WHERE client_uuid = ?",
            (clean_uuid_or_none,),
        ).fetchone()
        if existing is not None:
            if str(existing["room_code"]).upper() != clean_room:
                raise ValueError("Expense client_uuid already belongs to a different room.")
            return _row_to_expense_dict(existing), False

    try:
        cur = conn.execute(
            "INSERT INTO expenses (room_code, paid_by, category, amount, note, created_at, client_uuid) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (clean_room, payer, clean_cat, numeric_amount, clean_note, now, clean_uuid_or_none),
        )
        new_id = int(cur.lastrowid)
    except sqlite3.IntegrityError:
        if clean_uuid_or_none is not None:
            existing = conn.execute(
                "SELECT id, room_code, paid_by, category, amount, note, created_at, client_uuid "
                "FROM expenses WHERE client_uuid = ?",
                (clean_uuid_or_none,),
            ).fetchone()
            if existing is not None:
                if str(existing["room_code"]).upper() != clean_room:
                    raise ValueError("Expense client_uuid already belongs to a different room.")
                return _row_to_expense_dict(existing), False
        raise

    return (
        {
            "id": new_id,
            "room_code": clean_room,
            "paid_by": payer,
            "category": clean_cat,
            "amount": numeric_amount,
            "note": clean_note,
            "created_at": now,
            "client_uuid": clean_uuid_or_none,
        },
        True,
    )


def create_expense(
    room_code: str,
    paid_by: str,
    category: str = "General",
    amount: float = 0.0,
    note: str = "",
    client_uuid: Optional[str] = None,
    created_at: Optional[str] = None,
) -> Dict[str, Any]:
    """Create an INR expense in SQLite, deduplicating cleanly when client_uuid is supplied."""
    conn = get_connection()
    try:
        expense, created = create_expense_on_conn(
            conn,
            room_code=room_code,
            paid_by=paid_by,
            category=category,
            amount=amount,
            note=note,
            client_uuid=client_uuid,
            created_at=created_at,
        )
        if created:
            conn.commit()
        return expense
    finally:
        conn.close()


def list_expenses_on_conn(conn: sqlite3.Connection, room_code: str) -> List[Dict[str, Any]]:
    """Return room expenses ordered newest-first using an open SQLite connection."""
    clean_room = (room_code or "").strip().upper() or "LOCAL-DRAFT"
    rows = conn.execute(
        "SELECT id, room_code, paid_by, category, amount, note, created_at, client_uuid "
        "FROM expenses WHERE UPPER(room_code) = ? ORDER BY id DESC",
        (clean_room,),
    ).fetchall()
    return [_row_to_expense_dict(r) for r in rows]


def list_expenses(room_code: str) -> List[Dict[str, Any]]:
    """Return all INR expenses for a room ordered newest-first."""
    conn = get_connection()
    try:
        return list_expenses_on_conn(conn, room_code)
    finally:
        conn.close()


def delete_expense_on_conn(
    conn: sqlite3.Connection,
    expense_id: Optional[int] = None,
    client_uuid: Optional[str] = None,
    room_code: Optional[str] = None,
) -> Dict[str, Any]:
    """Delete an expense by server id or client_uuid on an open SQLite connection.

    When room_code is provided, deletion is strictly scoped to that room so
    cross-room deletes cannot occur.
    """
    clean_room = (room_code or "").strip().upper() or None
    clean_uuid = str(client_uuid).strip() if client_uuid is not None else ""
    clean_uuid_or_none: Optional[str] = clean_uuid or None

    parsed_id: Optional[int] = None
    if expense_id is not None:
        if isinstance(expense_id, bool):
            raise ValueError("Invalid expense_id.")
        try:
            parsed_id = int(expense_id)
        except (TypeError, ValueError):
            raise ValueError("Invalid expense_id.")

    if parsed_id is None and clean_uuid_or_none is None:
        raise ValueError("Either expense_id or client_uuid is required.")

    row = None
    if parsed_id is not None:
        if clean_room:
            row = conn.execute(
                "SELECT id, room_code, client_uuid FROM expenses WHERE id = ? AND UPPER(room_code) = ?",
                (parsed_id, clean_room),
            ).fetchone()
        else:
            row = conn.execute(
                "SELECT id, room_code, client_uuid FROM expenses WHERE id = ?",
                (parsed_id,),
            ).fetchone()

    if row is None and clean_uuid_or_none is not None:
        if clean_room:
            row = conn.execute(
                "SELECT id, room_code, client_uuid FROM expenses WHERE client_uuid = ? AND UPPER(room_code) = ?",
                (clean_uuid_or_none, clean_room),
            ).fetchone()
        else:
            row = conn.execute(
                "SELECT id, room_code, client_uuid FROM expenses WHERE client_uuid = ?",
                (clean_uuid_or_none,),
            ).fetchone()

    if row is None:
        return {
            "deleted": False,
            "id": parsed_id,
            "client_uuid": clean_uuid_or_none,
            "room_code": clean_room,
        }

    target_id = int(row["id"])
    if clean_room:
        conn.execute(
            "DELETE FROM expenses WHERE id = ? AND UPPER(room_code) = ?",
            (target_id, clean_room),
        )
    else:
        conn.execute("DELETE FROM expenses WHERE id = ?", (target_id,))

    return {
        "deleted": True,
        "id": target_id,
        "client_uuid": row["client_uuid"],
        "room_code": row["room_code"],
    }


def delete_expense(
    expense_id: Optional[int] = None,
    *,
    client_uuid: Optional[str] = None,
    room_code: Optional[str] = None,
) -> Dict[str, Any]:
    """Delete an expense by integer expense_id or client_uuid, optionally scoped by room_code."""
    conn = get_connection()
    try:
        result = delete_expense_on_conn(
            conn,
            expense_id=expense_id,
            client_uuid=client_uuid,
            room_code=room_code,
        )
        conn.commit()
        return result
    finally:
        conn.close()
