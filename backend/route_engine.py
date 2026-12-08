from __future__ import annotations
from concurrent.futures import ThreadPoolExecutor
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


def _load_seed_data() -> Dict[str, Any]:
    if not SEED_PATH.exists():
        return {}
    try:
        raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
        return raw if isinstance(raw, dict) else {}
    except Exception:
        return {}


def _load_seed_coords() -> Dict[str, Tuple[float, float]]:
    coords = dict(KNOWN_HUBS)
    raw = _load_seed_data()
    for item in raw.get("destinations", []):
        name = str(item.get("destination_name") or item.get("name") or "").strip().lower()
        c_obj = item.get("coordinates") if isinstance(item.get("coordinates"), dict) else {}
        lat = item.get("lat") if item.get("lat") is not None else c_obj.get("lat")
        lng = item.get("lng") if item.get("lng") is not None else c_obj.get("lng")
        if name and lat is not None and lng is not None:
            coords[name] = (float(lat), float(lng))
    return coords


def _find_seed_corridor_templates(dest_name: str) -> Optional[List[Dict[str, Any]]]:
    raw = _load_seed_data()
    dest_lower = (dest_name or "").strip().lower()
    for corridor in raw.get("corridors", []):
        c_dest = str(corridor.get("destination") or "").strip().lower()
        if not c_dest or (c_dest not in dest_lower and dest_lower not in c_dest):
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

    origin_lower = clean_origin.lower()
    is_foothill_origin = any(k in origin_lower for k in ("siliguri", "bagdogra", "njp", "new jalpaiguri", "matigara", "sukna"))

    dest_key = clean_dest.lower()
    matched_profile = None
    if is_foothill_origin:
        for k, prof in CORRIDOR_PROFILES.items():
            if k in dest_key:
                matched_profile = prof
                break
        if matched_profile is None:
            matched_profile = _find_seed_corridor_templates(clean_dest)

    templates = matched_profile if matched_profile else _build_generic_corridors(clean_origin, clean_dest, p_start, p_end)

    prepared_waypoints: List[List[Tuple[float, float]]] = []
    for tpl in templates:
        wps = [(float(pt[0]), float(pt[1])) for pt in tpl.get("via", []) if len(pt) >= 2]
        if len(wps) >= 2:
            wps[0] = p_start
            wps[-1] = p_end
        else:
            wps = [p_start, p_end]
        prepared_waypoints.append(wps)

    def _snap_corridor(wps: List[Tuple[float, float]]) -> Optional[Dict[str, Any]]:
        res = _fetch_osrm_routes(wps, alternatives=False)
        return res[0] if res else None

    osrm_snapped: List[Optional[Dict[str, Any]]] = [None] * len(templates)
    with ThreadPoolExecutor(max_workers=min(3, max(1, len(prepared_waypoints)))) as pool:
        osrm_snapped = list(pool.map(_snap_corridor, prepared_waypoints))

    has_any_osrm = any(item is not None for item in osrm_snapped)
    source_tag = "osrm-live+regional-profiles" if has_any_osrm else "regional-hill-geometry"

    routes: List[Dict[str, Any]] = []
    for idx, tpl in enumerate(templates):
        waypoints = prepared_waypoints[idx]
        snapped = osrm_snapped[idx]

        if snapped:
            snapped_coords = snapped["coordinates"]
            dist_km = snapped["distance_km"]
            dur_min = max(tpl["duration_min"], snapped["duration_min"])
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
    dest_lower = clean_dest.lower()
    raw = _load_seed_data()

    dest_id = ""
    for d in raw.get("destinations", []):
        d_name = str(d.get("name") or "").strip().lower()
        if d_name and (d_name in dest_lower or dest_lower in d_name):
            dest_id = str(d.get("id") or "").lower()
            break

    food_stops: List[Dict[str, Any]] = []
    for s in raw.get("stays_and_dining", []):
        s_ref = str(s.get("destination_id") or "").lower()
        if (dest_id and s_ref == dest_id) or (s_ref and s_ref in dest_lower):
            if s.get("category") in ("restaurant", "both") or s.get("has_stay_and_dine"):
                food_stops.append({
                    "name": str(s.get("name") or f"{clean_dest} Kitchen"),
                    "type": "Local Dining" if s.get("category") == "restaurant" else "Stay + Dine Kitchen",
                    "avg_cost_inr": int(s.get("avg_meal_inr") or 240),
                    "note": f"Tags: {', '.join(s.get('diet_tags') or ['Regional'])}. Verified local kitchen.",
                })
    for c in raw.get("corridors", []):
        c_dest = str(c.get("destination") or "").lower()
        if c_dest and (c_dest in dest_lower or dest_lower in c_dest):
            for st in c.get("en_route_stops", []):
                if any(tok in str(st.get("stop_type", "")).lower() for tok in ("cafe", "tea", "snack", "food", "picnic")):
                    food_stops.append({
                        "name": str(st.get("name") or "Corridor Stop"),
                        "type": str(st.get("stop_type") or "En-Route Halt"),
                        "avg_cost_inr": 180,
                        "note": str(st.get("note") or "Popular corridor food and tea halt."),
                    })
    if not food_stops:
        food_stops = [
            {"name": "Simulbari Tea & Momo Halt", "type": "Local Eatery", "avg_cost_inr": 160, "note": "Fresh steamed momos and Darjeeling first-flush tea before steep climb."},
            {"name": "Kurseong / Corridor Thukpa Kitchen", "type": "Hill Dining", "avg_cost_inr": 240, "note": "Hot chicken/veg thukpa and tingmo; quick 25-minute turnaround."},
        ]

    stays: List[Dict[str, Any]] = []
    for s in raw.get("stays_and_dining", []):
        s_ref = str(s.get("destination_id") or "").lower()
        if ((dest_id and s_ref == dest_id) or (s_ref and s_ref in dest_lower)) and int(s.get("avg_stay_inr") or 0) > 0:
            stays.append({
                "name": str(s.get("name") or f"{clean_dest} Homestay"),
                "tier": "Stay + Dine Combo" if s.get("has_stay_and_dine") else "Budget / Local",
                "per_night_inr": int(s.get("avg_stay_inr") or 1800),
                "note": f"Meals ~INR {int(s.get('avg_meal_inr') or 250)}; tags: {', '.join(s.get('diet_tags') or ['Local'])}.",
            })
    if not stays:
        stays = [
            {"name": f"{clean_dest} Heritage Homestay", "tier": "Budget / Local", "per_night_inr": 1650, "note": "Home-cooked dinner option and heater on request."},
            {"name": f"{clean_dest} Ridge View Boutique", "tier": "Comfort", "per_night_inr": 3200, "note": "Valley-facing balcony and backup power."},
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
            {"stand": "Siliguri Junction / NJP Shared Sumo Counter", "mode": "Shared Seat", "approx_fare_inr": "300 - 400", "note": "Departs every 30-45 mins from 6:30 AM to 3:30 PM."},
            {"stand": f"{clean_dest} Reserved Bolero / Innova Union", "mode": "Reserved Hill SUV", "approx_fare_inr": "3200 - 4500", "note": "Full-day local sightseeing + point-to-point hill transfer."},
        ]

    return {
        "destination": clean_dest,
        "food_stops": food_stops[:4],
        "stays": stays[:4],
        "cab_stands": cab_stands[:4],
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
