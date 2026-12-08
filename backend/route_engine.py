from __future__ import annotations
import json
import math
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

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
            "name": "Monsong - Algarah Upper Bypass",
            "via": [[26.7271, 88.3953], [26.8680, 88.6980], [27.1220, 88.5840], [27.1756, 88.5318], [27.3314, 88.6138]],
            "distance_km": 142,
            "duration_min": 330,
            "slope_grade": "Steady Winding Climb",
            "landslide_risk": "Low",
            "vehicle_note": "High-clearance SUV recommended for upper cinchona plantation stretches.",
            "highlights": ["Monsong Cinchona Hills", "Rongli Valley", "Pakyong Ridge"],
        },
    ],
}


def _load_seed_coords() -> Dict[str, Tuple[float, float]]:
    coords = dict(KNOWN_HUBS)
    if not SEED_PATH.exists():
        return coords
    try:
        raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
        for item in raw.get("destinations", []):
            name = str(item.get("destination_name") or item.get("name") or "").strip().lower()
            c_obj = item.get("coordinates") if isinstance(item.get("coordinates"), dict) else {}
            lat = item.get("lat") if item.get("lat") is not None else c_obj.get("lat")
            lng = item.get("lng") if item.get("lng") is not None else c_obj.get("lng")
            if name and lat is not None and lng is not None:
                coords[name] = (float(lat), float(lng))
    except Exception:
        pass
    return coords


def _resolve_point(place_name: str, fallback: Tuple[float, float]) -> Tuple[float, float]:
    key = (place_name or "").strip().lower()
    lookup = _load_seed_coords()
    if key in lookup:
        return lookup[key]
    for k, pt in lookup.items():
        if k in key or key in k:
            return pt
    return fallback


def _haversine_km(p1: Tuple[float, float], p2: Tuple[float, float]) -> float:
    r = 6371.0
    lat1, lon1 = math.radians(p1[0]), math.radians(p1[1])
    lat2, lon2 = math.radians(p2[0]), math.radians(p2[1])
    dlat, dlon = lat2 - lat1, lon2 - lon1
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return r * 2 * math.asin(math.sqrt(a))


def _fetch_osrm_routes(waypoints: List[Tuple[float, float]], alternatives: bool = True) -> List[Dict[str, Any]]:
    coord_str = ";".join(f"{lng:.5f},{lat:.5f}" for lat, lng in waypoints)
    alt_flag = "true" if alternatives else "false"
    url = f"https://router.project-osrm.org/route/v1/driving/{coord_str}?overview=full&geometries=geojson&alternatives={alt_flag}"
    req = urllib.request.Request(url, headers={"User-Agent": "PothikTravelCompanion/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        if data.get("code") != "Ok":
            return []
        out = []
        for route in data.get("routes", []):
            raw_coords = route.get("geometry", {}).get("coordinates", [])
            latlngs = [[round(float(c[1]), 5), round(float(c[0]), 5)] for c in raw_coords if len(c) >= 2]
            if len(latlngs) >= 2:
                out.append({
                    "coordinates": latlngs,
                    "distance_km": round(float(route.get("distance", 0)) / 1000.0, 1),
                    "duration_min": max(15, int(round(float(route.get("duration", 0)) / 60.0))),
                })
        return out
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        return []


def _build_generic_corridors(origin_name: str, dest_name: str, p_start: Tuple[float, float], p_end: Tuple[float, float]) -> List[Dict[str, Any]]:
    straight_km = max(12.0, _haversine_km(p_start, p_end))
    road_km = round(straight_km * 1.42, 1)
    base_min = max(35, int(round((road_km / 28.0) * 60)))
    mid_lat = (p_start[0] + p_end[0]) / 2.0
    mid_lng = (p_start[1] + p_end[1]) / 2.0

    return [
        {
            "id": "primary-highway",
            "name": f"Primary Corridor: {origin_name} to {dest_name}",
            "via": [[p_start[0], p_start[1]], [round(mid_lat, 4), round(mid_lng, 4)], [p_end[0], p_end[1]]],
            "distance_km": road_km,
            "duration_min": base_min,
            "slope_grade": "Moderate Hill Gradient",
            "landslide_risk": "Moderate",
            "vehicle_note": "Standard primary approach; start before 8:00 AM for clear visibility.",
            "highlights": [f"{origin_name} Departure Hub", "Mid-Corridor Tea Halt", f"{dest_name} Arrival"],
        },
        {
            "id": "scenic-ridge-alt",
            "name": f"Scenic Ridge Alternate via Tea Gardens",
            "via": [
                [p_start[0], p_start[1]],
                [round(mid_lat + 0.035, 4), round(mid_lng - 0.045, 4)],
                [p_end[0], p_end[1]],
            ],
            "distance_km": round(road_km * 1.16, 1),
            "duration_min": int(round(base_min * 1.2)),
            "slope_grade": "Rolling Ridge",
            "landslide_risk": "Low",
            "vehicle_note": "Higher ridge alignment avoids river-gorge bottlenecks during rain.",
            "highlights": ["Upper Ridge Viewpoint", "Village Homestay Belt", f"{dest_name} Upper Gate"],
        },
        {
            "id": "valley-bypass-alt",
            "name": f"All-Weather Valley & Forest Bypass",
            "via": [
                [p_start[0], p_start[1]],
                [round(mid_lat - 0.032, 4), round(mid_lng + 0.048, 4)],
                [p_end[0], p_end[1]],
            ],
            "distance_km": round(road_km * 1.24, 1),
            "duration_min": int(round(base_min * 1.28)),
            "slope_grade": "Gentle-Moderate",
            "landslide_risk": "Low",
            "vehicle_note": "Reliable detour when primary hillside cuts are under maintenance.",
            "highlights": ["Foothill Forest Checkpost", "River Crossing", f"{dest_name} Approach"],
        },
    ]


def compute_corridor_routes(
    origin: str = "Siliguri",
    destination: str = "Darjeeling",
    blocked_corridor_id: Optional[str] = None,
) -> Dict[str, Any]:
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"

    p_start = _resolve_point(clean_origin, KNOWN_HUBS["siliguri"])
    p_end = _resolve_point(clean_dest, KNOWN_HUBS["darjeeling"])

    dest_key = clean_dest.lower()
    matched_profile = None
    for k, prof in CORRIDOR_PROFILES.items():
        if k in dest_key:
            matched_profile = prof
            break

    templates = matched_profile if matched_profile else _build_generic_corridors(clean_origin, clean_dest, p_start, p_end)
    osrm_live = _fetch_osrm_routes([p_start, p_end], alternatives=True)
    source_tag = "osrm-live+regional-profiles" if osrm_live else "regional-hill-geometry"

    routes: List[Dict[str, Any]] = []
    for idx, tpl in enumerate(templates):
        waypoints = [(float(pt[0]), float(pt[1])) for pt in tpl["via"]]
        waypoints[0] = p_start
        waypoints[-1] = p_end

        if idx < len(osrm_live):
            snapped_coords = osrm_live[idx]["coordinates"]
            dist_km = osrm_live[idx]["distance_km"]
            dur_min = max(tpl["duration_min"], osrm_live[idx]["duration_min"])
        else:
            snapped_coords = [[round(pt[0], 5), round(pt[1], 5)] for pt in waypoints]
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

    open_routes = [r for r in routes if not r["blocked"]]
    if open_routes:
        open_routes[0]["is_recommended"] = True
    elif routes:
        routes[0]["is_recommended"] = True

    active_route = next((r for r in routes if r["is_recommended"]), routes[0])
    detour_notice = ""
    if blocked_corridor_id:
        detour_notice = f"Detour active: rerouted onto {active_route['name']} ({active_route['distance_km']} km, ~{active_route['duration_min']} min)."

    return {
        "origin": clean_origin,
        "destination": clean_dest,
        "routing_source": source_tag,
        "detour_notice": detour_notice,
        "active_route_id": active_route["id"],
        "routes": routes,
    }


def get_enroute_hub(destination: str = "Darjeeling") -> Dict[str, Any]:
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    return {
        "destination": clean_dest,
        "food_stops": [
            {"name": "Simulbari Tea & Momo Halt", "type": "Local Eatery", "avg_cost_inr": 160, "note": "Fresh steamed momos and Darjeeling first-flush tea before steep climb."},
            {"name": "Kurseong / Corridor Thukpa Kitchen", "type": "Hill Dining", "avg_cost_inr": 240, "note": "Hot chicken/veg thukpa and tingmo; quick 25-minute turnaround."},
        ],
        "stays": [
            {"name": f"{clean_dest} Heritage Homestay", "tier": "Budget / Local", "per_night_inr": 1650, "note": "Home-cooked dinner option and heater on request."},
            {"name": f"{clean_dest} Ridge View Boutique", "tier": "Comfort", "per_night_inr": 3200, "note": "Valley-facing balcony and backup power."},
        ],
        "cab_stands": [
            {"stand": "Siliguri Junction / NJP Shared Sumo Counter", "mode": "Shared Seat", "approx_fare_inr": 350, "note": "Departs every 30-45 mins from 6:30 AM to 3:30 PM."},
            {"stand": f"{clean_dest} Reserved Bolero / Innova Union", "mode": "Reserved Hill SUV", "approx_fare_inr": 3400, "note": "Full-day local sightseeing + point-to-point hill transfer."},
        ],
    }


def replan_mid_trip(
    destination: str,
    disruption_type: str,
    remaining_days: int = 2,
    current_route_name: str = "",
    travelers: int = 2,
) -> Dict[str, Any]:
    safe_days = max(1, int(remaining_days))
    safe_pax = max(1, int(travelers))
    kind = (disruption_type or "Heavy Fog / Rain").strip()
    kind_lower = kind.lower()

    if "landslide" in kind_lower or "block" in kind_lower:
        action_title = "Switch to High-Ridge All-Weather Bypass"
        buffer_min = 65
        cost_delta_inr = 450 * safe_pax
        summary = f"Bypassed gorge bottleneck en route to {destination}. Added {buffer_min} min buffer and shifted evening sightseeing to next morning."
        steps = [
            "Confirm bypass clearance at nearest police/forest checkpost before ascending.",
            "Keep fuel tank above 50% and carry offline GPX/map screenshot.",
            "Move outdoor sunset viewpoints to Day 2 morning window (7:00 AM - 10:30 AM).",
        ]
    elif "fatigue" in kind_lower or "senior" in kind_lower or "pace" in kind_lower:
        action_title = "Low-Incline Relaxed Pacing Adjustment"
        buffer_min = 40
        cost_delta_inr = 200 * safe_pax
        summary = f"Trimmed steep staircase walks in {destination} and grouped viewpoints within a 6 km radius."
        steps = [
            "Cap daily road transit to under 3 hours with a 45-minute tea halt every 90 minutes.",
            "Replace steep ridge treks with vehicle-accessible viewpoints and monastery courtyards.",
            "Schedule main sightseeing between 9:00 AM and 3:30 PM before evening chill.",
        ]
    elif "budget" in kind_lower:
        action_title = "Shared-Cab & Homestay Cost Compression"
        buffer_min = 25
        cost_delta_inr = -750 * safe_pax
        summary = f"Switched inter-point transfers in {destination} to shared Sumo cabs and set-menu homestay meals."
        steps = [
            "Use morning shared jeeps from main stand instead of full-day reserved waiting.",
            "Pre-book homestay MAP meal plan (dinner + breakfast) to save ~30% on dining.",
            "Prioritize free heritage walks, monasteries, and tea-estate trails.",
        ]
    else:
        action_title = "Fog & Rain Visibility Window Re-Order"
        buffer_min = 50
        cost_delta_inr = 150 * safe_pax
        summary = f"Shifted high-altitude viewpoints in {destination} to early clear windows and moved indoor cafes/museums to afternoon mist."
        steps = [
            "Complete sunrise/ridge views before 10:00 AM before valley mist rises.",
            "Move tea-factory tours, local markets, and cafes to 1:00 PM - 5:00 PM.",
            "Avoid night driving after 6:30 PM on unlit hill stretches.",
        ]

    return {
        "destination": destination,
        "disruption_type": kind,
        "remaining_days": safe_days,
        "action_title": action_title,
        "added_buffer_min": buffer_min,
        "estimated_cost_delta_inr": cost_delta_inr,
        "summary": summary,
        "adjusted_steps": steps,
    }
