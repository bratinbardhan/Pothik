from __future__ import annotations
import math
from typing import Any, Dict, List


def get_vehicle_tier(member_count: int, base_daily_transport_inr: int) -> Dict[str, Any]:
    if member_count <= 1:
        return {
            "tier": "Shared Sumo / Scheduled Shared Cab",
            "daily_group_transport_inr": max(650, int(round(base_daily_transport_inr * 0.4))),
            "note": "Shared seat economics keep solo hill travel affordable.",
        }
    if member_count <= 4:
        return {
            "tier": "Reserved Hatchback / Sedan (up to 4 pax)",
            "daily_group_transport_inr": max(1800, int(round(base_daily_transport_inr * 1.0))),
            "note": "Best cost-to-flexibility ratio for 2 to 4 travelers.",
        }
    if member_count <= 7:
        return {
            "tier": "High-Clearance Hill SUV (Bolero / Innova, 5-7 pax)",
            "daily_group_transport_inr": max(2800, int(round(base_daily_transport_inr * 1.35))),
            "note": "Recommended clearance for steep Darjeeling/Sikkim bypasses.",
        }
    vehicles = math.ceil(member_count / 7)
    return {
        "tier": f"Tempo Traveller or {vehicles} Hill SUVs ({member_count} pax)",
        "daily_group_transport_inr": max(4500, int(round(base_daily_transport_inr * (1.25 * vehicles)))),
        "note": "Prefer Rohini Road over steep shortcuts for Tempo Travellers.",
    }


def calculate_group_budget(
    members: List[Dict[str, Any]],
    days: int,
    base_daily_stay_inr: int,
    base_daily_food_per_person_inr: int,
    base_daily_transport_inr: int,
    base_activities_per_person_inr: int,
) -> Dict[str, Any]:
    safe_members = members if members else [{"name": "Solo Traveler", "origin": "Siliguri"}]
    member_count = max(1, len(safe_members))
    safe_days = max(1, int(days))
    nights = max(0, safe_days - 1)

    rooms_needed = math.ceil(member_count / 2)
    stay_total = max(0, int(base_daily_stay_inr)) * rooms_needed * nights

    vehicle_info = get_vehicle_tier(member_count, max(0, int(base_daily_transport_inr)))
    transport_total = vehicle_info["daily_group_transport_inr"] * safe_days

    shared_fixed_total = stay_total + transport_total
    shared_per_person = int(round(shared_fixed_total / member_count))

    food_per_person_total = max(0, int(base_daily_food_per_person_inr)) * safe_days
    activities_per_person_total = max(0, int(base_activities_per_person_inr)) * safe_days
    variable_per_person_total = food_per_person_total + activities_per_person_total
    variable_group_total = variable_per_person_total * member_count

    total_trip_inr = shared_fixed_total + variable_group_total
    per_person_inr = int(round(total_trip_inr / member_count))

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
        "nights": nights,
        "rooms_needed": rooms_needed,
        "vehicle_recommendation": vehicle_info["tier"],
        "vehicle_note": vehicle_info["note"],
        "stay_total_inr": stay_total,
        "transport_total_inr": transport_total,
        "shared_fixed_total_inr": shared_fixed_total,
        "shared_fixed_per_person_inr": shared_per_person,
        "food_total_inr": food_per_person_total * member_count,
        "activities_total_inr": activities_per_person_total * member_count,
        "per_person_variable_total_inr": variable_per_person_total,
        "total_trip_inr": total_trip_inr,
        "per_person_inr": per_person_inr,
        "per_member_breakdown": per_member_breakdown,
    }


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
