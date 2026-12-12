from __future__ import annotations

import json
import random
import sqlite3
import string
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from db import get_connection
from geo_live_engine import (
    fetch_live_pois,
    fetch_osrm_matrix,
    haversine_km,
    resolve_location,
    reverse_geocode,
)

SIKKIM_PERMIT_KEYWORDS = (
    "sikkim",
    "gangtok",
    "tsomgo",
    "nathula",
    "lachung",
    "lachen",
    "yumthang",
    "gurudongmar",
    "zuluk",
    "pelling",
)

HIGH_ALTITUDE_KEYWORDS = (
    "darjeeling",
    "sandakphu",
    "gangtok",
    "tsomgo",
    "nathula",
    "lachung",
    "lachen",
    "zuluk",
    "pelling",
    "lava",
    "rishop",
    "kalimpong",
    "kurseong",
)

DOOARS_FOREST_KEYWORDS = (
    "dooars",
    "lataguri",
    "gorumara",
    "jaldapara",
    "buxa",
    "chilapata",
    "murti",
)

CURATED_HANGOUT_HUBS: List[Dict[str, Any]] = [
    {
        "id": "city-centre-matigara",
        "name": "City Centre Mall & Cafe Plaza, Matigara",
        "mode": "hangout",
        "area": "Matigara / Siliguri West",
        "lat": 26.7219,
        "lng": 88.3812,
        "note": "Balanced hangout cafes, parking, and clean washrooms between Bagdogra and Siliguri.",
    },
    {
        "id": "vega-circle-sevoke",
        "name": "Vega Circle & Sevoke Road Cafes",
        "mode": "hangout",
        "area": "Sevoke Road / Salugara",
        "lat": 26.7524,
        "lng": 88.4368,
        "note": "Easy access for friends coming from NJP, Salugara, and Dooars or Kalimpong.",
    },
    {
        "id": "hill-cart-plaza",
        "name": "Siliguri Hill Cart & Coffee Belt",
        "mode": "hangout",
        "area": "Central Siliguri",
        "lat": 26.7278,
        "lng": 88.4235,
        "note": "Central urban midpoint near Junction with multiple budget eateries.",
    },
    {
        "id": "kurseong-heritage-cafe",
        "name": "Kurseong Heritage Tea Lounge",
        "mode": "hangout",
        "area": "Kurseong Hills",
        "lat": 26.8821,
        "lng": 88.2789,
        "note": "Mid-elevation hill meetup halfway between Siliguri and Darjeeling.",
    },
    {
        "id": "darjeeling-chowrasta-cafe",
        "name": "Chowrasta & Mall Road Tea Cafes",
        "mode": "hangout",
        "area": "Darjeeling Mall Road",
        "lat": 27.0410,
        "lng": 88.2663,
        "note": "Walkable ridge promenade with heritage bakeries and tea lounges.",
    },
    {
        "id": "kalimpong-damber-cafe",
        "name": "Kalimpong Damber Chowk Art Cafes",
        "mode": "hangout",
        "area": "Kalimpong Town",
        "lat": 27.0594,
        "lng": 88.4695,
        "note": "Central Kalimpong cafe and craft hub connecting Pedong, Lava, and Deolo.",
    },
    {
        "id": "gangtok-mg-marg-cafe",
        "name": "MG Marg Promenade & Bakeries",
        "mode": "hangout",
        "area": "MG Marg, Gangtok",
        "lat": 27.3389,
        "lng": 88.6065,
        "note": "Pedestrian-only Gangtok town center with cafes and warm dining.",
    },
    {
        "id": "mirik-sumendu-cafe",
        "name": "Sumendu Lakeside Tea & Momo Belt",
        "mode": "hangout",
        "area": "Mirik Lake",
        "lat": 26.8855,
        "lng": 88.1862,
        "note": "Relaxed pine-lined lakeside cafes with easy parking.",
    },
    {
        "id": "lataguri-forest-cafe",
        "name": "Lataguri Forest Gate Tea & Dining Hub",
        "mode": "hangout",
        "area": "Lataguri, Dooars",
        "lat": 26.7069,
        "lng": 88.7681,
        "note": "Central Dooars meetup point near Gorumara safari gate.",
    },
]

CURATED_RALLY_HUBS: List[Dict[str, Any]] = [
    {
        "id": "siliguri-junction-rally",
        "name": "Siliguri Junction & Tenzing Norgay Stand",
        "mode": "rally",
        "area": "Siliguri Central",
        "lat": 26.7263,
        "lng": 88.4178,
        "note": "Direct shared Sumo counters for Darjeeling, Kalimpong, and Gangtok.",
    },
    {
        "id": "darjeeling-more-rally",
        "name": "Darjeeling More (NH110 / NH27 Rally Hub)",
        "mode": "rally",
        "area": "Siliguri Gateway",
        "lat": 26.7327,
        "lng": 88.4044,
        "note": "Top hill-trip rally point for Rohini, Mirik, and Kurseong pickups.",
    },
    {
        "id": "bagdogra-airport-rally",
        "name": "Bagdogra Airport / Bihar More Rally Point",
        "mode": "rally",
        "area": "Bagdogra",
        "lat": 26.6812,
        "lng": 88.3286,
        "note": "Ideal pickup hub when flyers and local Siliguri friends merge for a hill cab.",
    },
    {
        "id": "njp-rally",
        "name": "New Jalpaiguri (NJP) Rail Transit Hub",
        "mode": "rally",
        "area": "NJP / Siliguri South",
        "lat": 26.6833,
        "lng": 88.4437,
        "note": "Main rail arrival pickup point with prepaid taxi and shared jeep stand.",
    },
    {
        "id": "sevoke-more-rally",
        "name": "Sevoke More Transit Junction",
        "mode": "rally",
        "area": "Sevoke Road / Central Siliguri",
        "lat": 26.7429,
        "lng": 88.4368,
        "note": "Central city intersection linking Hill Cart Road, NJP, and NH10 toward Sikkim.",
    },
    {
        "id": "sukna-rally",
        "name": "Sukna Forest Gate Rally Point",
        "mode": "rally",
        "area": "Sukna Foothills",
        "lat": 26.7916,
        "lng": 88.3627,
        "note": "Clean foothill assembly gate before ascending Rohini or NH110.",
    },
    {
        "id": "kurseong-station-rally",
        "name": "Kurseong Railway Station & Taxi Stand",
        "mode": "rally",
        "area": "Kurseong",
        "lat": 26.8821,
        "lng": 88.2789,
        "note": "Mid-hill rally stand on NH110 linking Siliguri and Darjeeling.",
    },
    {
        "id": "kalimpong-motor-stand-rally",
        "name": "Kalimpong Motor Stand",
        "mode": "rally",
        "area": "Kalimpong",
        "lat": 27.0594,
        "lng": 88.4695,
        "note": "Main shared cab and jeep hub for Pedong, Lava, Rishyap, and East Sikkim.",
    },
    {
        "id": "gangtok-snt-rally",
        "name": "Gangtok SNT & Private Taxi Stand",
        "mode": "rally",
        "area": "Gangtok",
        "lat": 27.3389,
        "lng": 88.6065,
        "note": "Central Gangtok departure hub for North, East, and West Sikkim routes.",
    },
    {
        "id": "ghoom-station-rally",
        "name": "Ghoom Railway Station Junction",
        "mode": "rally",
        "area": "Ghoom, Darjeeling",
        "lat": 27.0117,
        "lng": 88.2427,
        "note": "High-ridge junction connecting Darjeeling, Mirik-Sukhiapokhri, and Kurseong.",
    },
    {
        "id": "lataguri-more-rally",
        "name": "Lataguri More Safari & Cab Gate",
        "mode": "rally",
        "area": "Lataguri, Dooars",
        "lat": 26.7069,
        "lng": 88.7681,
        "note": "Primary Dooars highway junction connecting Chalsa, Murti, and Jalpaiguri.",
    },
]


def _dedup_meetup_candidates(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    unique: List[Dict[str, Any]] = []
    seen_names: set[str] = set()
    for item in items:
        c_name = str(item.get("name") or "").strip()
        if not c_name:
            continue
        c_low = c_name.lower()
        if c_low in seen_names:
            continue
        c_lat = float(item["lat"])
        c_lng = float(item["lng"])
        if any(haversine_km(c_lat, c_lng, float(u["lat"]), float(u["lng"])) <= 0.25 for u in unique):
            continue
        seen_names.add(c_low)
        unique.append(item)
    return unique


def solve_fair_meetup(origins: List[Dict[str, Any]], mode: str = "hangout") -> Dict[str, Any]:
    """Compute a centroid-aware Fair Meet-Up ranked by OSRM driving ETA spread and average ETA."""
    clean_mode = "rally" if str(mode).strip().lower() == "rally" else "hangout"
    safe_origins = origins if origins else [
        {"name": "Friend 1", "location": "Siliguri"},
        {"name": "Friend 2", "location": "Bagdogra"},
    ]

    resolved_origins: List[Dict[str, Any]] = []
    for idx, item in enumerate(safe_origins):
        loc = str(item.get("location") or "Siliguri").strip() or "Siliguri"
        geo = resolve_location(loc, item.get("lat"), item.get("lng"))
        resolved_origins.append(
            {
                "name": str(item.get("name") or f"Friend {idx + 1}").strip() or f"Friend {idx + 1}",
                "location": loc,
                "resolved_name": geo.get("name") or loc,
                "lat": round(float(geo["lat"]), 5),
                "lng": round(float(geo["lng"]), 5),
                "source": geo.get("source") or "regional",
            }
        )

    mean_lat = sum(o["lat"] for o in resolved_origins) / max(1, len(resolved_origins))
    mean_lng = sum(o["lng"] for o in resolved_origins) / max(1, len(resolved_origins))
    spread_km = max(
        [haversine_km(mean_lat, mean_lng, o["lat"], o["lng"]) for o in resolved_origins] + [1.0]
    )

    try:
        rev = reverse_geocode(mean_lat, mean_lng)
        centroid_label = str(rev.get("label") or rev.get("city") or "Group Midpoint").strip()
    except Exception:
        centroid_label = "Group Midpoint"

    search_radius_m = max(3500, min(18000, int(spread_km * 500)))
    raw_candidates: List[Dict[str, Any]] = []

    if clean_mode == "hangout":
        live_cafes = fetch_live_pois(mean_lat, mean_lng, kind="cafes", radius_m=search_radius_m, limit=8)
        for idx, cafe in enumerate(live_cafes):
            c_name = str(cafe.get("name") or "").strip()
            if not c_name:
                continue
            cuisine_txt = f" ({cafe['cuisine']})" if cafe.get("cuisine") else ""
            area_txt = cafe.get("locality") or centroid_label
            raw_candidates.append(
                {
                    "id": f"live-cafe-{idx}",
                    "name": c_name,
                    "area": area_txt,
                    "mode": "hangout",
                    "lat": round(float(cafe["lat"]), 5),
                    "lng": round(float(cafe["lng"]), 5),
                    "note": f"{cafe.get('type', 'Cafe')}{cuisine_txt}, {cafe.get('distance_km', 0)} km from group centroid.",
                }
            )

        max_hangout_km = max(15.0, spread_km * 1.45)
        for hub in CURATED_HANGOUT_HUBS:
            if haversine_km(mean_lat, mean_lng, float(hub["lat"]), float(hub["lng"])) <= max_hangout_km:
                raw_candidates.append(dict(hub))
    else:
        max_rally_km = max(25.0, spread_km * 1.5)
        for hub in CURATED_RALLY_HUBS:
            if haversine_km(mean_lat, mean_lng, float(hub["lat"]), float(hub["lng"])) <= max_rally_km:
                raw_candidates.append(dict(hub))

        live_rally = fetch_live_pois(mean_lat, mean_lng, kind="stops", radius_m=search_radius_m, limit=5)
        for idx, poi in enumerate(live_rally):
            p_name = str(poi.get("name") or "").strip()
            if not p_name:
                continue
            raw_candidates.append(
                {
                    "id": f"live-rally-{idx}",
                    "name": p_name,
                    "area": poi.get("locality") or centroid_label,
                    "mode": "rally",
                    "lat": round(float(poi["lat"]), 5),
                    "lng": round(float(poi["lng"]), 5),
                    "note": f"{poi.get('type', 'Landmark')} near group centroid ({poi.get('distance_km', 0)} km).",
                }
            )

    candidates = _dedup_meetup_candidates(raw_candidates)

    if len(candidates) < 2:
        fallback_name = f"Central {centroid_label} Meet-Up"
        if not any(c["name"].lower() == fallback_name.lower() for c in candidates):
            candidates.append(
                {
                    "id": "centroid-local-meetup",
                    "name": fallback_name,
                    "area": centroid_label,
                    "mode": clean_mode,
                    "lat": round(mean_lat, 5),
                    "lng": round(mean_lng, 5),
                    "note": f"Balanced local midpoint anchored near {centroid_label} for your crew.",
                }
            )

    candidates.sort(key=lambda c: haversine_km(mean_lat, mean_lng, float(c["lat"]), float(c["lng"])))
    candidates = candidates[:8]

    src_pts: List[Tuple[float, float]] = [(float(o["lat"]), float(o["lng"])) for o in resolved_origins]
    dst_pts: List[Tuple[float, float]] = [(float(c["lat"]), float(c["lng"])) for c in candidates]
    matrix_min = fetch_osrm_matrix(src_pts, dst_pts)

    ranked: List[Dict[str, Any]] = []
    for c_idx, cand in enumerate(candidates):
        per_friend: List[Dict[str, Any]] = []
        etas: List[float] = []
        for f_idx, friend in enumerate(resolved_origins):
            raw_min: Optional[float] = None
            if matrix_min and f_idx < len(matrix_min) and c_idx < len(matrix_min[f_idx]):
                raw_min = matrix_min[f_idx][c_idx]
            straight_km = haversine_km(src_pts[f_idx][0], src_pts[f_idx][1], dst_pts[c_idx][0], dst_pts[c_idx][1])
            if raw_min is not None and raw_min >= 0:
                eta_min = max(3, int(round(float(raw_min))))
                km = round(max(0.2, straight_km * 1.38), 1)
            else:
                km = round(max(0.2, straight_km * 1.42), 1)
                speed_kmh = 28.0 if max(src_pts[f_idx][0], dst_pts[c_idx][0]) > 26.82 else 38.0
                eta_min = max(5, int(round((km / speed_kmh) * 60.0)))
            etas.append(float(eta_min))
            per_friend.append(
                {
                    "name": friend["name"],
                    "location": friend["location"],
                    "eta_min": eta_min,
                    "approx_km": km,
                }
            )

        avg_eta = round(sum(etas) / len(etas), 1) if etas else 0.0
        min_eta = round(min(etas), 1) if etas else 0.0
        max_eta = round(max(etas), 1) if etas else 0.0
        eta_spread = round(max_eta - min_eta, 1)
        fairness_score = round((eta_spread * 0.65) + (avg_eta * 0.35), 2)

        ranked.append(
            {
                "id": cand["id"],
                "name": cand["name"],
                "area": cand["area"],
                "mode": cand["mode"],
                "lat": cand["lat"],
                "lng": cand["lng"],
                "note": cand["note"],
                "avg_eta_min": avg_eta,
                "min_eta_min": min_eta,
                "max_eta_min": max_eta,
                "eta_spread_min": eta_spread,
                "per_friend": per_friend,
                "_score": fairness_score,
            }
        )

    ranked.sort(key=lambda x: x["_score"])
    for item in ranked:
        item.pop("_score", None)

    return {
        "mode": clean_mode,
        "matrix_source": "osrm-matrix-live" if matrix_min else "regional-road-estimate",
        "data_quality": "live-matrix" if matrix_min else "estimated-matrix",
        "centroid": {
            "lat": round(mean_lat, 5),
            "lng": round(mean_lng, 5),
            "label": centroid_label,
        },
        "origins": resolved_origins,
        "recommended": ranked[0] if ranked else None,
        "candidates": ranked[:4],
        "per_friend": ranked[0]["per_friend"] if ranked else [],
    }


def ensure_crew_tables() -> None:
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        existing_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(trip_rooms)").fetchall()
        }
        if existing_cols and "destination" not in existing_cols:
            conn.execute("DROP TABLE trip_rooms")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS trip_rooms (
                room_code TEXT PRIMARY KEY,
                destination TEXT NOT NULL,
                origin TEXT NOT NULL DEFAULT 'Siliguri',
                days INTEGER NOT NULL DEFAULT 3,
                age_group TEXT NOT NULL DEFAULT 'Youth',
                season TEXT NOT NULL DEFAULT 'Winter / Cool',
                members_json TEXT NOT NULL,
                checklist_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def _make_room_code(destination: str) -> str:
    prefix_letters = "".join(ch for ch in (destination or "PTH").upper() if ch.isalpha())[:3]
    if len(prefix_letters) < 3:
        prefix_letters = (prefix_letters + "PTH")[:3]
    digits = "".join(random.choices(string.digits, k=4))
    return f"{prefix_letters}-{digits}"


def generate_smart_checklist(
    destination: str = "Darjeeling",
    days: int = 3,
    age_group: str = "Youth",
    season: str = "Winter / Cool",
) -> Dict[str, Any]:
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    dest_lower = clean_dest.lower()
    safe_days = max(1, int(days))
    age_lower = (age_group or "Youth").strip().lower()
    season_lower = (season or "Winter / Cool").strip().lower()

    needs_sikkim_permit = any(k in dest_lower for k in SIKKIM_PERMIT_KEYWORDS)
    is_high_altitude = any(k in dest_lower for k in HIGH_ALTITUDE_KEYWORDS)
    is_forest = any(k in dest_lower for k in DOOARS_FOREST_KEYWORDS)
    is_monsoon = "monsoon" in season_lower or "rain" in season_lower
    is_winter = "winter" in season_lower or "cold" in season_lower or "cool" in season_lower
    has_seniors = "senior" in age_lower or "family" in age_lower or "mixed" in age_lower

    items: List[Dict[str, Any]] = [
        {
            "id": "doc-govt-id",
            "category": "Permits & IDs",
            "label": "Original Government Photo ID + 2 photocopies per traveler",
            "priority": "Mandatory",
            "checked": False,
        },
        {
            "id": "doc-offline-map",
            "category": "Navigation & Power",
            "label": "Offline map download, Pothik brief, and 10,000mAh power bank",
            "priority": "Mandatory",
            "checked": False,
        },
        {
            "id": "cash-notes",
            "category": "Money & Local Transit",
            "label": "Small-denomination INR cash (ATMs are sparse on upper hill stretches)",
            "priority": "Mandatory",
            "checked": False,
        },
        {
            "id": "med-motion",
            "category": "Health & Safety",
            "label": "Motion sickness tablets, ORS sachets, and basic first-aid pouch",
            "priority": "Recommended",
            "checked": False,
        },
    ]

    permits: List[Dict[str, str]] = []

    if needs_sikkim_permit:
        permits.append({
            "title": "Sikkim Protected / Restricted Area Permit (PAP / RAP)",
            "requirement": "Carry Original Voter ID, Passport, or Driving License + 4 passport-size photos per person (verify latest checkpost rules; Aadhaar is typically not accepted for Nathula or North Sikkim permits).",
            "where": "Processed via registered Gangtok travel agency or tourism checkpost 1 day prior.",
        })
        items.append({
            "id": "doc-sikkim-photos",
            "category": "Permits & IDs",
            "label": "4 passport-size photographs + Voter ID / Passport for Sikkim permits",
            "priority": "Mandatory",
            "checked": False,
        })
    elif is_forest:
        permits.append({
            "title": "Dooars Forest Entry & Safari Slot Permit",
            "requirement": "Carry matching Government Photo ID used during WBFDC / forest counter booking.",
            "where": "Lataguri Nature Interpretation Centre or respective forest range gate before 6:00 AM / 2:30 PM shift.",
        })
        items.append({
            "id": "forest-repellent",
            "category": "Clothing & Gear",
            "label": "Earth-toned full-sleeve clothing, insect repellent, and binoculars",
            "priority": "Recommended",
            "checked": False,
        })
    else:
        permits.append({
            "title": "Standard Hill Checkpost & Hotel Verification",
            "requirement": "Original Photo ID for every adult traveler for homestay/hotel registration and local checkposts.",
            "where": "Presented at check-in and regional forest/viewpoint counters if applicable.",
        })

    if is_high_altitude or is_winter:
        items.extend([
            {
                "id": "gear-layers",
                "category": "Clothing & Gear",
                "label": f"Thermal base layer, fleece, windproof jacket, and woolen cap ({safe_days} days)",
                "priority": "Mandatory",
                "checked": False,
            },
            {
                "id": "gear-grip-shoes",
                "category": "Clothing & Gear",
                "label": "High-grip walking shoes for damp hill slopes and misty stone steps",
                "priority": "Mandatory",
                "checked": False,
            },
        ])

    if is_monsoon:
        items.extend([
            {
                "id": "rain-poncho",
                "category": "Weather Protection",
                "label": "Compact rain poncho, waterproof phone pouch, and dry bag for electronics",
                "priority": "Mandatory",
                "checked": False,
            },
            {
                "id": "rain-leech",
                "category": "Health & Safety",
                "label": "High socks and salt/repellent sachet for damp trail stretches",
                "priority": "Recommended",
                "checked": False,
            },
        ])
    else:
        items.append({
            "id": "weather-uv",
            "category": "Weather Protection",
            "label": "Sunglasses, lip balm, and SPF 30+ sunscreen for high-altitude UV glare",
            "priority": "Recommended",
            "checked": False,
        })

    if has_seniors:
        items.append({
            "id": "senior-kit",
            "category": "Health & Safety",
            "label": "Personal prescription meds (2 extra days buffer), warm flask, and knee support",
            "priority": "Mandatory",
            "checked": False,
        })

    return {
        "destination": clean_dest,
        "days": safe_days,
        "age_group": age_group,
        "season": season,
        "permits": permits,
        "items": items,
    }


def _row_to_room_dict(row: sqlite3.Row) -> Dict[str, Any]:
    members = json.loads(row["members_json"]) if row["members_json"] else []
    checklist = json.loads(row["checklist_json"]) if row["checklist_json"] else []
    generated = generate_smart_checklist(
        destination=row["destination"],
        days=int(row["days"]),
        age_group=row["age_group"],
        season=row["season"],
    )
    return {
        "room_code": row["room_code"],
        "destination": row["destination"],
        "origin": row["origin"],
        "days": int(row["days"]),
        "age_group": row["age_group"],
        "season": row["season"],
        "members": members,
        "checklist": checklist,
        "permits": generated["permits"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def create_trip_room(
    destination: str,
    origin: str = "Siliguri",
    days: int = 3,
    age_group: str = "Youth",
    season: str = "Winter / Cool",
    members: Optional[List[Dict[str, str]]] = None,
    custom_room_code: Optional[str] = None,
) -> Dict[str, Any]:
    ensure_crew_tables()
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    safe_days = max(1, int(days))
    safe_members = [
        {
            "name": (m.get("name") or "").strip() or f"Traveler {idx + 1}",
            "origin": (m.get("origin") or clean_origin).strip() or clean_origin,
        }
        for idx, m in enumerate(members or [])
        if (m.get("name") or "").strip()
    ]
    if not safe_members:
        safe_members = [{"name": "You", "origin": clean_origin}]

    generated = generate_smart_checklist(clean_dest, safe_days, age_group, season)
    now = datetime.now(timezone.utc).isoformat()

    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        code = (custom_room_code or "").strip().upper()
        if not code or code == "LOCAL-DRAFT":
            for _ in range(10):
                candidate = _make_room_code(clean_dest)
                exists = conn.execute(
                    "SELECT 1 FROM trip_rooms WHERE room_code = ?",
                    (candidate,),
                ).fetchone()
                if not exists:
                    code = candidate
                    break
            if not code:
                code = _make_room_code(clean_dest)

        conn.execute(
            """
            INSERT INTO trip_rooms (
                room_code, destination, origin, days, age_group, season,
                members_json, checklist_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(room_code) DO UPDATE SET
                destination = excluded.destination,
                origin = excluded.origin,
                days = excluded.days,
                age_group = excluded.age_group,
                season = excluded.season,
                members_json = excluded.members_json,
                checklist_json = excluded.checklist_json,
                updated_at = excluded.updated_at
            """,
            (
                code,
                clean_dest,
                clean_origin,
                safe_days,
                age_group,
                season,
                json.dumps(safe_members),
                json.dumps(generated["items"]),
                now,
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        return _row_to_room_dict(row)
    finally:
        conn.close()


def get_trip_room(room_code: str) -> Optional[Dict[str, Any]]:
    ensure_crew_tables()
    code = (room_code or "").strip().upper()
    if not code:
        return None
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        row = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        return _row_to_room_dict(row) if row else None
    finally:
        conn.close()


def join_trip_room(room_code: str, member_name: str, origin: str = "Siliguri") -> Optional[Dict[str, Any]]:
    ensure_crew_tables()
    code = (room_code or "").strip().upper()
    clean_name = (member_name or "").strip()
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    if not code or not clean_name:
        return None

    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        row = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        if not row:
            return None
        members = json.loads(row["members_json"]) if row["members_json"] else []
        if not any(str(m.get("name", "")).strip().lower() == clean_name.lower() for m in members):
            members.append({"name": clean_name, "origin": clean_origin})
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE trip_rooms SET members_json = ?, updated_at = ? WHERE room_code = ?",
            (json.dumps(members), now, code),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        return _row_to_room_dict(updated)
    finally:
        conn.close()


def update_room_checklist(room_code: str, checklist: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    ensure_crew_tables()
    code = (room_code or "").strip().upper()
    if not code:
        return None
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        row = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        if not row:
            return None
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE trip_rooms SET checklist_json = ?, updated_at = ? WHERE room_code = ?",
            (json.dumps(checklist), now, code),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        return _row_to_room_dict(updated)
    finally:
        conn.close()
