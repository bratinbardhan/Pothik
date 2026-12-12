from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

from geo_live_engine import haversine_km, resolve_location

TIER_ONE_HUBS = ("gangtok", "darjeeling", "pelling", "lachung", "lachen")
TIER_TWO_HUBS = ("kalimpong", "kurseong", "mirik", "lava", "rishop", "rishyap", "zuluk")
SIKKIM_PERMIT_DESTS = (
    "gangtok",
    "pelling",
    "lachung",
    "lachen",
    "zuluk",
    "tsomgo",
    "nathula",
    "sikkim",
)


def _destination_room_rate(destination: str = "") -> int:
    dest_lower = (destination or "").strip().lower()
    if any(tok in dest_lower for tok in TIER_ONE_HUBS):
        return 2800
    if any(tok in dest_lower for tok in TIER_TWO_HUBS):
        return 2200
    return 1900


def _is_sikkim_destination(destination: str = "") -> bool:
    dest_lower = (destination or "").strip().lower()
    return any(tok in dest_lower for tok in SIKKIM_PERMIT_DESTS)


def get_vehicle_tier(member_count: int, base_daily_transport_inr: int = 2400) -> Dict[str, Any]:
    if member_count <= 2:
        return {
            "tier": "Shared Sumo / Hatchback Taxi",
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


def estimate_trip_pricing(
    distance_km: float,
    days: int,
    travelers: int,
    destination: str = "",
    base_daily_stay_inr: Optional[int] = None,
    base_daily_food_per_person_inr: Optional[int] = None,
    base_activities_per_person_inr: Optional[int] = None,
) -> Dict[str, Any]:
    """Compute market-calibrated North Bengal, Dooars, and Sikkim INR trip pricing."""
    safe_days = max(1, int(days or 1))
    safe_pax = max(1, int(travelers or 1))
    safe_dist = max(4.0, float(distance_km or 68.0))
    nights = max(0, safe_days - 1)
    rooms_needed = max(1, math.ceil(safe_pax / 2))

    room_rate = (
        max(0, int(base_daily_stay_inr))
        if base_daily_stay_inr is not None
        else _destination_room_rate(destination)
    )
    stay_inr = rooms_needed * nights * room_rate

    round_km = max(16.0, float(safe_dist) * 2.0)
    local_km = max(0, safe_days - 1) * 35.0

    if safe_pax <= 2:
        vehicle_rec = "Shared Sumo / Hatchback Taxi"
        transport_inr = max(1200, int(round((round_km * 16.0) + (local_km * 14.0))))
        vehicle_note = "Shared Sumo seats or compact hatchback keep 1-2 traveler fares lean."
    elif safe_pax <= 4:
        vehicle_rec = "Reserved Hill Sedan / WagonR"
        transport_inr = max(2400, int(round((round_km * 22.0) + (max(1, safe_days - 1) * 1800))))
        vehicle_note = "Dedicated sedan or WagonR balances steep-climb agility for 3-4 travelers."
    elif safe_pax <= 7:
        vehicle_rec = "Reserved Hill SUV (Innova / Bolero / Xylo)"
        transport_inr = max(3600, int(round((round_km * 28.0) + (max(1, safe_days - 1) * 2600))))
        vehicle_note = "High-clearance 6-7 seater SUV recommended for mountain bends and luggage."
    else:
        vehicles = math.ceil(safe_pax / 6)
        vehicle_rec = f"{vehicles} Hill SUVs / Tempo Traveller"
        per_vehicle = max(3600, int(round((round_km * 28.0) + (max(1, safe_days - 1) * 2600))))
        transport_inr = vehicles * per_vehicle
        vehicle_note = "Prefer Rohini Road or wide NH10 corridors over steep shortcuts for larger crews."

    food_rate = (
        max(0, int(base_daily_food_per_person_inr))
        if base_daily_food_per_person_inr is not None
        else 750
    )
    food_inr = safe_pax * safe_days * food_rate

    act_rate = (
        max(0, int(base_activities_per_person_inr))
        if base_activities_per_person_inr is not None
        else 300
    )
    sikkim_permit_inr = (safe_pax * 400) if _is_sikkim_destination(destination) else 0
    activities_inr = (safe_pax * safe_days * act_rate) + sikkim_permit_inr

    total_inr = transport_inr + stay_inr + food_inr + activities_inr
    per_person_inr = int(round(total_inr / safe_pax))

    return {
        "transport_inr": transport_inr,
        "stay_inr": stay_inr,
        "food_inr": food_inr,
        "activities_inr": activities_inr,
        "total_inr": total_inr,
        "per_person_inr": per_person_inr,
        "rooms_needed": rooms_needed,
        "nights": nights,
        "room_rate_inr": room_rate,
        "sikkim_permit_buffer_inr": sikkim_permit_inr,
        "vehicle_recommendation": vehicle_rec,
        "vehicle_note": vehicle_note,
        "distance_km_used": round(safe_dist, 1),
        "pricing_basis": "Market-calibrated regional estimate",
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
) -> Dict[str, Any]:
    safe_members = members if members else [{"name": "Solo Traveler", "origin": "Siliguri"}]
    member_count = max(1, len(safe_members))
    safe_days = max(1, int(days or 1))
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
        resolved_dist_km = 68.0

    pricing = estimate_trip_pricing(
        distance_km=resolved_dist_km,
        days=safe_days,
        travelers=member_count,
        destination=clean_dest,
        base_daily_stay_inr=base_daily_stay_inr,
        base_daily_food_per_person_inr=base_daily_food_per_person_inr,
        base_activities_per_person_inr=base_activities_per_person_inr,
    )

    stay_total = pricing["stay_inr"]
    transport_total = pricing["transport_inr"]
    food_total = pricing["food_inr"]
    activities_total = pricing["activities_inr"]

    shared_fixed_total = stay_total + transport_total
    shared_per_person = int(round(shared_fixed_total / member_count))

    variable_group_total = food_total + activities_total
    variable_per_person_total = int(round(variable_group_total / member_count))

    total_trip_inr = pricing["total_inr"]
    per_person_inr = pricing["per_person_inr"]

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
        "stay_total_inr": stay_total,
        "transport_total_inr": transport_total,
        "shared_fixed_total_inr": shared_fixed_total,
        "shared_fixed_per_person_inr": shared_per_person,
        "food_total_inr": food_total,
        "activities_total_inr": activities_total,
        "per_person_variable_total_inr": variable_per_person_total,
        "total_trip_inr": total_trip_inr,
        "per_person_inr": per_person_inr,
        "per_member_breakdown": per_member_breakdown,
        "distance_km_used": pricing["distance_km_used"],
        "pricing_basis": pricing["pricing_basis"],
        "room_rate_inr": pricing["room_rate_inr"],
        "sikkim_permit_buffer_inr": pricing["sikkim_permit_buffer_inr"],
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
