from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from constraint_validator import summarize_constraint_badges, validate_trip_constraints
from geo_live_engine import (
    fetch_live_pois,
    fetch_osrm_routes,
    haversine_km,
    is_valid_coord,
    resolve_location,
)

BACKEND_DIR = Path(__file__).resolve().parent
SEED_PATH = BACKEND_DIR / "data" / "north_bengal_seed.json"

KNOWN_HUBS: Dict[str, Tuple[float, float]] = {
    "siliguri": (26.7271, 88.3953),
    "bagdogra": (26.6812, 88.3286),
    "njp": (26.6860, 88.4426),
    "darjeeling": (27.0410, 88.2663),
    "kurseong": (26.8821, 88.2789),
    "mirik": (26.8866, 88.1872),
    "kalimpong": (27.0594, 88.4695),
    "gangtok": (27.3314, 88.6138),
    "lataguri": (26.7069, 88.7689),
    "dooars": (26.7500, 88.8500),
    "pelling": (27.2986, 88.2400),
    "tsomgo": (27.3747, 88.7628),
    "lachung": (27.6891, 88.7430),
    "lachen": (27.7167, 88.5577),
    "zuluk": (27.2519, 88.8153),
}

CORRIDOR_PROFILES: Dict[str, List[Dict[str, Any]]] = {
    "darjeeling": [
        {
            "id": "rohini-corridor",
            "name": "Rohini Road via Kurseong",
            "via": [[26.7271, 88.3953], [26.8055, 88.3168], [26.8821, 88.2789], [26.9685, 88.2610], [27.0410, 88.2663]],
            "distance_km": 68,
            "duration_min": 165,
            "slope_grade": "Moderate-Steep",
            "landslide_risk": "Low",
            "vehicle_note": "Smooth tarmac; suitable for sedans, SUVs, and Tempo Travellers.",
            "highlights": ["Rohini Viewpoint", "Kurseong Tea Estates", "Ghum Monastery"],
        },
        {
            "id": "nh110-tindharia",
            "name": "NH110 Hill Cart Road via Tindharia",
            "via": [[26.7271, 88.3953], [26.7830, 88.3660], [26.8520, 88.3340], [26.8821, 88.2789], [27.0410, 88.2663]],
            "distance_km": 74,
            "duration_min": 190,
            "slope_grade": "Moderate",
            "landslide_risk": "Moderate",
            "vehicle_note": "Parallels the Darjeeling Himalayan Railway; expect toy-train crossings.",
            "highlights": ["Tindharia Loop", "Mahananda Foothills", "Sonada Market"],
        },
        {
            "id": "pankhabari-shortcut",
            "name": "Pankhabari Steep Hairpin Route",
            "via": [[26.7271, 88.3953], [26.7980, 88.2950], [26.8420, 88.2660], [26.8821, 88.2789], [27.0410, 88.2663]],
            "distance_km": 61,
            "duration_min": 160,
            "slope_grade": "Very Steep Hairpins",
            "landslide_risk": "Moderate",
            "vehicle_note": "Avoid for heavy Tempo Travellers or loaded low-clearance hatchbacks.",
            "highlights": ["Pankhabari Tea Garden", "Makaibari Ridge", "Dow Hill Forest"],
        },
    ],
    "kurseong": [
        {
            "id": "rohini-kurseong",
            "name": "Rohini Toll Road to Kurseong",
            "via": [[26.7271, 88.3953], [26.8055, 88.3168], [26.8821, 88.2789]],
            "distance_km": 41,
            "duration_min": 95,
            "slope_grade": "Moderate-Steep",
            "landslide_risk": "Low",
            "vehicle_note": "Wide smooth hill ascent; ideal for all hatchbacks, sedans, and SUVs.",
            "highlights": ["Rohini Viewpoint", "Ambootia Ridge", "Kurseong Bazaar"],
        },
        {
            "id": "nh110-tindharia-kurseong",
            "name": "NH110 Hill Cart Road via Tindharia",
            "via": [[26.7271, 88.3953], [26.7830, 88.3660], [26.8520, 88.3340], [26.8821, 88.2789]],
            "distance_km": 47,
            "duration_min": 115,
            "slope_grade": "Moderate",
            "landslide_risk": "Moderate",
            "vehicle_note": "Scenic railway-parallel climb past Sukna and Tindharia loops.",
            "highlights": ["Sukna Gate", "Tindharia Loop", "Giddapahar"],
        },
        {
            "id": "pankhabari-kurseong",
            "name": "Pankhabari Steep Hairpin Approach",
            "via": [[26.7271, 88.3953], [26.7980, 88.2950], [26.8420, 88.2660], [26.8821, 88.2789]],
            "distance_km": 35,
            "duration_min": 95,
            "slope_grade": "Very Steep Hairpins",
            "landslide_risk": "Moderate",
            "vehicle_note": "Direct hairpin shortcut; best for light SUVs and experienced hill drivers.",
            "highlights": ["Longview Tea Estate", "Makaibari", "Eagle's Crag"],
        },
    ],
    "kalimpong": [
        {
            "id": "nh10-teesta-kalimpong",
            "name": "NH10 Teesta Valley via Sevoke & Chitrey",
            "via": [[26.7271, 88.3953], [26.8842, 88.4728], [26.9850, 88.4310], [27.0594, 88.4695]],
            "distance_km": 66,
            "duration_min": 150,
            "slope_grade": "Gentle Valley + Final Climb",
            "landslide_risk": "High in Monsoon",
            "vehicle_note": "Fastest river-side approach; check Teesta river-level advisories during rain.",
            "highlights": ["Coronation Bridge", "Teesta Triveni", "Deolo Ridge"],
        },
        {
            "id": "peshok-tea-ridge",
            "name": "Peshok Tea Ridge via Lopchu & Teesta Bazaar",
            "via": [[26.7271, 88.3953], [26.8821, 88.2789], [27.0245, 88.3740], [27.0594, 88.4695]],
            "distance_km": 84,
            "duration_min": 205,
            "slope_grade": "Steep Ridge Descent",
            "landslide_risk": "Low",
            "vehicle_note": "Reliable landslide bypass when lower NH10 stretches face river erosion.",
            "highlights": ["Peshok Viewpoint", "Lovers Meet Triveni", "Takdah Orchids"],
        },
        {
            "id": "lava-gorubathan",
            "name": "Gorubathan-Lava Scenic Forest Bypass",
            "via": [[26.7271, 88.3953], [26.8680, 88.6980], [27.0860, 88.6620], [27.0594, 88.4695]],
            "distance_km": 112,
            "duration_min": 245,
            "slope_grade": "Rolling Forest + Hill Climb",
            "landslide_risk": "Low",
            "vehicle_note": "Ideal all-weather emergency detour bypassing Teesta gorge.",
            "highlights": ["Chel River", "Lava Monastery", "Algarah Pine Forest"],
        },
    ],
    "gangtok": [
        {
            "id": "nh10-rangpo-gangtok",
            "name": "NH10 Arterial Corridor via Sevoke & Rangpo",
            "via": [[26.7271, 88.3953], [26.8842, 88.4728], [27.1756, 88.5318], [27.2690, 88.5910], [27.3314, 88.6138]],
            "distance_km": 114,
            "duration_min": 255,
            "slope_grade": "Gradual River Ascent",
            "landslide_risk": "High in Monsoon",
            "vehicle_note": "Main Sikkim lifeline; keep 45 min buffer at Rangpo checkpost.",
            "highlights": ["Sevoke Coronation Bridge", "Rangpo Border Gate", "Singtam Valley"],
        },
        {
            "id": "kalimpong-pedong-reship",
            "name": "Kalimpong - Pedong - Reshi Alternate Corridor",
            "via": [[26.7271, 88.3953], [27.0594, 88.4695], [27.1520, 88.6120], [27.2450, 88.6340], [27.3314, 88.6138]],
            "distance_km": 134,
            "duration_min": 310,
            "slope_grade": "Moderate Hill Ridge",
            "landslide_risk": "Low",
            "vehicle_note": "Primary landslide bypass for Sikkim when NH10 near Melli/Likhubhir closes.",
            "highlights": ["Kalimpong Deolo", "Pedong Cross Hill", "Rhenock Bazaar"],
        },
        {
            "id": "monsong-rangpo-upper",
            "name": "Lava - Gorubathan - Reshi Upper Bypass",
            "via": [[26.7271, 88.3953], [26.8680, 88.6980], [27.0860, 88.6620], [27.1760, 88.6360], [27.3314, 88.6138]],
            "distance_km": 146,
            "duration_min": 335,
            "slope_grade": "Steady Winding Climb",
            "landslide_risk": "Low",
            "vehicle_note": "High-clearance SUV recommended for eastern forest and Algarah stretches.",
            "highlights": ["Gorubathan Tea Belt", "Lava Pines", "Pakyong Ridge"],
        },
    ],
}


SIKKIM_PLACE_TOKENS = (
    "sikkim",
    "gangtok",
    "pelling",
    "namchi",
    "lachung",
    "lachen",
    "tsomgo",
    "nathula",
    "zuluk",
    "ravangla",
    "yuksom",
    "singtam",
    "rangpo",
    "melli",
    "jorethang",
    "rumtek",
    "yumthang",
    "gurudongmar",
)

ENROUTE_PINS_BY_DEST: Dict[str, List[Dict[str, Any]]] = {
    "darjeeling": [
        {"name": "Rohini Sunset Viewpoint", "type": "Viewpoint", "lat": 26.8055, "lng": 88.3168, "note": "Clear valley overview along Rohini Road."},
        {"name": "Makaibari Tea Estate Stop", "type": "Tea Estate", "lat": 26.8685, "lng": 88.2735, "note": "First-flush tasting and clean restroom halt."},
        {"name": "Batasia Loop & Ghum Station", "type": "Heritage", "lat": 27.0185, "lng": 88.2484, "note": "Iconic mountain loop with Kanchenjunga backdrop."},
    ],
    "kalimpong": [
        {"name": "Coronation Bridge (Sevoke)", "type": "Landmark", "lat": 26.8842, "lng": 88.4728, "note": "Historic Teesta arch bridge before NH10 climb."},
        {"name": "Lovers Meet Triveni Viewpoint", "type": "Viewpoint", "lat": 27.0245, "lng": 88.3740, "note": "Confluence of Rangeet and Teesta rivers along Peshok ridge."},
        {"name": "Deolo Hill Park", "type": "Viewpoint", "lat": 27.0872, "lng": 88.5022, "note": "Highest ridge in Kalimpong with panoramic mountain line."},
    ],
    "gangtok": [
        {"name": "Sevoke Kali Mandir & Bridge", "type": "Landmark", "lat": 26.8842, "lng": 88.4728, "note": "Gateway to Teesta gorge; monitor monsoon alerts."},
        {"name": "Rangpo WB-SK Border Gate", "type": "Checkpost", "lat": 27.1756, "lng": 88.5318, "note": "State entry verification and taxi-union handoff hub."},
        {"name": "Tashi Viewpoint", "type": "Viewpoint", "lat": 27.3672, "lng": 88.6134, "note": "Prime early-morning Kanchenjunga viewing deck."},
    ],
}


def _load_seed_data() -> Dict[str, Any]:
    if not SEED_PATH.exists():
        return {}
    try:
        raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
        return raw if isinstance(raw, dict) else {}
    except Exception:
        return {}


def _match_seed_destination_ids(
    dest_name: str,
    dest_lat: float,
    dest_lng: float,
    raw: Dict[str, Any],
    dest_source: str = "",
) -> set[str]:
    """Match seed destination IDs only when both name/intent and <=12 km coordinates agree."""
    dest_lower = (dest_name or "").strip().lower()
    matched_ids: set[str] = set()
    for d in raw.get("destinations", []):
        if not isinstance(d, dict):
            continue
        d_id = str(d.get("id") or "").strip().lower()
        d_name = str(d.get("destination_name") or d.get("name") or "").strip().lower()
        if not d_id or not is_valid_coord(d.get("lat"), d.get("lng")):
            continue
        dist_km = haversine_km(float(dest_lat), float(dest_lng), float(d["lat"]), float(d["lng"]))
        if dist_km > 12.0:
            continue
        name_match = (
            (d_name and d_name == dest_lower)
            or (d_id and d_id == dest_lower)
            or (d_name and d_name in dest_lower)
            or (dest_lower and len(dest_lower) >= 4 and d_name and dest_lower in d_name)
            or (dest_lower in ("rishop", "rishyap") and "rishyap" in d_name)
            or (dest_lower in ("dooars", "gorumara") and "lataguri" in d_name)
        )
        if name_match or dest_source == "coords":
            matched_ids.add(d_id)
    return matched_ids


def _corridor_matches_destination(
    corridor: Dict[str, Any],
    dest_name: str,
    dest_lat: float,
    dest_lng: float,
) -> bool:
    c_dest = str(corridor.get("destination") or "").strip().lower()
    dest_lower = (dest_name or "").strip().lower()
    if not c_dest:
        return False
    name_ok = (c_dest in dest_lower) or (len(dest_lower) >= 4 and dest_lower in c_dest)
    if not name_ok:
        return False
    routes_list = corridor.get("routes") or []
    if routes_list and isinstance(routes_list[0], dict):
        wps = routes_list[0].get("waypoints") or []
        if wps and len(wps[-1]) >= 2 and is_valid_coord(wps[-1][0], wps[-1][1]):
            return haversine_km(dest_lat, dest_lng, float(wps[-1][0]), float(wps[-1][1])) <= 12.0
    return False


def _find_seed_corridor_templates(
    dest_name: str,
    dest_lat: float,
    dest_lng: float,
) -> Optional[List[Dict[str, Any]]]:
    raw = _load_seed_data()
    for corridor in raw.get("corridors", []):
        if not _corridor_matches_destination(corridor, dest_name, dest_lat, dest_lng):
            continue
        base_km = float(corridor.get("distance_km_approx") or 60.0)
        base_min = int(corridor.get("duration_min_approx") or 150)
        stops = [s.get("name") for s in corridor.get("en_route_stops", []) if s.get("name")]
        templates: List[Dict[str, Any]] = []
        for idx, rt in enumerate(corridor.get("routes", [])):
            extra = int(rt.get("extra_minutes_vs_primary") or 0)
            dur = max(25, base_min + extra)
            km = round(base_km * (1.0 + (extra / max(base_min, 60)) * 0.65), 1)
            templates.append({
                "id": f"{corridor.get('id', 'corridor')}-{rt.get('route_type', idx)}",
                "name": str(rt.get("label") or f"Route {idx + 1}"),
                "via": rt.get("waypoints") or [],
                "distance_km": km,
                "duration_min": dur,
                "slope_grade": "Moderate Hill Gradient" if rt.get("risk_level") != "High" else "Steep Hill Gradient",
                "landslide_risk": str(rt.get("risk_level") or "Moderate"),
                "vehicle_note": str(rt.get("vehicle_advice") or rt.get("road_notes") or "Hill-appropriate vehicle recommended."),
                "highlights": stops[:3] if stops else [str(rt.get("road_notes") or "Scenic regional stretch")[:48]],
            })
        if templates:
            return templates
    return None


def _seed_enroute_stops_for_dest(
    dest_name: str,
    dest_lat: float,
    dest_lng: float,
) -> List[Dict[str, Any]]:
    raw = _load_seed_data()
    out: List[Dict[str, Any]] = []
    for corridor in raw.get("corridors", []):
        if _corridor_matches_destination(corridor, dest_name, dest_lat, dest_lng):
            for st in corridor.get("en_route_stops", []) or []:
                if st.get("name") and is_valid_coord(st.get("lat"), st.get("lng")):
                    out.append({
                        "name": str(st["name"]),
                        "type": str(st.get("stop_type") or "Viewpoint"),
                        "lat": float(st["lat"]),
                        "lng": float(st["lng"]),
                        "note": str(st.get("note") or "Notable corridor stop."),
                    })
    return out


def _build_generic_corridors(
    origin_name: str,
    dest_name: str,
    p_start: Tuple[float, float],
    p_end: Tuple[float, float],
) -> List[Dict[str, Any]]:
    straight_km = max(1.5, haversine_km(p_start[0], p_start[1], p_end[0], p_end[1]))
    is_hill = max(p_start[0], p_end[0]) > 26.82
    road_km = round(straight_km * (1.42 if is_hill else 1.28), 1)
    speed_kmh = 28.0 if is_hill else 38.0
    base_min = max(12, int(round((road_km / speed_kmh) * 60)))
    mid_lat = (p_start[0] + p_end[0]) / 2.0
    mid_lng = (p_start[1] + p_end[1]) / 2.0
    offset = min(0.04, max(0.004, straight_km * 0.0008))

    return [
        {
            "id": "primary-highway",
            "name": f"{origin_name} to {dest_name} Direct Highway",
            "via": [[p_start[0], p_start[1]], [round(mid_lat, 4), round(mid_lng, 4)], [p_end[0], p_end[1]]],
            "distance_km": road_km,
            "duration_min": base_min,
            "slope_grade": "Moderate Hill Gradient" if is_hill else "Plains / Foothill Road",
            "landslide_risk": "Moderate" if is_hill else "Low",
            "vehicle_note": "Standard primary approach; start early for clear visibility.",
            "highlights": [f"{origin_name} Departure", "Mid-Corridor Halt", f"{dest_name} Arrival"],
        },
        {
            "id": "scenic-ridge-alt",
            "name": "Alternate Route 2 via Regional Road",
            "via": [
                [p_start[0], p_start[1]],
                [round(mid_lat + offset, 4), round(mid_lng - offset, 4)],
                [p_end[0], p_end[1]],
            ],
            "distance_km": round(road_km * 1.15, 1),
            "duration_min": max(15, int(round(base_min * 1.18))),
            "slope_grade": "Rolling Gradient" if is_hill else "Secondary Link",
            "landslide_risk": "Low",
            "vehicle_note": "Alternate link useful if the main highway faces traffic or maintenance.",
            "highlights": ["Scenic Detour", "Local Market Belt", f"{dest_name} Entry"],
        },
        {
            "id": "valley-bypass-alt",
            "name": "Alternate Route 3 via Regional Road",
            "via": [
                [p_start[0], p_start[1]],
                [round(mid_lat - offset, 4), round(mid_lng + offset, 4)],
                [p_end[0], p_end[1]],
            ],
            "distance_km": round(road_km * 1.24, 1),
            "duration_min": max(18, int(round(base_min * 1.26))),
            "slope_grade": "Gentle-Moderate",
            "landslide_risk": "Low",
            "vehicle_note": "Fallback bypass route when primary stretches experience delays.",
            "highlights": ["Outer Bypass", "River / Valley Edge", f"{dest_name} Approach"],
        },
    ]


def _perpendicular_offsets(p_start: Tuple[float, float], p_end: Tuple[float, float]) -> List[Tuple[float, float]]:
    mid_lat = (p_start[0] + p_end[0]) / 2.0
    mid_lng = (p_start[1] + p_end[1]) / 2.0
    dlat = p_end[0] - p_start[0]
    dlng = p_end[1] - p_start[1]
    norm = math.hypot(dlat, dlng)
    if norm < 1e-5:
        return []
    straight_km = haversine_km(p_start[0], p_start[1], p_end[0], p_end[1])
    mag = min(0.055, max(0.008, straight_km * 0.0011))
    ux, uy = -dlng / norm, dlat / norm
    return [
        (round(mid_lat + ux * mag, 5), round(mid_lng + uy * mag, 5)),
        (round(mid_lat - ux * mag, 5), round(mid_lng - uy * mag, 5)),
    ]


def _blend_enroute_stops(
    active_coords: List[List[float]],
    dest_name: str,
    dest_lat: float,
    dest_lng: float,
    is_foothill_origin: bool,
) -> List[Dict[str, Any]]:
    if not active_coords:
        return []
    mid_pt = active_coords[len(active_coords) // 2]
    live_stops = fetch_live_pois(float(mid_pt[0]), float(mid_pt[1]), kind="stops", radius_m=9000, limit=5)

    blended: List[Dict[str, Any]] = []
    seen: set[str] = set()

    if is_foothill_origin:
        for st in _seed_enroute_stops_for_dest(dest_name, dest_lat, dest_lng):
            key = st["name"].lower()
            if key not in seen:
                seen.add(key)
                blended.append(st)

    for st in live_stops:
        key = str(st.get("name") or "").strip().lower()
        if not key or key in seen:
            continue
        seen.add(key)
        loc_part = f" ({st['locality']})" if st.get("locality") else ""
        blended.append({
            "name": st["name"],
            "type": st.get("type") or "Viewpoint",
            "lat": st["lat"],
            "lng": st["lng"],
            "note": f"{st.get('type', 'Landmark')}{loc_part} near mid-route ({st.get('distance_km', 0)} km from corridor midpoint).",
        })

    return blended[:6]


def _build_constraint_report(
    origin: str,
    destination: str,
    days: int = 2,
    travelers: int = 2,
    age_group: Optional[str] = None,
    route_eta_mins: Optional[float] = None,
    departure_hour: Optional[float] = None,
    elevation_m: Optional[int] = None,
    origin_elevation_m: Optional[int] = None,
    corridor_id: Optional[str] = None,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    lead_time_hours: Optional[float] = None,
    include_return_transit: bool = False,
    excursions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    report = validate_trip_constraints(
        origin=origin,
        destination=destination,
        days=days,
        travelers=travelers,
        age_group=age_group or "Mixed",
        route_eta_mins=route_eta_mins,
        departure_hour=departure_hour,
        elevation_m=elevation_m,
        origin_elevation_m=origin_elevation_m,
        corridor_id=corridor_id,
        travel_month=travel_month,
        travel_weekday=travel_weekday,
        lead_time_hours=lead_time_hours,
        include_return_transit=include_return_transit,
        excursions=excursions,
    )
    report["badges"] = summarize_constraint_badges(report)
    return report


def _estimate_seed_corridor_eta_mins(
    origin: str,
    destination: str,
    dest_lat: Optional[float] = None,
    dest_lng: Optional[float] = None,
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    dest_elev: int = 1500,
) -> Optional[float]:
    dest_low = (destination or "").strip().lower()
    raw = _load_seed_data()
    for corridor in raw.get("corridors", []) or []:
        c_dest = str(corridor.get("destination") or "").strip().lower()
        if c_dest and (c_dest in dest_low or (len(dest_low) >= 4 and dest_low in c_dest)):
            if corridor.get("duration_min_approx") is not None:
                return float(corridor["duration_min_approx"])
    for key, profiles in CORRIDOR_PROFILES.items():
        if key in dest_low and profiles and profiles[0].get("duration_min") is not None:
            return float(profiles[0]["duration_min"])
    if (
        origin_lat is not None
        and origin_lng is not None
        and dest_lat is not None
        and dest_lng is not None
    ):
        straight_km = max(1.0, haversine_km(origin_lat, origin_lng, dest_lat, dest_lng))
        is_hill = dest_elev >= 500 or max(origin_lat, dest_lat) > 26.82
        road_km = straight_km * (1.42 if is_hill else 1.28)
        speed = 28.0 if is_hill else 40.0
        return float(max(20, int(round((road_km / speed) * 60))))
    o_pt = KNOWN_HUBS.get((origin or "").strip().lower())
    d_pt = KNOWN_HUBS.get(dest_low)
    if o_pt and d_pt:
        straight_km = max(1.0, haversine_km(o_pt[0], o_pt[1], d_pt[0], d_pt[1]))
        is_hill = dest_elev >= 500 or max(o_pt[0], d_pt[0]) > 26.82
        road_km = straight_km * (1.42 if is_hill else 1.28)
        speed = 28.0 if is_hill else 40.0
        return float(max(20, int(round((road_km / speed) * 60))))
    return None


def compute_corridor_routes(
    origin: str = "Siliguri",
    destination: str = "Darjeeling",
    blocked_corridor_id: Optional[str] = None,
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    dest_lat: Optional[float] = None,
    dest_lng: Optional[float] = None,
    age_group: Optional[str] = None,
    departure_hour: Optional[float] = None,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    lead_time_hours: Optional[float] = None,
    include_return_transit: Optional[bool] = None,
    excursions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"

    orig = resolve_location(clean_origin, origin_lat, origin_lng)
    dest = resolve_location(clean_dest, dest_lat, dest_lng)
    p_start = (float(orig["lat"]), float(orig["lng"]))
    p_end = (float(dest["lat"]), float(dest["lng"]))

    # Always attempt live OSRM road routing first for any two resolved points
    direct_osrm = fetch_osrm_routes(p_start[0], p_start[1], p_end[0], p_end[1])

    origin_lower = clean_origin.lower()
    dist_from_siliguri = haversine_km(p_start[0], p_start[1], 26.7271, 88.3953)
    is_foothill_origin = (
        any(
            k in origin_lower
            for k in (
                "siliguri",
                "bagdogra",
                "njp",
                "new jalpaiguri",
                "matigara",
                "sukna",
                "shivmandir",
                "shiv mandir",
                "salugara",
                "darjeeling more",
                "sevoke",
                "pradhan nagar",
            )
        )
        or dist_from_siliguri <= 35.0
    )

    dest_key = f"{clean_dest} {dest.get('name', '')}".lower()
    matched_profile = None
    if is_foothill_origin:
        for k, prof in CORRIDOR_PROFILES.items():
            hub_pt = KNOWN_HUBS.get(k)
            if k in dest_key and hub_pt and haversine_km(p_end[0], p_end[1], hub_pt[0], hub_pt[1]) <= 12.0:
                matched_profile = prof
                break
        if matched_profile is None:
            matched_profile = _find_seed_corridor_templates(dest["name"], p_end[0], p_end[1])
            if matched_profile is None and clean_dest.lower() != str(dest["name"]).lower():
                matched_profile = _find_seed_corridor_templates(clean_dest, p_end[0], p_end[1])

    routes: List[Dict[str, Any]] = []
    source_tag = "regional-hill-geometry"
    has_live_osrm = False

    if matched_profile:
        via_lists: List[List[Tuple[float, float]]] = []
        full_waypoints: List[List[Tuple[float, float]]] = []
        for tpl in matched_profile:
            raw_wps = [(float(pt[0]), float(pt[1])) for pt in tpl.get("via", []) if len(pt) >= 2]
            mid_via = raw_wps[1:-1] if len(raw_wps) > 2 else []
            via_lists.append(mid_via)
            full_wps = [p_start] + mid_via + [p_end]
            full_waypoints.append(full_wps)

        def _snap_tpl(mid_via: List[Tuple[float, float]]) -> Optional[Dict[str, Any]]:
            res = fetch_osrm_routes(p_start[0], p_start[1], p_end[0], p_end[1], via_points=mid_via or None)
            return res[0] if res else None

        with ThreadPoolExecutor(max_workers=min(3, max(1, len(via_lists)))) as pool:
            snapped_list = list(pool.map(_snap_tpl, via_lists))

        if any(item is not None for item in snapped_list) or direct_osrm:
            source_tag = "osrm-live+regional-profiles"
            has_live_osrm = True

        for idx, tpl in enumerate(matched_profile):
            snapped = snapped_list[idx]
            if not snapped and idx == 0 and direct_osrm:
                snapped = direct_osrm[0]

            if snapped:
                snapped_coords = snapped["coordinates"]
                dist_km = snapped["distance_km"]
                dur_min = snapped["duration_min"]
            else:
                snapped_coords = [[round(pt[0], 5), round(pt[1], 5)] for pt in full_waypoints[idx]]
                dist_km = tpl["distance_km"]
                dur_min = tpl["duration_min"]

            is_blocked = bool(blocked_corridor_id and tpl["id"] == blocked_corridor_id)
            routes.append({
                "id": tpl["id"],
                "name": tpl["name"],
                "is_primary": idx == 0,
                "is_recommended": False,
                "blocked": is_blocked,
                "block_reason": "Simulated landslide / roadblock active on this stretch." if is_blocked else "",
                "distance_km": dist_km,
                "duration_min": dur_min,
                "slope_grade": tpl["slope_grade"],
                "landslide_risk": tpl["landslide_risk"],
                "vehicle_note": tpl["vehicle_note"],
                "highlights": tpl["highlights"],
                "coordinates": snapped_coords,
            })
    elif direct_osrm:
        source_tag = "osrm-live"
        has_live_osrm = True
        is_hill = max(p_start[0], p_end[0]) > 26.82
        orig_label = orig["name"] if orig.get("source") != "fallback" else clean_origin
        dest_label = dest["name"] if dest.get("source") != "fallback" else clean_dest

        osrm_candidates: List[Dict[str, Any]] = list(direct_osrm)
        if len(osrm_candidates) < 3 and haversine_km(p_start[0], p_start[1], p_end[0], p_end[1]) >= 3.0:
            offsets = _perpendicular_offsets(p_start, p_end)

            def _snap_offset(pt: Tuple[float, float]) -> Optional[Dict[str, Any]]:
                res = fetch_osrm_routes(p_start[0], p_start[1], p_end[0], p_end[1], via_points=[pt])
                return res[0] if res else None

            if offsets:
                with ThreadPoolExecutor(max_workers=2) as pool:
                    alt_snaps = list(pool.map(_snap_offset, offsets))
                primary_km = osrm_candidates[0]["distance_km"]
                seen_km = {round(c["distance_km"], 1) for c in osrm_candidates}
                for alt in alt_snaps:
                    if not alt:
                        continue
                    alt_km = round(alt["distance_km"], 1)
                    if alt_km in seen_km:
                        continue
                    if alt_km <= primary_km * 2.1 + 6.0:
                        osrm_candidates.append(alt)
                        seen_km.add(alt_km)
                    if len(osrm_candidates) >= 3:
                        break

        route_ids = ["primary-live", "alternate-live-1", "alternate-live-2"]
        for idx, cand in enumerate(osrm_candidates[:3]):
            r_id = route_ids[idx] if idx < len(route_ids) else f"route-live-{idx}"
            is_blocked = bool(blocked_corridor_id and r_id == blocked_corridor_id)
            r_title = (
                f"{orig_label} to {dest_label} Direct Highway"
                if idx == 0
                else f"Alternate Route {idx + 1} via Regional Road"
            )
            routes.append({
                "id": r_id,
                "name": r_title,
                "is_primary": idx == 0,
                "is_recommended": False,
                "blocked": is_blocked,
                "block_reason": "Simulated landslide / roadblock active on this stretch." if is_blocked else "",
                "distance_km": cand["distance_km"],
                "duration_min": cand["duration_min"],
                "slope_grade": "Mountain Ascent" if is_hill else "Foothill / Regional Highway",
                "landslide_risk": "Moderate" if is_hill else "Low",
                "vehicle_note": (
                    "Hill-capable vehicle with good ground clearance recommended."
                    if is_hill
                    else "Standard hatchbacks, sedans, and SUVs operate smoothly."
                ),
                "highlights": [f"{orig_label} Start", "Road-Snapped Alignment", f"{dest_label} Arrival"],
                "coordinates": cand["coordinates"],
            })

        if len(routes) == 1:
            fallback_alts = _build_generic_corridors(orig_label, dest_label, p_start, p_end)
            alt_tpl = fallback_alts[1]
            is_blocked = bool(blocked_corridor_id and alt_tpl["id"] == blocked_corridor_id)
            routes.append({
                "id": alt_tpl["id"],
                "name": "Alternate Route 2 via Regional Road",
                "is_primary": False,
                "is_recommended": False,
                "blocked": is_blocked,
                "block_reason": "Simulated landslide / roadblock active on this stretch." if is_blocked else "",
                "distance_km": round(routes[0]["distance_km"] * 1.18, 1),
                "duration_min": int(round(routes[0]["duration_min"] * 1.22)),
                "slope_grade": alt_tpl["slope_grade"],
                "landslide_risk": alt_tpl["landslide_risk"],
                "vehicle_note": alt_tpl["vehicle_note"],
                "highlights": alt_tpl["highlights"],
                "coordinates": alt_tpl["via"],
            })
    else:
        orig_label = orig["name"] if orig.get("source") != "fallback" else clean_origin
        dest_label = dest["name"] if dest.get("source") != "fallback" else clean_dest
        templates = _build_generic_corridors(orig_label, dest_label, p_start, p_end)
        for idx, tpl in enumerate(templates):
            is_blocked = bool(blocked_corridor_id and tpl["id"] == blocked_corridor_id)
            routes.append({
                "id": tpl["id"],
                "name": tpl["name"],
                "is_primary": idx == 0,
                "is_recommended": False,
                "blocked": is_blocked,
                "block_reason": "Simulated landslide / roadblock active on this stretch." if is_blocked else "",
                "distance_km": tpl["distance_km"],
                "duration_min": tpl["duration_min"],
                "slope_grade": tpl["slope_grade"],
                "landslide_risk": tpl["landslide_risk"],
                "vehicle_note": tpl["vehicle_note"],
                "highlights": tpl["highlights"],
                "coordinates": tpl["via"],
            })

    open_routes = [r for r in routes if not r["blocked"]]
    if open_routes:
        open_routes[0]["is_recommended"] = True
    elif routes:
        routes[0]["is_recommended"] = True

    active_route = next((r for r in routes if r["is_recommended"]), routes[0])
    detour_notice = ""
    if blocked_corridor_id:
        detour_notice = (
            f"Detour active: rerouted onto {active_route['name']} "
            f"({active_route['distance_km']} km, ~{active_route['duration_min']} min)."
        )

    enroute_stops = _blend_enroute_stops(
        active_route.get("coordinates") or [],
        dest["name"],
        p_end[0],
        p_end[1],
        is_foothill_origin=is_foothill_origin,
    )

    constraint_report = _build_constraint_report(
        origin=orig["name"],
        destination=dest["name"],
        age_group=age_group,
        route_eta_mins=float(active_route["duration_min"]) if active_route.get("duration_min") is not None else None,
        departure_hour=departure_hour,
        elevation_m=int(dest["elevation_m"]) if dest.get("elevation_m") is not None else None,
        origin_elevation_m=int(orig["elevation_m"]) if orig.get("elevation_m") is not None else None,
        corridor_id=str(active_route.get("id") or "") or None,
        travel_month=travel_month,
        travel_weekday=travel_weekday,
        lead_time_hours=lead_time_hours,
        include_return_transit=bool(include_return_transit) if include_return_transit is not None else False,
        excursions=excursions,
    )

    return {
        "origin": clean_origin,
        "destination": clean_dest,
        "origin_resolved": {
            "name": orig["name"],
            "lat": orig["lat"],
            "lng": orig["lng"],
            "region": orig.get("region", ""),
            "elevation_m": orig.get("elevation_m"),
        },
        "destination_resolved": {
            "name": dest["name"],
            "lat": dest["lat"],
            "lng": dest["lng"],
            "region": dest.get("region", ""),
            "elevation_m": dest.get("elevation_m"),
        },
        "routing_source": source_tag,
        "data_quality": "live-osrm" if has_live_osrm else "estimated-road",
        "detour_notice": detour_notice,
        "active_route_id": active_route["id"],
        "routes": routes,
        "enroute_stops": enroute_stops,
        "constraint_report": constraint_report,
    }


plan_corridor_routes = compute_corridor_routes


def _tier_room_rate(destination_name: str) -> int:
    low = (destination_name or "").strip().lower()
    if any(k in low for k in ("gangtok", "darjeeling", "pelling", "lachung", "lachen")):
        return 2800
    if any(k in low for k in ("kalimpong", "kurseong", "mirik", "lava", "rishop", "rishyap", "zuluk", "pedong", "shillong")):
        return 2200
    return 1900


def _infer_state_code(place_name: str, region: str = "") -> str:
    combined = f"{place_name} {region}".lower()
    if any(tok in combined for tok in SIKKIM_PLACE_TOKENS):
        return "SK"
    if "meghalaya" in combined or "shillong" in combined:
        return "ML"
    if "assam" in combined or "guwahati" in combined:
        return "AS"
    return "WB"


def get_enroute_hub(
    destination: str = "Darjeeling",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> Dict[str, Any]:
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    raw = _load_seed_data()
    resolved = resolve_location(clean_dest, lat, lng)
    dest_name = str(resolved.get("name") or clean_dest)
    d_lat = round(float(resolved["lat"]), 6)
    d_lng = round(float(resolved["lng"]), 6)
    dest_lower = dest_name.lower()

    matched_ids = _match_seed_destination_ids(
        dest_name,
        d_lat,
        d_lng,
        raw,
        dest_source=str(resolved.get("source") or ""),
    )

    food_stops: List[Dict[str, Any]] = []
    stays: List[Dict[str, Any]] = []
    seen_food: set[str] = set()
    seen_stays: set[str] = set()

    with ThreadPoolExecutor(max_workers=2) as pool:
        cafes_fut = pool.submit(fetch_live_pois, d_lat, d_lng, "cafes", 5000, 4)
        stays_fut = pool.submit(fetch_live_pois, d_lat, d_lng, "stays", 6500, 6)
        live_cafes = cafes_fut.result()
        live_stays = stays_fut.result()

    for cafe in live_cafes:
        name = str(cafe.get("name") or "").strip()
        if not name or name.lower() in seen_food:
            continue
        seen_food.add(name.lower())
        cuisine_txt = f" | {cafe['cuisine']}" if cafe.get("cuisine") else ""
        loc_txt = f" in {cafe['locality']}" if cafe.get("locality") else ""
        tags = ["Veg", "Local"] if ("veg" in name.lower() and "non" not in name.lower()) else ["Veg", "Non-Veg", "Local"]
        food_stops.append({
            "name": name,
            "type": cafe.get("type") or "Cafe & Kitchen",
            "avg_cost_inr": 260 if "cafe" in str(cafe.get("type", "")).lower() else 280,
            "diet_tags": tags,
            "food_tags": list(tags),
            "note": f"{cafe.get('type', 'Eatery')}{loc_txt}{cuisine_txt} ({cafe.get('distance_km', 0)} km away).",
            "lat": cafe.get("lat"),
            "lng": cafe.get("lng"),
        })

    base_room_rate = _tier_room_rate(dest_name)
    for st in live_stays:
        name = str(st.get("name") or "").strip()
        if not name or name.lower() in seen_stays:
            continue
        seen_stays.add(name.lower())
        p_type = str(st.get("type") or "Hotel")
        p_low = p_type.lower()
        mult = 1.25 if "resort" in p_low else (0.8 if ("guest" in p_low or "hut" in p_low) else (0.55 if "hostel" in p_low else 1.0))
        tags = ["Veg", "Local"] if ("guest" in p_low or "homestay" in name.lower()) else ["Veg", "Non-Veg", "Local"]
        stays.append({
            "name": name,
            "tier": p_type,
            "per_night_inr": int(round(base_room_rate * mult)),
            "diet_tags": tags,
            "food_tags": list(tags),
            "note": f"{p_type} ({st.get('distance_km', 0)} km from center).",
            "lat": st.get("lat"),
            "lng": st.get("lng"),
        })

    for s in raw.get("stays_and_dining", []):
        s_ref = str(s.get("destination_id") or "").lower()
        if s_ref not in matched_ids:
            continue
        if is_valid_coord(s.get("lat"), s.get("lng")):
            if haversine_km(d_lat, d_lng, float(s["lat"]), float(s["lng"])) > 15.0:
                continue
        s_name = str(s.get("name") or f"{dest_name} Kitchen")
        tags = list(s.get("diet_tags") or ["Regional"])
        s_lat = float(s["lat"]) if is_valid_coord(s.get("lat"), s.get("lng")) else d_lat
        s_lng = float(s["lng"]) if is_valid_coord(s.get("lat"), s.get("lng")) else d_lng
        if (s.get("category") in ("restaurant", "both") or s.get("has_stay_and_dine")) and s_name.lower() not in seen_food:
            seen_food.add(s_name.lower())
            food_stops.append({
                "name": s_name,
                "type": "Local Dining" if s.get("category") == "restaurant" else "Stay + Dine Kitchen",
                "avg_cost_inr": int(s.get("avg_meal_inr") or 240),
                "diet_tags": tags,
                "food_tags": list(tags),
                "lat": s_lat,
                "lng": s_lng,
                "note": f"Tags: {', '.join(tags)}. Regional kitchen listing.",
            })
        if int(s.get("avg_stay_inr") or 0) > 0 and s_name.lower() not in seen_stays:
            seen_stays.add(s_name.lower())
            stays.append({
                "name": s_name,
                "tier": "Stay + Dine Combo" if s.get("has_stay_and_dine") else "Budget / Local",
                "per_night_inr": int(s.get("avg_stay_inr") or base_room_rate),
                "diet_tags": tags,
                "food_tags": list(tags),
                "lat": s_lat,
                "lng": s_lng,
                "note": f"Meals ~INR {int(s.get('avg_meal_inr') or 250)}; tags: {', '.join(tags)}.",
            })

    for c in raw.get("corridors", []):
        if _corridor_matches_destination(c, dest_name, d_lat, d_lng):
            for st in c.get("en_route_stops", []):
                st_name = str(st.get("name") or "Corridor Stop")
                if st_name.lower() not in seen_food and any(
                    tok in str(st.get("stop_type", "")).lower() for tok in ("cafe", "tea", "snack", "food", "picnic")
                ):
                    seen_food.add(st_name.lower())
                    food_stops.append({
                        "name": st_name,
                        "type": str(st.get("stop_type") or "En-Route Halt"),
                        "avg_cost_inr": 180,
                        "diet_tags": ["Veg", "Local"],
                        "food_tags": ["Veg", "Local"],
                        "lat": st.get("lat") if is_valid_coord(st.get("lat"), st.get("lng")) else d_lat,
                        "lng": st.get("lng") if is_valid_coord(st.get("lat"), st.get("lng")) else d_lng,
                        "note": str(st.get("note") or "Popular corridor food and tea halt."),
                    })

    if not food_stops:
        food_stops = [
            {
                "name": f"{dest_name} Central Tea & Momo Kitchen",
                "type": "Local Eatery",
                "avg_cost_inr": 180,
                "diet_tags": ["Veg", "Local"],
                "food_tags": ["Veg", "Local"],
                "lat": d_lat,
                "lng": d_lng,
                "note": f"Fresh steamed momos and regional tea halt in {dest_name}.",
            },
            {
                "name": f"{dest_name} Thukpa & Thali House",
                "type": "Hill Dining",
                "avg_cost_inr": 250,
                "diet_tags": ["Veg", "Non-Veg", "Local"],
                "food_tags": ["Veg", "Non-Veg", "Local"],
                "lat": d_lat,
                "lng": d_lng,
                "note": f"Hot thukpa, dal-bhat, and quick turnaround near {dest_name}.",
            },
        ]

    if not stays:
        stays = [
            {
                "name": f"{dest_name} Heritage Homestay",
                "tier": "Budget / Local",
                "per_night_inr": int(round(base_room_rate * 0.8)),
                "diet_tags": ["Veg", "Local"],
                "food_tags": ["Veg", "Local"],
                "lat": d_lat,
                "lng": d_lng,
                "note": f"Home-cooked dinner option and warm bedding in {dest_name}.",
            },
            {
                "name": f"{dest_name} Valley View Lodge",
                "tier": "Comfort",
                "per_night_inr": base_room_rate,
                "diet_tags": ["Veg", "Non-Veg", "Local"],
                "food_tags": ["Veg", "Non-Veg", "Local"],
                "lat": d_lat,
                "lng": d_lng,
                "note": f"Scenic mountain rooms and in-house kitchen in {dest_name}.",
            },
        ]

    cab_stands: List[Dict[str, Any]] = []
    dest_tokens = [tok for tok in dest_lower.replace("/", " ").replace("(", " ").replace(")", " ").split() if len(tok) >= 4]
    for t in raw.get("transport_options", []):
        hub_text = str(t.get("corridor_or_hub") or "").lower()
        if any(tok in hub_text for tok in dest_tokens):
            cab_stands.append({
                "stand": str(t.get("corridor_or_hub") or "Local Stand"),
                "mode": str(t.get("mode") or "Shared / Reserved Cab"),
                "approx_fare_inr": str(t.get("fare_range_inr") or "350"),
                "note": f"{t.get('contact_note', '')} {t.get('wb_sk_restriction_note', '')}".strip(),
            })
    if not cab_stands:
        cab_stands = [
            {"stand": "Siliguri Junction / NJP Shared Sumo Counter", "mode": "Shared Seat", "approx_fare_inr": "300 - 450", "note": "Departs every 30-45 mins from 6:30 AM to 3:30 PM."},
            {"stand": f"{dest_name} Reserved Cab / SUV Stand", "mode": "Reserved Hill SUV", "approx_fare_inr": "3200 - 4500", "note": "Full-day local sightseeing and point-to-point transfer."},
        ]

    return {
        "destination": clean_dest,
        "destination_resolved": {
            "name": dest_name,
            "lat": d_lat,
            "lng": d_lng,
            "region": resolved.get("region", ""),
        },
        "food_stops": food_stops[:4],
        "stays": stays[:4],
        "cab_stands": cab_stands[:4],
    }


def _load_matching_seed_stays_and_dining(
    dest_name: str,
    dest_lat: float,
    dest_lng: float,
    dest_source: str = "",
) -> List[Dict[str, Any]]:
    raw = _load_seed_data()
    if not raw:
        return []
    matched_ids = _match_seed_destination_ids(
        dest_name,
        dest_lat,
        dest_lng,
        raw,
        dest_source=dest_source,
    )
    if not matched_ids:
        return []

    found: List[Dict[str, Any]] = []
    for item in raw.get("stays_and_dining", []) or []:
        if not isinstance(item, dict):
            continue
        ref_id = str(item.get("destination_id") or "").strip().lower()
        if ref_id not in matched_ids:
            continue
        if is_valid_coord(item.get("lat"), item.get("lng")):
            if haversine_km(dest_lat, dest_lng, float(item["lat"]), float(item["lng"])) > 15.0:
                continue
            item_lat = round(float(item["lat"]), 6)
            item_lng = round(float(item["lng"]), 6)
            dist_km = haversine_km(dest_lat, dest_lng, item_lat, item_lng)
        else:
            item_lat = round(float(dest_lat), 6)
            item_lng = round(float(dest_lng), 6)
            dist_km = 0.3

        stay_price = int(item.get("avg_stay_inr") or 0)
        meal_price = int(item.get("avg_meal_inr") or 240)
        cat = str(item.get("category") or "both").lower()
        has_combo = bool(item.get("has_stay_and_dine"))
        tags = list(item.get("diet_tags") or ["Veg", "Non-Veg", "Local"])
        note = (
            "Combined stay and in-house dining option."
            if has_combo
            else ("Local specialty dining stop." if cat == "restaurant" else "Regional stay listing.")
        )
        found.append({
            "name": str(item.get("name") or f"{dest_name} Stay"),
            "stay_inr": stay_price,
            "meal_inr": meal_price,
            "diet_tags": tags,
            "food_tags": list(tags),
            "has_stay_and_dine": has_combo,
            "lat": item_lat,
            "lng": item_lng,
            "distance_km": dist_km,
            "note": note,
        })
    return found


def build_itinerary_details(
    origin: str = "Siliguri",
    destination: str = "Darjeeling",
    days: int = 3,
    budget_inr: int = 12000,
    food_pref: str = "All",
    stay_and_dine_only: bool = False,
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    dest_lat: Optional[float] = None,
    dest_lng: Optional[float] = None,
    travelers: int = 2,
    age_group: Optional[str] = None,
    departure_hour: Optional[float] = None,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    lead_time_hours: Optional[float] = None,
    include_return_transit: Optional[bool] = None,
    excursions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    safe_days = max(1, min(10, int(days)))
    safe_pax = max(1, int(travelers or 2))

    orig = resolve_location(clean_origin, origin_lat, origin_lng)
    dest = resolve_location(clean_dest, dest_lat, dest_lng)

    o_lat, o_lng = round(float(orig["lat"]), 6), round(float(orig["lng"]), 6)
    d_lat, d_lng = round(float(dest["lat"]), 6), round(float(dest["lng"]), 6)
    dest_label = str(dest.get("name") or clean_dest)
    orig_label = str(orig.get("name") or clean_origin)

    origin_state = _infer_state_code(orig_label, str(orig.get("region") or ""))
    dest_state = _infer_state_code(dest_label, str(dest.get("region") or ""))
    dest_elev = int(dest.get("elevation_m") or (1500 if d_lat > 26.86 else 140))

    mid_lat = round((o_lat + d_lat) / 2.0, 5)
    mid_lng = round((o_lng + d_lng) / 2.0, 5)

    with ThreadPoolExecutor(max_workers=3) as pool:
        stays_fut = pool.submit(fetch_live_pois, d_lat, d_lng, "stays", 6500, 6)
        cafes_fut = pool.submit(fetch_live_pois, d_lat, d_lng, "cafes", 5000, 4)
        stops_fut = pool.submit(fetch_live_pois, mid_lat, mid_lng, "stops", 9000, 5)
        live_stays = stays_fut.result()
        live_cafes = cafes_fut.result()
        live_stops = stops_fut.result()

    # WB / SK border taxi handoff detection
    crosses_wb_sk = (origin_state != dest_state) and ("SK" in (origin_state, dest_state))
    wb_sk_alert = {
        "active": crosses_wb_sk,
        "title": "State Taxi Union (WB / SK) Border Handoff Alert",
        "message": (
            f"Crossing between {origin_state} ({orig_label}) and {dest_state} ({dest_label}). "
            "West Bengal-registered cabs generally drop at Rangpo/Melli or require an SK-plated local vehicle for Sikkim sightseeing circuits."
        )
        if crosses_wb_sk
        else "Intra-state corridor: no interstate WB/SK taxi union switch required.",
    }

    origin_lower = clean_origin.lower()
    needs_return_buffer = (
        any(k in origin_lower for k in ("siliguri", "bagdogra", "njp", "new jalpaiguri"))
        and dest_elev >= 600
    )
    buffer_mins = 90 if dest_elev >= 1600 else 60
    return_buffer_alert = {
        "active": needs_return_buffer,
        "recommended_buffer_min": buffer_mins if needs_return_buffer else 30,
        "title": "NJP / Bagdogra Return Buffer Advisory",
        "message": (
            f"Add a {buffer_mins}-minute hill-descent buffer when returning from {dest_label} to {orig_label} "
            "to absorb railway crossings, hill congestion, and afternoon mist."
        )
        if needs_return_buffer
        else f"Standard 30-minute departure margin is sufficient for {dest_label} to {orig_label}.",
    }

    cafe_name = live_cafes[0]["name"] if live_cafes else f"{dest_label} local kitchen"
    mid_stop_name = live_stops[0]["name"] if live_stops else "scenic en-route viewpoint & tea break"

    day_plans: List[Dict[str, Any]] = []
    if safe_days == 1:
        day_plans.append({
            "day": 1,
            "title": f"Same-Day Express Loop: {orig_label} to {dest_label}",
            "best_hours": "6:00 AM - 5:30 PM",
            "rush_level": "Moderate",
            "stops": [
                f"Depart {orig_label} by 6:00 AM for clear corridor transit ({safe_pax} pax)",
                f"En-route pause near {mid_stop_name}",
                f"Explore {dest_label} center, stop at {cafe_name}, and begin return before 4:30 PM",
            ],
        })
    else:
        for d_idx in range(1, safe_days + 1):
            if d_idx == 1:
                day_plans.append({
                    "day": d_idx,
                    "title": f"Transit & Arrival ({orig_label} -> {dest_label})",
                    "best_hours": "6:30 AM - 4:30 PM",
                    "rush_level": "Moderate",
                    "stops": [
                        f"Early pickup from {orig_label} before peak corridor traffic",
                        f"Mid-corridor break at {mid_stop_name}",
                        f"Check-in at {dest_label} and relaxed evening stroll near {cafe_name}",
                    ],
                })
            elif d_idx == safe_days:
                day_plans.append({
                    "day": d_idx,
                    "title": f"Morning Views & Buffer-Protected Return to {orig_label}",
                    "best_hours": "5:30 AM - 3:30 PM",
                    "rush_level": "Low",
                    "stops": [
                        f"Early morning walk and local market stop in {dest_label}",
                        f"Checkout by 10:30 AM with +{buffer_mins} min descent margin",
                        f"Safe arrival back at {orig_label} hub",
                    ],
                })
            else:
                alt_stop = live_stops[min(d_idx - 1, len(live_stops) - 1)]["name"] if live_stops else f"{dest_label} main ridge viewpoint"
                alt_cafe = live_cafes[min(d_idx - 1, len(live_cafes) - 1)]["name"] if live_cafes else f"{dest_label} neighborhood eatery"
                day_plans.append({
                    "day": d_idx,
                    "title": f"Local Exploration & Cultural Circuit (Day {d_idx})",
                    "best_hours": "7:00 AM - 4:00 PM",
                    "rush_level": "Peak" if d_idx == 2 else "Low",
                    "stops": [
                        f"Morning golden-window visit around {alt_stop}",
                        "Explore local heritage trails and artisan stops before midday peak",
                        f"Afternoon meal and walk near {alt_cafe}",
                    ],
                })

    tier_rate = _tier_room_rate(dest_label)
    raw_places: List[Dict[str, Any]] = []
    seen_places: set[str] = set()

    for idx, st in enumerate(live_stays):
        name = str(st.get("name") or "").strip()
        if not name or name.lower() in seen_places:
            continue
        seen_places.add(name.lower())
        p_type = str(st.get("type") or "Hotel")
        p_low = p_type.lower()
        if "resort" in p_low:
            rate = int(round(tier_rate * 1.25))
            has_dine = True
        elif "guest" in p_low or "hut" in p_low or "homestay" in name.lower():
            rate = int(round(tier_rate * 0.8))
            has_dine = True
        elif "hostel" in p_low:
            rate = int(round(tier_rate * 0.55))
            has_dine = False
        else:
            rate = tier_rate
            has_dine = (idx % 2 == 0)

        loc_part = f" in {st['locality']}" if st.get("locality") else ""
        diet_tags = ["Veg", "Local"] if ("guest" in p_low or idx % 3 == 1) else ["Veg", "Non-Veg", "Local"]
        raw_places.append({
            "name": name,
            "stay_inr": rate,
            "meal_inr": 260 if rate <= 2200 else 340,
            "diet_tags": diet_tags,
            "food_tags": list(diet_tags),
            "has_stay_and_dine": has_dine,
            "lat": st.get("lat"),
            "lng": st.get("lng"),
            "distance_km": st.get("distance_km"),
            "note": f"{p_type}{loc_part}, {st.get('distance_km', 0)} km from {dest_label} center.",
        })

    for cafe in live_cafes:
        name = str(cafe.get("name") or "").strip()
        if not name or name.lower() in seen_places:
            continue
        seen_places.add(name.lower())
        c_type = str(cafe.get("type") or "Cafe")
        cuisine = str(cafe.get("cuisine") or "").strip()
        loc_part = f" in {cafe['locality']}" if cafe.get("locality") else ""
        c_lower = f"{name} {cuisine}".lower()
        diet_tags = ["Veg", "Local"] if ("veg" in c_lower and "non" not in c_lower) else ["Veg", "Non-Veg", "Local"]
        raw_places.append({
            "name": name,
            "stay_inr": 0,
            "meal_inr": 220 if "cafe" in c_type.lower() or "fast" in c_type.lower() else 290,
            "diet_tags": diet_tags,
            "food_tags": list(diet_tags),
            "has_stay_and_dine": False,
            "lat": cafe.get("lat"),
            "lng": cafe.get("lng"),
            "distance_km": cafe.get("distance_km"),
            "note": (
                f"{c_type}{loc_part}"
                + (f" serving {cuisine}" if cuisine else "")
                + f" ({cafe.get('distance_km', 0)} km from center)."
            ),
        })

    # Merge seed stays ONLY when destination matches by name AND <= 12 km coordinates
    if not any(int(p.get("stay_inr") or 0) > 0 for p in raw_places) or len(raw_places) < 2:
        for seed_item in _load_matching_seed_stays_and_dining(
            dest_label,
            d_lat,
            d_lng,
            dest_source=str(dest.get("source") or ""),
        ):
            s_name = str(seed_item.get("name") or "").strip()
            if s_name and s_name.lower() not in seen_places:
                seen_places.add(s_name.lower())
                raw_places.append(seed_item)

    # Guarantee 2-3 destination-anchored stays when both live POIs and matching seed stays have no rooms
    if not any(int(p.get("stay_inr") or 0) > 0 for p in raw_places):
        anchored_stays = [
            {
                "name": f"{dest_label} Heritage Homestay",
                "stay_inr": int(round(tier_rate * 0.78)),
                "meal_inr": 230,
                "diet_tags": ["Veg", "Local"],
                "food_tags": ["Veg", "Local"],
                "has_stay_and_dine": True,
                "lat": d_lat,
                "lng": d_lng,
                "distance_km": 0.3,
                "note": f"Home-cooked regional veg meals and warm bedding near {dest_label} center.",
            },
            {
                "name": f"{dest_label} Valley View Lodge",
                "stay_inr": tier_rate,
                "meal_inr": 320,
                "diet_tags": ["Veg", "Non-Veg", "Local"],
                "food_tags": ["Veg", "Non-Veg", "Local"],
                "has_stay_and_dine": True,
                "lat": d_lat,
                "lng": d_lng,
                "distance_km": 0.5,
                "note": f"In-house kitchen serving hot thukpa, local mains, and early breakfast in {dest_label}.",
            },
            {
                "name": f"{dest_label} Central Hill Inn",
                "stay_inr": int(round(tier_rate * 0.65)),
                "meal_inr": 190,
                "diet_tags": ["Veg", "Non-Veg"],
                "food_tags": ["Veg", "Non-Veg"],
                "has_stay_and_dine": False,
                "lat": d_lat,
                "lng": d_lng,
                "distance_km": 0.4,
                "note": f"Clean private rooms close to local eateries in {dest_label}.",
            },
        ]
        for st_item in anchored_stays:
            if st_item["name"].lower() not in seen_places:
                seen_places.add(st_item["name"].lower())
                raw_places.append(st_item)

    pref_clean = (food_pref or "All").strip().lower()
    rooms = max(1, (safe_pax + 1) // 2)
    nights = max(1, safe_days - 1)
    max_nightly = max(1800, int(round((budget_inr / (rooms * nights)) * 0.55)))

    matched_places: List[Dict[str, Any]] = []
    for p in raw_places:
        tags_lower = [str(t).lower() for t in p.get("diet_tags", [])]
        diet_ok = pref_clean in ("all", "") or any(pref_clean in t for t in tags_lower)
        combo_ok = (not stay_and_dine_only) or bool(p.get("has_stay_and_dine"))
        if diet_ok and combo_ok:
            matched_places.append({
                **p,
                "within_budget": int(p.get("stay_inr") or 0) <= max_nightly,
            })
    if not matched_places:
        combo_fallback = [p for p in raw_places if (not stay_and_dine_only) or bool(p.get("has_stay_and_dine"))]
        base_fallback = combo_fallback if combo_fallback else raw_places
        matched_places = [{**p, "within_budget": int(p.get("stay_inr") or 0) <= max_nightly} for p in base_fallback]

    dist_from_siliguri = haversine_km(o_lat, o_lng, 26.7271, 88.3953)
    is_foothill_origin = (
        any(k in origin_lower for k in ("siliguri", "bagdogra", "njp", "new jalpaiguri", "matigara", "sukna", "darjeeling more"))
        or dist_from_siliguri <= 35.0
    )

    enroute_pins: List[Dict[str, Any]] = []
    seen_pins: set[str] = set()

    if is_foothill_origin:
        seed_pins = _seed_enroute_stops_for_dest(dest_label, d_lat, d_lng)
        if not seed_pins:
            dest_key = dest_label.lower()
            for k, pins in ENROUTE_PINS_BY_DEST.items():
                hub_pt = KNOWN_HUBS.get(k)
                if k in dest_key and hub_pt and haversine_km(d_lat, d_lng, hub_pt[0], hub_pt[1]) <= 12.0:
                    seed_pins = pins
                    break
        for sp in (seed_pins or []):
            key = sp["name"].lower()
            if key not in seen_pins:
                seen_pins.add(key)
                enroute_pins.append(sp)

    for ls in live_stops:
        key = str(ls.get("name") or "").strip().lower()
        if not key or key in seen_pins:
            continue
        seen_pins.add(key)
        enroute_pins.append({
            "name": ls["name"],
            "type": ls.get("type") or "Viewpoint",
            "lat": ls["lat"],
            "lng": ls["lng"],
            "note": f"{ls.get('type', 'Landmark')} ({ls.get('distance_km', 0)} km from corridor midpoint).",
        })

    if not enroute_pins:
        enroute_pins = [
            {"name": f"{orig_label} Departure Gateway", "type": "Transit Hub", "lat": o_lat, "lng": o_lng, "note": "Fuel & cash checkpoint before departure."},
            {"name": "Mid-Corridor Tea & View Halt", "type": "Viewpoint", "lat": mid_lat, "lng": mid_lng, "note": "Recommended 20-minute stretch and tea break."},
            {"name": f"{dest_label} Central Hub", "type": "Destination", "lat": d_lat, "lng": d_lng, "note": "Main local hub and stay cluster."},
        ]

    eff_return_transit = (
        bool(include_return_transit)
        if include_return_transit is not None
        else needs_return_buffer
    )
    est_eta_mins = _estimate_seed_corridor_eta_mins(
        origin=orig_label,
        destination=dest_label,
        origin_lat=o_lat,
        origin_lng=o_lng,
        dest_lat=d_lat,
        dest_lng=d_lng,
        dest_elev=dest_elev,
    )
    constraint_report = _build_constraint_report(
        origin=orig_label,
        destination=dest_label,
        days=safe_days,
        travelers=safe_pax,
        age_group=age_group,
        route_eta_mins=est_eta_mins,
        departure_hour=departure_hour,
        elevation_m=dest_elev,
        origin_elevation_m=int(orig["elevation_m"]) if orig.get("elevation_m") is not None else None,
        travel_month=travel_month,
        travel_weekday=travel_weekday,
        lead_time_hours=lead_time_hours,
        include_return_transit=eff_return_transit,
        excursions=excursions,
    )

    return {
        "origin": clean_origin,
        "destination": clean_dest,
        "days": safe_days,
        "origin_resolved": {
            "name": orig_label,
            "lat": o_lat,
            "lng": o_lng,
            "state": origin_state,
            "elevation_m": orig.get("elevation_m"),
        },
        "destination_resolved": {
            "name": dest_label,
            "lat": d_lat,
            "lng": d_lng,
            "state": dest_state,
            "elevation_m": dest_elev,
        },
        "data_quality": "live-poi" if (live_stays or live_cafes) else "regional-anchored",
        "wb_sk_alert": wb_sk_alert,
        "return_buffer_alert": return_buffer_alert,
        "day_plans": day_plans,
        "stays_and_dining": matched_places[:6],
        "enroute_pins": enroute_pins[:6],
        "constraint_report": constraint_report,
    }


get_itinerary_logistics = build_itinerary_details


_REPLAN_PROFILES: Dict[str, Dict[str, Any]] = {
    "darjeeling": {
        "indoor_spots": [
            "Glenary's Bakery & Heritage Tea Lounge",
            "Himalayan Mountaineering Institute Indoor Galleries",
            "Ghoom Monastery (Yiga Choeling) Prayer Hall",
            "Happy Valley Tea Factory Tasting Room",
            "Keventer's Covered Terrace & Chowrasta Bookshop",
        ],
        "highlights": [
            "Batasia Loop & War Memorial (07:30 AM - 09:30 AM)",
            "Himalayan Mountaineering Institute & Tea Tasting",
            "Chowrasta Heritage Promenade & Glenary's",
            "Ghoom Monastery & Toy Train Station Halt",
        ],
        "corridor_note": "Prefer Rohini Road via Kurseong over steep Pankhabari bends during fog or slides.",
    },
    "gangtok": {
        "indoor_spots": [
            "Enchey Monastery Covered Prayer Hall",
            "Namgyal Institute of Tibetology Museum",
            "MG Marg Covered Cafes & Bakeries",
            "Directorate of Handicrafts & Handloom Centre",
            "Do Drul Chorten Stupa Cloister",
        ],
        "highlights": [
            "Tashi Viewpoint Early Window (06:30 AM - 08:30 AM)",
            "Enchey Monastery & Namgyal Tibetology Circuit",
            "MG Marg Promenade & Local Sikkimese Kitchens",
            "Do Drul Chorten & Handicrafts Centre",
        ],
        "corridor_note": "Use Kalimpong - Pedong - Reshi alternate if NH10 near Melli/Likhubhir slows; keep Rangpo border buffer.",
    },
    "kalimpong": {
        "indoor_spots": [
            "Zang Dhok Palri Phodang Monastery",
            "Pine View Nursery Covered Glasshouses",
            "Kalimpong Art & Heritage Tea Cafe",
            "Tharpa Choling Monastery Courtyard",
        ],
        "highlights": [
            "Deolo Hill Ridge Morning View (07:00 AM - 09:30 AM)",
            "Zang Dhok Palri Monastery & Durpin Dara",
            "Pine View Nursery & Local Bazaar Walk",
        ],
        "corridor_note": "Switch to Peshok Tea Ridge or Gorubathan-Lava forest bypass if lower NH10 Teesta gorge closes.",
    },
    "kurseong": {
        "indoor_spots": [
            "Makaibari Tea Factory Guided Tasting",
            "Castleton Heritage Tea Lounge",
            "Netaji Subhas Chandra Bose Museum (Giddapahar)",
            "Eagle's Crag Covered Gazebo & Market Cafes",
        ],
        "highlights": [
            "Makaibari Tea Estate & Factory Tasting",
            "Eagle's Crag Ridge Early Window",
            "Giddapahar Heritage Museum & Toy Train Halt",
        ],
        "corridor_note": "Rohini Toll Road provides steady tarmac and gentler hairpins than Pankhabari.",
    },
    "mirik": {
        "indoor_spots": [
            "Thurbo Tea Estate Tasting Lounge",
            "Bokar Ngedon Chokhor Ling Monastery",
            "Sumendu Lake Covered Lakeside Cafes",
            "Tingling Tea Pavilion",
        ],
        "highlights": [
            "Sumendu Lake Morning Promenade",
            "Bokar Monastery & Pine Ridge",
            "Thurbo & Gopaldhara Tea Estates",
        ],
        "corridor_note": "Verify Dudhia vs Pashupati ridge visibility before 07:30 AM.",
    },
    "pelling": {
        "indoor_spots": [
            "Pemayangtse Monastery Main Sanctuary",
            "Rabdentse Interpretation Hall & Tea House",
            "Sanga Choeling Covered Shrine",
        ],
        "highlights": [
            "Pemayangtse Monastery Early Visit",
            "Rabdentse Ruins & Kanchenjunga Ridge",
            "Khecheopalri Sacred Lake Boardwalk",
        ],
        "corridor_note": "Use Jorethang - Legship paved corridor before 07:30 AM and confirm Melli cab handoff.",
    },
    "dooars": {
        "indoor_spots": [
            "Lataguri Nature Interpretation Centre",
            "Covered Forest Resort Verandah & Craft Haat",
            "Dooars Heritage Tea Bungalow Lounge",
        ],
        "highlights": [
            "Lataguri / Gorumara Morning Safari Gate",
            "Murti Riverbank Calm Walk",
            "Nature Interpretation Centre & Tea Garden Halt",
        ],
        "corridor_note": "Stick to paved NH17 / Gajoldoba road during heavy forest showers.",
    },
}


def _match_replan_profile(destination: str) -> Dict[str, Any]:
    dest_lower = (destination or "Darjeeling").strip().lower()
    for key, profile in _REPLAN_PROFILES.items():
        if key in dest_lower:
            return profile
    if any(tok in dest_lower for tok in ("lataguri", "gorumara", "jaldapara", "buxa", "murti")):
        return _REPLAN_PROFILES["dooars"]
    clean = (destination or "Hill Town").strip() or "Hill Town"
    return {
        "indoor_spots": [
            f"{clean} Heritage Tea House",
            f"{clean} Covered Market & Craft Walk",
            f"{clean} Monastery / Cultural Centre",
            f"{clean} Warm Local Bakery & Cafe",
        ],
        "highlights": [
            f"{clean} Signature Morning Viewpoint (07:30 AM - 10:00 AM)",
            f"{clean} Heritage & Local Bazaar Walk",
            f"{clean} Tea Estate / Cultural Stop",
        ],
        "corridor_note": f"Follow the lowest-risk open corridor toward {clean} and start before 07:30 AM.",
    }


def _build_default_replan_days(origin: str, destination: str, days_count: int) -> List[Dict[str, Any]]:
    profile = _match_replan_profile(destination)
    highlights = profile["highlights"]
    out: List[Dict[str, Any]] = []
    for idx in range(days_count):
        day_num = idx + 1
        if days_count == 1:
            out.append({
                "day": 1,
                "title": f"Focused Day Circuit in {destination}",
                "best_hours": "6:30 AM - 4:30 PM",
                "rush_level": "Moderate",
                "stops": [
                    f"Morning transit from {origin} toward {destination}",
                    highlights[0],
                    highlights[min(1, len(highlights) - 1)],
                ],
            })
        elif day_num == 1:
            out.append({
                "day": 1,
                "title": f"Corridor Transit & Town Arrival ({origin} -> {destination})",
                "best_hours": "7:00 AM - 4:30 PM",
                "rush_level": "Moderate",
                "stops": [
                    f"Depart {origin} early along the active corridor to {destination}",
                    highlights[0],
                    f"Check-in and warm meal halt near {destination} town center",
                ],
            })
        elif day_num == days_count:
            out.append({
                "day": day_num,
                "title": f"Morning Highlights & Safe Return to {origin}",
                "best_hours": "6:30 AM - 3:30 PM",
                "rush_level": "Low",
                "stops": [
                    highlights[min(day_num - 1, len(highlights) - 1)],
                    f"Checkout by 10:30 AM with descent buffer toward {origin}",
                ],
            })
        else:
            out.append({
                "day": day_num,
                "title": f"{destination} Local Sightseeing & Tea Circuit",
                "best_hours": "7:00 AM - 4:00 PM",
                "rush_level": "Moderate",
                "stops": [
                    highlights[min(day_num - 1, len(highlights) - 1)],
                    highlights[min(day_num, len(highlights) - 1)],
                    f"Afternoon market walk and local dining in {destination}",
                ],
            })
    return out


def replan_mid_trip(
    destination: str = "Darjeeling",
    disruption_type: Optional[str] = None,
    remaining_days: Optional[int] = None,
    current_route_name: str = "",
    travelers: int = 2,
    origin: str = "Siliguri",
    disruption: Optional[str] = None,
    days_left: Optional[int] = None,
    requested_changes: Optional[List[str]] = None,
    target_budget_inr: Optional[int] = None,
    custom_note: Optional[str] = None,
    current_days_plan: Optional[List[Dict[str, Any]]] = None,
    current_total_inr: Optional[int] = None,
    age_group: Optional[str] = None,
    departure_hour: Optional[float] = None,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    lead_time_hours: Optional[float] = None,
    include_return_transit: Optional[bool] = None,
    excursions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    raw_days = days_left if days_left is not None else (remaining_days if remaining_days is not None else 2)
    safe_days = max(1, min(7, int(raw_days or 2)))
    safe_pax = max(1, min(12, int(travelers or 2)))
    effective_disruption = (disruption or disruption_type or "Landslide / Roadblock").strip()
    kind_lower = effective_disruption.lower()

    changes_set = {str(c).strip().lower() for c in (requested_changes or []) if str(c).strip()}

    do_indoor = ("indoor_swap" in changes_set) or any(tok in kind_lower for tok in ("rain", "fog", "mist"))
    do_reroute = ("reroute_safest" in changes_set) or any(tok in kind_lower for tok in ("landslide", "roadblock", "block"))
    do_slower = ("slower_pace" in changes_set) or any(tok in kind_lower for tok in ("fatigue", "senior"))
    do_budget = ("trim_budget" in changes_set) or ("budget" in kind_lower)
    do_must_see = "must_see_only" in changes_set
    do_upgrade = any(tok in kind_lower for tok in ("upgrade", "cleared", "extend", "extension", "extra sightseeing"))

    profile = _match_replan_profile(clean_dest)
    indoor_pool = profile["indoor_spots"]
    highlight_pool = profile["highlights"]

    # Build base days strictly sliced/extended to safe_days
    base_days: List[Dict[str, Any]] = []
    if isinstance(current_days_plan, list) and len(current_days_plan) > 0:
        valid_days = [d for d in current_days_plan if isinstance(d, dict)]
        if len(valid_days) >= safe_days:
            base_days = [dict(d) for d in valid_days[-safe_days:]]
        else:
            base_days = [dict(d) for d in valid_days]
            needed = safe_days - len(base_days)
            extra_templates = _build_default_replan_days(clean_origin, clean_dest, needed + 1)
            if len(base_days) >= 2:
                insert_pos = len(base_days) - 1
                for extra in extra_templates[:needed]:
                    base_days.insert(insert_pos, extra)
                    insert_pos += 1
            else:
                base_days.extend(extra_templates[:needed])
    else:
        base_days = _build_default_replan_days(clean_origin, clean_dest, safe_days)

    clean_custom = " ".join(str(custom_note or "").strip().split())[:180]
    exposed_tokens = (
        "sunrise",
        "ridge",
        "viewpoint",
        "trek",
        "walk",
        "peak",
        "hill",
        "lake",
        "forest",
        "safari",
        "river",
        "loop",
        "golden-window",
    )

    updated_days_plan: List[Dict[str, Any]] = []
    indoor_cursor = 0
    highlight_cursor = 0

    for idx, raw_day in enumerate(base_days):
        day_num = idx + 1
        raw_stops = raw_day.get("stops") or raw_day.get("activities") or []
        stops = [str(s).strip() for s in raw_stops if str(s).strip()]
        if not stops:
            stops = [highlight_pool[idx % len(highlight_pool)], f"Local walk and kitchen halt in {clean_dest}"]

        day_title = str(raw_day.get("title") or f"{clean_dest} Adapted Plan (Day {day_num})").strip()
        best_hours = str(raw_day.get("best_hours") or "7:30 AM - 4:30 PM").strip()
        rush_level = str(raw_day.get("rush_level") or "Moderate").strip()
        day_advisories: List[str] = []

        if do_indoor:
            swapped: List[str] = []
            for st in stops:
                st_low = st.lower()
                if any(tok in st_low for tok in exposed_tokens):
                    pick = indoor_pool[indoor_cursor % len(indoor_pool)]
                    indoor_cursor += 1
                    swapped.append(f"Sheltered swap: {pick}")
                else:
                    swapped.append(st)
            if not any("sheltered swap" in s.lower() or "tea" in s.lower() or "monastery" in s.lower() or "cafe" in s.lower() for s in swapped):
                pick = indoor_pool[indoor_cursor % len(indoor_pool)]
                indoor_cursor += 1
                swapped[0] = f"Sheltered swap: {pick}"
            stops = swapped
            best_hours = "8:30 AM - 4:00 PM (Sheltered)"
            day_advisories.append("Replaced exposed viewpoints with indoor tea rooms, monasteries, and covered stops.")

        if do_must_see:
            focused: List[str] = []
            for _ in range(min(2, len(highlight_pool))):
                focused.append(highlight_pool[highlight_cursor % len(highlight_pool)])
                highlight_cursor += 1
            if do_indoor:
                focused = [
                    f"Must-see sheltered stop: {indoor_pool[idx % len(indoor_pool)]}",
                    f"Priority landmark window: {highlight_pool[idx % len(highlight_pool)]}",
                ]
            stops = focused
            best_hours = "7:30 AM - 2:30 PM (Early Priority)"
            day_advisories.append("Compressed to top must-see highlights with early timing to avoid peak hill traffic.")

        if do_reroute and idx == 0:
            route_note = f"Depart before 07:30 AM via lowest-risk open corridor (avoiding {current_route_name or 'high-risk stretches'})"
            if any("depart" in s.lower() or "pickup" in s.lower() or "transit" in s.lower() for s in stops):
                stops[0] = route_note
            else:
                stops.insert(0, route_note)
            day_advisories.append(profile["corridor_note"])

        if do_budget:
            budget_stop = f"Use shared hill cabs from main stand and homestay set-menu meals in {clean_dest}"
            if not any("shared" in s.lower() or "homestay" in s.lower() for s in stops):
                if len(stops) >= 3:
                    stops[-1] = budget_stop
                else:
                    stops.append(budget_stop)
            day_advisories.append("Budget savings: switched local waiting cabs to shared transit & homestay meal plans.")

        if do_upgrade and not (do_indoor or do_slower or do_budget):
            extra_gem = highlight_pool[(idx + 1) % len(highlight_pool)]
            if extra_gem not in stops:
                stops.append(f"Clear-window bonus: {extra_gem}")
            best_hours = "6:00 AM - 5:00 PM"
            day_advisories.append("Added clear-weather viewpoint window and relaxed local promenade.")

        if do_slower:
            stops = stops[:2]
            if len(stops) < 2:
                stops.append(f"Gentle lakeside or bazaar tea halt in {clean_dest}")
            rush_level = "Low"
            best_hours = "9:00 AM - 3:30 PM (Slow Pace)"
            day_advisories.append("Capped to 2 calm activities with Midday Rest & Warm Tea Pause (12:30 PM - 2:30 PM).")

        if clean_custom and idx == 0:
            note_stop = f"Traveler request: {clean_custom}"
            if do_slower and len(stops) >= 2:
                stops[1] = note_stop
            else:
                stops.append(note_stop)
            day_advisories.append(f"Custom adjustment included: {clean_custom}")

        advisory_text = " ".join(day_advisories).strip() or f"Adapted schedule for {effective_disruption}."
        updated_days_plan.append({
            "day": day_num,
            "title": day_title,
            "best_hours": best_hours,
            "rush_level": rush_level,
            "stops": stops,
            "activities": list(stops),
            "advisory": advisory_text,
            "adapted": True,
        })

    # Applied changes list & human summary
    applied_changes: List[str] = []
    if do_reroute:
        applied_changes.append("Switched recommendation to lowest-risk open hill corridor with pre-07:30 AM start.")
    if do_indoor:
        applied_changes.append(f"Swapped exposed viewpoints in {clean_dest} for indoor tea lounges, monasteries, and heritage spaces.")
    if do_slower:
        applied_changes.append("Capped daily schedule to 2 calm activities with a 2-hour midday rest & warm tea pause.")
    if do_budget:
        applied_changes.append("Applied ~20% spend trim by shifting to verified local homestays and shared hill cabs.")
    if do_must_see:
        applied_changes.append("Compressed remaining stops to signature must-see landmarks during low-traffic windows.")
    if do_upgrade and not applied_changes:
        applied_changes.append("Expanded clear-weather windows with extra scenic ridge viewpoints and tea walks.")
    if clean_custom:
        applied_changes.append(f"Applied traveler note: {clean_custom}")
    if not applied_changes:
        applied_changes.append(f"Rebalanced {safe_days} remaining day(s) in {clean_dest} for {effective_disruption}.")

    # Budget adjustment calculation
    if do_budget:
        if target_budget_inr is not None and int(target_budget_inr) > 0:
            adj_total = int(target_budget_inr)
            delta_inr = (adj_total - int(current_total_inr)) if (current_total_inr and int(current_total_inr) > 0) else -max(1200, int(round(adj_total * 0.2)))
        elif current_total_inr and int(current_total_inr) > 0:
            delta_inr = -int(round(int(current_total_inr) * 0.20))
            adj_total = max(1500, int(current_total_inr) + delta_inr)
        else:
            delta_inr = -850 * safe_pax * safe_days
            adj_total = None
        suggested_tier: Optional[str] = "budget"
        budget_note = "Switch to verified local homestay & shared hill cab (~20% remaining spend reduction)."
    elif do_upgrade and not (do_indoor or do_slower):
        delta_inr = 1400 + (450 * safe_pax)
        adj_total = (int(current_total_inr) + delta_inr) if (current_total_inr and int(current_total_inr) > 0) else None
        suggested_tier = "mid"
        budget_note = "Added buffer for extended sightseeing stops and private hill cab waiting hours."
    elif do_reroute:
        delta_inr = 450 * safe_pax
        adj_total = (int(current_total_inr) + delta_inr) if (current_total_inr and int(current_total_inr) > 0) else None
        suggested_tier = None
        budget_note = "Added modest fuel buffer for safer alternate hill corridor detour."
    elif do_indoor:
        delta_inr = 150 * safe_pax
        adj_total = (int(current_total_inr) + delta_inr) if (current_total_inr and int(current_total_inr) > 0) else None
        suggested_tier = None
        budget_note = "Minor cafe/museum entry allowance added while skipping outdoor ridge fares."
    else:
        delta_inr = 0
        adj_total = int(current_total_inr) if (current_total_inr and int(current_total_inr) > 0) else None
        suggested_tier = None
        budget_note = "Estimated trip spend remains steady under the adapted pacing."

    adj_per_person = int(round(adj_total / safe_pax)) if adj_total is not None else None
    budget_adjustment = {
        "delta_inr": int(delta_inr),
        "suggested_tier": suggested_tier,
        "adjusted_total_inr": adj_total,
        "adjusted_per_person_inr": adj_per_person,
        "note": budget_note,
    }

    # Context-aware packing additions
    packing_additions: List[str] = []
    if do_indoor or any(tok in kind_lower for tok in ("rain", "fog", "mist")):
        packing_additions.extend([
            "Compact waterproof rain poncho & folding umbrella",
            "Quick-dry spare socks & waterproof phone pouch",
            "Warm fleece mid-layer for damp hill afternoons",
        ])
    if do_slower or any(tok in kind_lower for tok in ("fatigue", "senior")):
        packing_additions.extend([
            "ORS hydration sachets & motion-sickness tablets",
            "Insulated hot-water flask & light dry snacks",
            "Supportive walking shoes or lightweight knee wrap",
        ])
    if do_reroute or any(tok in kind_lower for tok in ("landslide", "roadblock", "block")):
        packing_additions.extend([
            "Offline route brief & 10,000mAh power bank fully charged",
            "Extra small-denomination INR cash buffer for detour stands",
        ])
    if do_budget:
        packing_additions.append("Reusable water bottle & small INR notes for shared Sumo fares")
    if do_upgrade and not packing_additions:
        packing_additions.extend([
            "UV sunglasses & SPF 30+ sunscreen for clear ridge views",
            "Spare camera/phone battery for extended golden-hour stops",
        ])
    deduped_packing: List[str] = []
    seen_pack: set[str] = set()
    for item in packing_additions:
        low = item.lower()
        if low not in seen_pack:
            seen_pack.add(low)
            deduped_packing.append(item)

    buffer_min = 65 if do_reroute else (45 if do_indoor else (35 if do_slower else 20))
    if do_reroute and do_indoor:
        action_title = "All-Weather Safe Corridor & Sheltered Plan"
    elif do_reroute:
        action_title = "Lowest-Risk Hill Corridor Shift"
    elif do_indoor:
        action_title = "Sheltered Tea & Heritage Adaptation"
    elif do_slower:
        action_title = "Calm Senior-Safe Hill Pacing"
    elif do_budget:
        action_title = "Homestay & Shared Cab Budget Trim"
    elif do_upgrade:
        action_title = "Clear-Window Scenic Upgrade"
    else:
        action_title = f"Adapted {safe_days}-Day Plan for {clean_dest}"

    summary_parts = [
        f"Reworked {safe_days} remaining day(s) in {clean_dest} for {safe_pax} traveler(s) due to {effective_disruption}."
    ]
    if do_reroute:
        summary_parts.append("Prioritized the lowest-risk open corridor with an early pre-07:30 AM departure.")
    elif do_indoor:
        summary_parts.append("Shifted exposed mountain viewpoints to sheltered tea lounges, monasteries, and local heritage spots.")
    elif do_slower:
        summary_parts.append("Reduced daily pacing to 2 relaxed stops with a midday rest window.")
    elif do_budget:
        summary_parts.append("Trimmed remaining stay and cab estimates by switching to homestays and shared transit.")
    summary_text = " ".join(summary_parts)

    ist_now = datetime.now(timezone(timedelta(hours=5, minutes=30))).strftime("%d %b %Y, %I:%M %p IST")

    eff_age = age_group if age_group else ("Seniors" if do_slower else "Mixed")
    base_eta_mins = _estimate_seed_corridor_eta_mins(clean_origin, clean_dest)
    eff_eta_mins = (base_eta_mins + buffer_min) if base_eta_mins is not None else None
    eff_dep_hour = (
        departure_hour
        if departure_hour is not None
        else (7.5 if do_reroute else (9.0 if do_slower else (8.5 if do_indoor else None)))
    )
    constraint_report = _build_constraint_report(
        origin=clean_origin,
        destination=clean_dest,
        days=safe_days,
        travelers=safe_pax,
        age_group=eff_age,
        route_eta_mins=eff_eta_mins,
        departure_hour=eff_dep_hour,
        corridor_id=current_route_name or None,
        travel_month=travel_month,
        travel_weekday=travel_weekday,
        lead_time_hours=lead_time_hours,
        include_return_transit=bool(include_return_transit) if include_return_transit is not None else False,
        excursions=excursions,
    )

    return {
        "destination": clean_dest,
        "origin": clean_origin,
        "disruption": effective_disruption,
        "disruption_type": effective_disruption,
        "days_left": safe_days,
        "remaining_days": safe_days,
        "action_title": action_title,
        "added_buffer_min": buffer_min,
        "estimated_cost_delta_inr": int(delta_inr),
        "summary": summary_text,
        "applied_changes": applied_changes,
        "adjusted_steps": applied_changes,
        "updated_days_plan": updated_days_plan,
        "recommend_corridor_switch": bool(do_reroute),
        "corridor_guidance": profile["corridor_note"],
        "budget_adjustment": budget_adjustment,
        "packing_additions": deduped_packing,
        "custom_note_applied": clean_custom,
        "updated_at_ist": ist_now,
        "constraint_report": constraint_report,
    }
