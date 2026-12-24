from __future__ import annotations

import json
import sqlite3
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from fastapi import WebSocket

from db import get_connection
from geo_live_engine import (
    fetch_live_pois,
    fetch_osrm_matrix,
    haversine_km,
    is_valid_coord,
    resolve_location,
)

REGIONAL_LOCATIONS: Dict[str, Tuple[float, float]] = {
    "siliguri": (26.7271, 88.3953),
    "bagdogra": (26.6812, 88.3286),
    "njp": (26.6860, 88.4426),
    "new jalpaiguri": (26.6860, 88.4426),
    "matigara": (26.7215, 88.3742),
    "shivmandir": (26.7097, 88.3532),
    "sevoke": (26.8842, 88.4728),
    "salugara": (26.7689, 88.4416),
    "sukna": (26.7918, 88.3627),
    "naxalbari": (26.6852, 88.1981),
    "darjeeling": (27.0410, 88.2663),
    "kurseong": (26.8821, 88.2789),
    "mirik": (26.8866, 88.1872),
    "kalimpong": (27.0594, 88.4695),
    "gangtok": (27.3314, 88.6138),
    "jalpaiguri": (26.5435, 88.7196),
    "lataguri": (26.7069, 88.7689),
    "malbazar": (26.8632, 88.7389),
    "pelling": (27.2986, 88.2400),
}

MEETUP_CANDIDATES: List[Dict[str, Any]] = [
    {
        "id": "city-centre-matigara",
        "name": "City Centre Mall & Cafe Plaza, Matigara",
        "mode": "hangout",
        "area": "Matigara / Siliguri West",
        "lat": 26.7226,
        "lng": 88.3845,
        "note": "Balanced hangout cafes, parking, and clean washrooms between Bagdogra and Siliguri.",
    },
    {
        "id": "vega-circle-sevoke",
        "name": "Vega Circle & Sevoke Road Cafes",
        "mode": "hangout",
        "area": "Sevoke Road / Salugara",
        "lat": 26.7524,
        "lng": 88.4368,
        "note": "Easy access for friends coming from NJP, Salugara, and Dooars/Kalimpong side.",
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
        "id": "darjeeling-more-rally",
        "name": "Darjeeling More (NH110 / NH27 Rally Hub)",
        "mode": "rally",
        "area": "Siliguri Gateway",
        "lat": 26.7277,
        "lng": 88.4112,
        "note": "Top hill-trip rally point for Rohini, Mirik, and Kurseong pickups.",
    },
    {
        "id": "siliguri-junction-rally",
        "name": "Siliguri Junction & Tenzing Norgay Stand",
        "mode": "rally",
        "area": "Siliguri Central",
        "lat": 26.7318,
        "lng": 88.4216,
        "note": "Direct shared Sumo counters for Darjeeling, Kalimpong, and Gangtok.",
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
        "id": "bagdogra-airport-rally",
        "name": "Bagdogra Airport / Bihar More Rally Point",
        "mode": "rally",
        "area": "Bagdogra",
        "lat": 26.6812,
        "lng": 88.3286,
        "note": "Ideal pickup hub when flyers and local Siliguri friends merge for a hill cab.",
    },
    {
        "id": "sevoke-more-rally",
        "name": "Sevoke More Transit Junction",
        "mode": "rally",
        "area": "Sevoke Road / Central Siliguri",
        "lat": 26.7312,
        "lng": 88.4310,
        "note": "Central city intersection linking Hill Cart Road, NJP, and NH10 toward Sikkim.",
    },
    {
        "id": "sukna-rally",
        "name": "Sukna Forest Gate Rally Point",
        "mode": "rally",
        "area": "Sukna Foothills",
        "lat": 26.7918,
        "lng": 88.3627,
        "note": "Clean foothill assembly gate before ascending Rohini or NH110.",
    },
]

EMERGENCY_DIRECTORY: List[Dict[str, str]] = [
    {"service": "National All-in-One Emergency", "number": "112", "region": "All India (WB & Sikkim)", "category": "General"},
    {"service": "Police Control Room", "number": "100", "region": "West Bengal & Sikkim", "category": "Police"},
    {"service": "Ambulance / Medical Emergency", "number": "102", "region": "West Bengal & Sikkim", "category": "Medical"},
    {"service": "Tourist Helpline (24x7)", "number": "1363", "region": "National / Regional", "category": "Tourism"},
    {"service": "Siliguri Police Commissionerate", "number": "0353-2662210", "region": "Siliguri / Bagdogra", "category": "Police"},
    {"service": "Darjeeling District Police Control", "number": "0354-2254422", "region": "Darjeeling / Kurseong", "category": "Police"},
    {"service": "Kalimpong Police Control Room", "number": "03552-255200", "region": "Kalimpong / NH10", "category": "Police"},
    {"service": "Sikkim Disaster & Emergency Desk", "number": "1070", "region": "Sikkim State Control", "category": "Disaster"},
]

CURATED_SAFETY_POIS: List[Dict[str, Any]] = [
    {"name": "North Bengal Medical College & Hospital", "category": "hospital", "lat": 26.6974, "lng": 88.3822, "note": "24x7 tertiary emergency care near Siliguri / Matigara."},
    {"name": "Siliguri District Hospital", "category": "hospital", "lat": 26.7164, "lng": 88.4316, "note": "Central Siliguri emergency and trauma desk."},
    {"name": "Darjeeling District Hospital (Eden)", "category": "hospital", "lat": 27.0445, "lng": 88.2636, "note": "Primary hill hospital near Darjeeling Mall."},
    {"name": "STNM Multi-Specialty Hospital, Sochakgang", "category": "hospital", "lat": 27.3248, "lng": 88.6105, "note": "Main state referral hospital in Gangtok."},
    {"name": "Siliguri Metropolitan Police Station", "category": "police", "lat": 26.7176, "lng": 88.4272, "note": "Central Siliguri police assistance."},
    {"name": "Bagdogra Police Station", "category": "police", "lat": 26.7019, "lng": 88.3180, "note": "Highway and airport corridor police post."},
    {"name": "Sadar Police Station, Darjeeling", "category": "police", "lat": 27.0398, "lng": 88.2631, "note": "Town center tourist and traffic assistance."},
    {"name": "Sadar Police Station, Gangtok", "category": "police", "lat": 27.3292, "lng": 88.6122, "note": "MG Marg area police control."},
    {"name": "City Centre Matigara Public Washrooms", "category": "toilets", "lat": 26.7226, "lng": 88.3845, "note": "Clean maintained mall washrooms along Bagdogra-Siliguri road."},
    {"name": "Rohini Toll Plaza Traveler Restroom", "category": "toilets", "lat": 26.8055, "lng": 88.3168, "note": "Hill ascent restroom stop along Rohini corridor."},
    {"name": "Kurseong Tourist Lodge Restroom", "category": "toilets", "lat": 26.8825, "lng": 88.2795, "note": "Mid-route washroom halt before Darjeeling climb."},
    {"name": "Rangpo Tourism Checkpost Facilities", "category": "toilets", "lat": 27.1756, "lng": 88.5318, "note": "Border checkpost rest area on NH10."},
]


def ensure_sos_table() -> None:
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sos_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                room_code TEXT NOT NULL,
                member_name TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                accuracy_m REAL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'ACTIVE',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def log_sos_event_on_conn(
    conn: sqlite3.Connection,
    room_code: str,
    member_name: str,
    lat: float,
    lng: float,
    accuracy_m: float = 0.0,
    created_at: Optional[str] = None,
) -> int:
    """Insert an ACTIVE SOS event using an open SQLite connection."""
    now = created_at or datetime.now(timezone.utc).isoformat()
    cur = conn.execute(
        "INSERT INTO sos_events (room_code, member_name, lat, lng, accuracy_m, status, created_at) "
        "VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?)",
        (room_code.upper(), member_name, float(lat), float(lng), float(accuracy_m or 0.0), now),
    )
    return int(cur.lastrowid)


def log_sos_event(room_code: str, member_name: str, lat: float, lng: float, accuracy_m: float = 0.0) -> int:
    ensure_sos_table()
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        event_id = log_sos_event_on_conn(
            conn,
            room_code=room_code,
            member_name=member_name,
            lat=lat,
            lng=lng,
            accuracy_m=accuracy_m,
        )
        conn.commit()
        return event_id
    finally:
        conn.close()


def resolve_sos_events(room_code: str) -> None:
    ensure_sos_table()
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        conn.execute("UPDATE sos_events SET status = 'RESOLVED' WHERE room_code = ? AND status = 'ACTIVE'", (room_code.upper(),))
        conn.commit()
    finally:
        conn.close()


def solve_fair_meetup(origins: List[Dict[str, Any]], mode: str = "hangout") -> Dict[str, Any]:
    clean_mode = "rally" if str(mode).strip().lower() == "rally" else "hangout"
    safe_origins = origins if origins else [
        {"name": "Friend 1", "location": "Siliguri"},
        {"name": "Friend 2", "location": "Bagdogra"},
    ]

    resolved_origins: List[Dict[str, Any]] = []
    for idx, item in enumerate(safe_origins):
        loc = str(item.get("location") or "Siliguri").strip() or "Siliguri"
        geo = resolve_location(loc, item.get("lat"), item.get("lng"))
        resolved_origins.append({
            "name": str(item.get("name") or f"Friend {idx + 1}").strip() or f"Friend {idx + 1}",
            "location": loc,
            "lat": round(float(geo["lat"]), 5),
            "lng": round(float(geo["lng"]), 5),
        })

    mean_lat = sum(o["lat"] for o in resolved_origins) / max(1, len(resolved_origins))
    mean_lng = sum(o["lng"] for o in resolved_origins) / max(1, len(resolved_origins))

    candidates: List[Dict[str, Any]] = []
    seen_names: set[str] = set()

    if clean_mode == "hangout":
        live_cafes = fetch_live_pois(mean_lat, mean_lng, kind="cafes", radius_m=5000, limit=8)
        for idx, cafe in enumerate(live_cafes):
            c_name = str(cafe.get("name") or "").strip()
            if not c_name or c_name.lower() in seen_names:
                continue
            seen_names.add(c_name.lower())
            cuisine_txt = f" ({cafe['cuisine']})" if cafe.get("cuisine") else ""
            area_txt = cafe.get("locality") or "Near Group Midpoint"
            candidates.append({
                "id": f"live-cafe-{idx}",
                "name": c_name,
                "area": area_txt,
                "mode": "hangout",
                "lat": round(float(cafe["lat"]), 5),
                "lng": round(float(cafe["lng"]), 5),
                "note": f"{cafe.get('type', 'Cafe')}{cuisine_txt}, {cafe.get('distance_km', 0)} km from group centroid.",
            })
        if not candidates:
            candidates = [dict(c) for c in MEETUP_CANDIDATES if c["mode"] == "hangout"]
    else:
        rally_hubs = [dict(c) for c in MEETUP_CANDIDATES if c["mode"] == "rally"]
        for hub in rally_hubs:
            seen_names.add(hub["name"].lower())
            candidates.append(hub)

        live_rally = fetch_live_pois(mean_lat, mean_lng, kind="stops", radius_m=6000, limit=4)
        if not live_rally:
            live_rally = fetch_live_pois(mean_lat, mean_lng, kind="cafes", radius_m=5000, limit=3)
        for idx, poi in enumerate(live_rally):
            p_name = str(poi.get("name") or "").strip()
            if not p_name or p_name.lower() in seen_names:
                continue
            seen_names.add(p_name.lower())
            candidates.append({
                "id": f"live-rally-{idx}",
                "name": p_name,
                "area": poi.get("locality") or "Midpoint Hub",
                "mode": "rally",
                "lat": round(float(poi["lat"]), 5),
                "lng": round(float(poi["lng"]), 5),
                "note": f"{poi.get('type', 'Landmark')} near group centroid ({poi.get('distance_km', 0)} km).",
            })
        candidates.sort(key=lambda c: haversine_km(mean_lat, mean_lng, float(c["lat"]), float(c["lng"])))
        candidates = candidates[:8]

    src_pts = [(float(o["lat"]), float(o["lng"])) for o in resolved_origins]
    dst_pts = [(float(c["lat"]), float(c["lng"])) for c in candidates]
    matrix_min = fetch_osrm_matrix(src_pts, dst_pts)
    source_tag = "osrm-matrix-live" if matrix_min else "regional-road-estimate"

    ranked: List[Dict[str, Any]] = []
    for c_idx, cand in enumerate(candidates):
        per_friend: List[Dict[str, Any]] = []
        etas: List[int] = []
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
            etas.append(eta_min)
            per_friend.append({
                "name": friend["name"],
                "location": friend["location"],
                "eta_min": eta_min,
                "approx_km": km,
            })

        avg_eta = round(sum(etas) / max(1, len(etas)), 1)
        max_eta = max(etas) if etas else 0
        min_eta = min(etas) if etas else 0
        spread = max_eta - min_eta
        fairness_score = round((spread * 1.2) + (avg_eta * 0.8) + (max_eta * 0.4), 2)

        ranked.append({
            "id": cand["id"],
            "name": cand["name"],
            "area": cand["area"],
            "mode": cand["mode"],
            "lat": cand["lat"],
            "lng": cand["lng"],
            "note": cand["note"],
            "avg_eta_min": avg_eta,
            "max_eta_min": max_eta,
            "eta_spread_min": spread,
            "per_friend": per_friend,
            "_score": fairness_score,
        })

    ranked.sort(key=lambda x: x["_score"])
    for item in ranked:
        item.pop("_score", None)

    return {
        "mode": clean_mode,
        "matrix_source": source_tag,
        "centroid": {"lat": round(mean_lat, 5), "lng": round(mean_lng, 5)},
        "origins": resolved_origins,
        "recommended": ranked[0] if ranked else None,
        "candidates": ranked[:4],
    }


def fetch_nearby_safety(lat: float = 26.7271, lng: float = 88.3953, radius_m: int = 6000) -> Dict[str, Any]:
    origin = (float(lat), float(lng))
    pois: List[Dict[str, Any]] = []
    source_tag = "curated-regional-fallback"

    overpass_query = (
        f"[out:json][timeout:4];"
        f"(node[\"amenity\"~\"hospital|police|toilets\"](around:{int(radius_m)},{origin[0]},{origin[1]});"
        f"way[\"amenity\"~\"hospital|police|toilets\"](around:{int(radius_m)},{origin[0]},{origin[1]}););"
        f"out center 18;"
    )
    req = urllib.request.Request(
        "https://overpass-api.de/api/interpreter",
        data=urllib.parse.urlencode({"data": overpass_query}).encode("utf-8"),
        headers={"User-Agent": "PothikTravelCompanion/1.0"},
    )
    try:
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        for el in data.get("elements", []):
            tags = el.get("tags", {})
            cat = str(tags.get("amenity") or "").lower()
            if cat not in ("hospital", "police", "toilets"):
                continue
            p_lat = el.get("lat") if el.get("lat") is not None else el.get("center", {}).get("lat")
            p_lng = el.get("lon") if el.get("lon") is not None else el.get("center", {}).get("lon")
            if not is_valid_coord(p_lat, p_lng):
                continue
            name = str(tags.get("name") or f"Public {cat.title()}").strip()
            dist_km = haversine_km(origin[0], origin[1], float(p_lat), float(p_lng))
            pois.append({
                "name": name,
                "category": cat,
                "lat": round(float(p_lat), 5),
                "lng": round(float(p_lng), 5),
                "distance_km": dist_km,
                "note": "Nearby verified map record.",
            })
        if pois:
            source_tag = "overpass-live"
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        pass

    if len(pois) < 3:
        for item in CURATED_SAFETY_POIS:
            dist_km = haversine_km(origin[0], origin[1], float(item["lat"]), float(item["lng"]))
            pois.append({**item, "distance_km": dist_km})

    pois.sort(key=lambda x: x["distance_km"])
    return {
        "lat": origin[0],
        "lng": origin[1],
        "source": source_tag,
        "hospitals": [p for p in pois if p["category"] == "hospital"][:4],
        "police": [p for p in pois if p["category"] == "police"][:4],
        "toilets": [p for p in pois if p["category"] == "toilets"][:4],
    }


class RoomSocketManager:
    def __init__(self) -> None:
        self._rooms: Dict[str, List[WebSocket]] = {}

    async def connect(self, room_code: str, websocket: WebSocket) -> int:
        code = (room_code or "LOCAL-DRAFT").strip().upper() or "LOCAL-DRAFT"
        await websocket.accept()
        self._rooms.setdefault(code, []).append(websocket)
        return len(self._rooms[code])

    def disconnect(self, room_code: str, websocket: WebSocket) -> int:
        code = (room_code or "LOCAL-DRAFT").strip().upper() or "LOCAL-DRAFT"
        conns = self._rooms.get(code, [])
        if websocket in conns:
            conns.remove(websocket)
        if not conns and code in self._rooms:
            del self._rooms[code]
        return len(conns)

    async def broadcast(self, room_code: str, message: Dict[str, Any], exclude: Optional[WebSocket] = None) -> None:
        code = (room_code or "LOCAL-DRAFT").strip().upper() or "LOCAL-DRAFT"
        stale: List[WebSocket] = []
        for ws in list(self._rooms.get(code, [])):
            if exclude is not None and ws is exclude:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(code, ws)


ws_manager = RoomSocketManager()
