from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from budget_engine import estimate_trip_pricing
from db import get_connection
from geo_live_engine import haversine_km, is_valid_coord, resolve_location, reverse_geocode

BACKEND_DIR = Path(__file__).resolve().parent
SEED_PATH = BACKEND_DIR / "data" / "north_bengal_seed.json"


def _to_int(val: Any, default: int) -> int:
    try:
        return int(round(float(val)))
    except (TypeError, ValueError):
        return default


def _to_float(val: Any) -> float | None:
    try:
        num = float(val)
        return num if num == num else None
    except (TypeError, ValueError):
        return None


def _load_seed_destinations() -> List[Dict[str, Any]]:
    if not SEED_PATH.exists():
        return []
    raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    dests = raw.get("destinations", []) if isinstance(raw, dict) else []
    stays_list = raw.get("stays_and_dining", []) if isinstance(raw, dict) else []
    corridors_list = raw.get("corridors", []) if isinstance(raw, dict) else []
    is_weekend = datetime.now(timezone.utc).weekday() in (4, 5, 6)

    corridor_hours: Dict[str, float] = {}
    for c in corridors_list:
        if isinstance(c, dict) and c.get("destination") and c.get("duration_min_approx"):
            corridor_hours[str(c["destination"]).strip().lower()] = round(float(c["duration_min_approx"]) / 60.0, 1)

    normalized: List[Dict[str, Any]] = []
    for idx, item in enumerate(dests):
        if not isinstance(item, dict):
            continue
        coords = item.get("coordinates") if isinstance(item.get("coordinates"), dict) else {}
        coord_list = item.get("coords") if isinstance(item.get("coords"), list) else []
        lat = _to_float(
            item.get("lat")
            if item.get("lat") is not None
            else item.get("latitude")
            if item.get("latitude") is not None
            else coords.get("lat")
            if coords.get("lat") is not None
            else (coord_list[0] if len(coord_list) >= 2 else None)
        )
        lng = _to_float(
            item.get("lng")
            if item.get("lng") is not None
            else item.get("lon")
            if item.get("lon") is not None
            else item.get("longitude")
            if item.get("longitude") is not None
            else coords.get("lng")
            if coords.get("lng") is not None
            else (coord_list[1] if len(coord_list) >= 2 else None)
        )
        name = str(item.get("destination_name") or item.get("name") or f"Spot {idx + 1}").strip()
        dest_id = str(item.get("id") or item.get("destination_id") or name.lower().replace(" ", "_")).strip()
        min_day = _to_int(item.get("min_budget_per_day_inr"), 1500)

        matching_stays = [
            s for s in stays_list
            if isinstance(s, dict) and str(s.get("destination_id", "")).lower() == dest_id.lower()
        ]
        stay_pick = next((s for s in matching_stays if _to_int(s.get("avg_stay_inr"), 0) > 0), None)

        stay_base = _to_int(
            item.get("base_daily_stay_inr") or item.get("avg_stay_inr") or item.get("stay_per_night_inr")
            or (stay_pick.get("avg_stay_inr") if stay_pick else None),
            max(1200, int(min_day * 0.9)),
        )

        weekday_rush = str(item.get("weekday_rush") or "").strip()
        weekend_rush = str(item.get("weekend_rush") or "").strip()
        raw_rush = str(
            item.get("rush_level")
            or item.get("crowd_level")
            or (weekend_rush if (is_weekend and weekend_rush) else (weekday_rush or weekend_rush))
            or "Moderate"
        ).strip()
        rush_lower = raw_rush.lower()
        if "peak" in rush_lower or "high" in rush_lower:
            rush_level = "High"
        elif "low" in rush_lower or "calm" in rush_lower or "quiet" in rush_lower:
            rush_level = "Low"
        else:
            rush_level = "Moderate"

        permit_note = str(
            item.get("permit_notes")
            or item.get("permit_note")
            or item.get("border_note")
            or ("Regional or Inner Line permit required." if item.get("permit_required") else "")
        ).strip()

        normalized.append({
            "destination_id": dest_id,
            "destination_name": name,
            "region": str(item.get("region") or item.get("corridor") or "North Bengal / Sikkim").strip(),
            "elevation_m": _to_int(item.get("elevation_m") or item.get("elevation"), 0) or None,
            "rush_level": rush_level,
            "best_window": str(item.get("best_months") or item.get("best_time") or item.get("best_season") or "Oct to May (Clear Hill Views)").strip(),
            "drive_hours": corridor_hours.get(name.lower()),
            "lat": lat,
            "lng": lng,
            "permit_note": permit_note,
            "base_daily_stay_inr": stay_base,
            "base_daily_food_per_person_inr": 750,
            "base_daily_transport_inr": 2400,
            "base_activities_per_person_inr": 300,
            "approx_per_person_day_inr": max(1500, int(round((stay_base / 2.0) + 750 + 800 + 300))),
        })
    return normalized


def ensure_plan_selections_table() -> None:
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS plan_selections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                destination_id TEXT NOT NULL,
                destination_name TEXT NOT NULL,
                origin TEXT DEFAULT 'Siliguri',
                room_code TEXT DEFAULT 'LOCAL-DRAFT',
                created_at TEXT NOT NULL
            )
            """
        )
        row = conn.execute("SELECT COUNT(*) AS cnt FROM plan_selections").fetchone()
        count = int(row["cnt"]) if row else 0
        if count == 0:
            dests = _load_seed_destinations()
            if dests:
                now = datetime.now(timezone.utc).isoformat()
                seed_weights = [3, 2, 2, 1, 1, 1]
                rows_to_insert = []
                for idx, weight in enumerate(seed_weights):
                    target = dests[idx % len(dests)]
                    for _ in range(weight):
                        rows_to_insert.append((
                            target["destination_id"],
                            target["destination_name"],
                            "Siliguri",
                            "SEED-PULSE",
                            now,
                        ))
                conn.executemany(
                    "INSERT INTO plan_selections (destination_id, destination_name, origin, room_code, created_at) VALUES (?, ?, ?, ?, ?)",
                    rows_to_insert,
                )
        conn.commit()
    finally:
        conn.close()


def _get_selection_counts() -> Dict[str, int]:
    ensure_plan_selections_table()
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT LOWER(destination_name) AS key_name, COUNT(*) AS cnt FROM plan_selections GROUP BY LOWER(destination_name)"
        ).fetchall()
        return {str(r["key_name"]): int(r["cnt"]) for r in rows}
    finally:
        conn.close()


def record_selection(destination_id: str, destination_name: str, origin: str = "Siliguri", room_code: str = "LOCAL-DRAFT") -> Dict[str, Any]:
    ensure_plan_selections_table()
    clean_name = destination_name.strip()
    clean_id = (destination_id or clean_name.lower().replace(" ", "_")).strip()
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    clean_room = (room_code or "LOCAL-DRAFT").strip() or "LOCAL-DRAFT"
    now = datetime.now(timezone.utc).isoformat()

    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        conn.execute(
            "INSERT INTO plan_selections (destination_id, destination_name, origin, room_code, created_at) VALUES (?, ?, ?, ?, ?)",
            (clean_id, clean_name, clean_origin, clean_room, now),
        )
        conn.commit()
        row = conn.execute(
            "SELECT COUNT(*) AS cnt FROM plan_selections WHERE LOWER(destination_name) = LOWER(?)",
            (clean_name,),
        ).fetchone()
        updated_count = int(row["cnt"]) if row else 1
    finally:
        conn.close()

    return {
        "recorded": True,
        "destination_id": clean_id,
        "destination_name": clean_name,
        "active_plans_count": updated_count,
    }


def get_trending_picks(
    origin: str = "Siliguri",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> Dict[str, Any]:
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    origin_key = clean_origin.lower()
    orig = resolve_location(clean_origin, lat, lng)
    resolved_origin_name = str(orig.get("name") or clean_origin)
    if (
        is_valid_coord(lat, lng)
        and origin_key == "siliguri"
        and haversine_km(float(lat), float(lng), 26.7271, 88.3953) > 15.0
    ):
        try:
            rev = reverse_geocode(float(lat), float(lng))
            if rev.get("city") or rev.get("label"):
                resolved_origin_name = str(rev.get("city") or rev.get("label"))
        except Exception:
            pass
    resolved_origin_key = resolved_origin_name.lower()

    dests = _load_seed_destinations()
    counts = _get_selection_counts()
    now_utc = datetime.now(timezone.utc)
    is_weekend = now_utc.weekday() in (4, 5, 6)

    enriched: List[Dict[str, Any]] = []
    for d in dests:
        name_lower = d["destination_name"].lower()
        d_lat = d.get("lat")
        d_lng = d.get("lng")
        is_njp_origin = origin_key in (
            "njp",
            "new jalpaiguri",
            "new jalpaiguri railway station",
            "njp station",
        ) or "new jalpaiguri" in resolved_origin_key
        if len(dests) > 4 and (
            name_lower == origin_key
            or name_lower == resolved_origin_key
            or (is_njp_origin and name_lower == "siliguri")
            or (d_lat is not None and d_lng is not None and haversine_km(orig["lat"], orig["lng"], float(d_lat), float(d_lng)) < 2.0)
        ):
            continue

        if d_lat is not None and d_lng is not None:
            straight_km = haversine_km(orig["lat"], orig["lng"], float(d_lat), float(d_lng))
            distance_km = round(max(2.0, straight_km * 1.42), 1)
            speed_kmh = 28.0 if max(orig["lat"], float(d_lat)) > 26.82 else 38.0
            drive_hours = round(max(0.3, distance_km / speed_kmh), 1)
        else:
            distance_km = 65.0
            drive_hours = d.get("drive_hours") or 2.5

        pricing = estimate_trip_pricing(
            distance_km=distance_km,
            days=2,
            travelers=2,
            destination=d["destination_name"],
        )
        est_pp_day = int(round(pricing["per_person_inr"] / 2.0))

        rush_lower = d["rush_level"].lower()
        active_count = counts.get(name_lower, 0)

        is_nearby = distance_km <= 85.0 or drive_hours <= 3.5
        is_calm = any(word in rush_lower for word in ("low", "calm", "quiet", "offbeat"))
        is_high_rush = "high" in rush_lower

        score = (active_count * 12) + (10 if is_nearby else 0) + (6 if is_weekend and not is_calm else 0) + (4 if is_calm else 0)

        tags: List[str] = []
        if is_nearby:
            tags.append("Nearby Quick")
        if is_calm:
            tags.append("Calm Pick")
        if is_weekend or active_count >= 2 or is_high_rush:
            tags.append("Weekend Hot")

        if is_calm:
            pulse_tag = "Calm Pick"
            why = f"Lower crowd window ({distance_km} km from {resolved_origin_name}); {active_count} active plans in Pothik."
        elif is_nearby and active_count >= 2:
            pulse_tag = "Trending Now"
            tags.insert(0, "Trending Now")
            why = f"Popular short run ({distance_km} km from {resolved_origin_name}) with {active_count} active plans in Pothik."
        elif is_nearby:
            pulse_tag = "Nearby Quick"
            why = f"Easy hill or foothill getaway ({distance_km} km from {resolved_origin_name}); {active_count} active plans in Pothik."
        else:
            pulse_tag = "Weekend Hot"
            if "Weekend Hot" not in tags:
                tags.append("Weekend Hot")
            why = f"High-interest regional corridor ({distance_km} km from {resolved_origin_name}); {active_count} active plans in Pothik."

        enriched.append({
            **d,
            "distance_km": distance_km,
            "drive_hours": drive_hours,
            "base_daily_stay_inr": pricing["room_rate_inr"],
            "base_daily_food_per_person_inr": 750,
            "base_daily_transport_inr": int(round(pricing["transport_inr"] / 2.0)),
            "base_activities_per_person_inr": 300,
            "approx_per_person_day_inr": est_pp_day,
            "estimated_per_person_day_inr": est_pp_day,
            "active_plans_count": active_count,
            "active_plans": active_count,
            "pulse_tag": pulse_tag,
            "tags": list(dict.fromkeys(tags)),
            "why_trending": why,
            "_score": score,
        })

    enriched.sort(key=lambda x: (x["_score"], x["active_plans_count"], x["destination_name"]), reverse=True)
    for idx, item in enumerate(enriched):
        if idx == 0 and item["pulse_tag"] != "Calm Pick":
            item["pulse_tag"] = "Trending Now"
            if "Trending Now" not in item["tags"]:
                item["tags"].insert(0, "Trending Now")
        item.pop("_score", None)

    return {
        "origin": clean_origin,
        "origin_resolved": {
            "name": resolved_origin_name,
            "lat": orig["lat"],
            "lng": orig["lng"],
            "region": orig.get("region", ""),
        },
        "generated_at": now_utc.isoformat(),
        "picks": enriched[:8],
    }
