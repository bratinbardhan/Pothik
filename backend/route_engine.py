from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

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


def _load_seed_data() -> Dict[str, Any]:
    if not SEED_PATH.exists():
        return {}
    try:
        raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
        return raw if isinstance(raw, dict) else {}
    except Exception:
        return {}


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


def _seed_enroute_stops_for_dest(dest_name: str) -> List[Dict[str, Any]]:
    raw = _load_seed_data()
    dest_lower = (dest_name or "").strip().lower()
    out: List[Dict[str, Any]] = []
    for corridor in raw.get("corridors", []):
        c_dest = str(corridor.get("destination") or "").strip().lower()
        if c_dest and (c_dest in dest_lower or dest_lower in c_dest):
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
            "name": f"Primary Corridor: {origin_name} to {dest_name}",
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
            "name": f"Alternate Approach: {origin_name} to {dest_name}",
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
            "name": f"Bypass Route: {origin_name} to {dest_name}",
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
    is_foothill_origin: bool,
) -> List[Dict[str, Any]]:
    if not active_coords:
        return []
    mid_pt = active_coords[len(active_coords) // 2]
    live_stops = fetch_live_pois(float(mid_pt[0]), float(mid_pt[1]), kind="stops", radius_m=9000, limit=5)

    blended: List[Dict[str, Any]] = []
    seen: set[str] = set()

    if is_foothill_origin:
        for st in _seed_enroute_stops_for_dest(dest_name):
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


def compute_corridor_routes(
    origin: str = "Siliguri",
    destination: str = "Darjeeling",
    blocked_corridor_id: Optional[str] = None,
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    dest_lat: Optional[float] = None,
    dest_lng: Optional[float] = None,
) -> Dict[str, Any]:
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"

    orig = resolve_location(clean_origin, origin_lat, origin_lng)
    dest = resolve_location(clean_dest, dest_lat, dest_lng)
    p_start = (float(orig["lat"]), float(orig["lng"]))
    p_end = (float(dest["lat"]), float(dest["lng"]))

    # Always attempt live OSRM road routing first for any two places
    direct_osrm = fetch_osrm_routes(p_start[0], p_start[1], p_end[0], p_end[1])

    origin_lower = clean_origin.lower()
    dist_from_siliguri = haversine_km(p_start[0], p_start[1], 26.7271, 88.3953)
    is_foothill_origin = (
        any(k in origin_lower for k in ("siliguri", "bagdogra", "njp", "new jalpaiguri", "matigara", "sukna", "shivmandir", "salugara"))
        or dist_from_siliguri <= 35.0
    )

    dest_key = clean_dest.lower()
    matched_profile = None
    if is_foothill_origin:
        for k, prof in CORRIDOR_PROFILES.items():
            if k in dest_key:
                matched_profile = prof
                break
        if matched_profile is None:
            matched_profile = _find_seed_corridor_templates(clean_dest)

    routes: List[Dict[str, Any]] = []
    source_tag = "regional-hill-geometry"

    if matched_profile:
        # Snap the vetted hill corridors using real origin/dest + intermediate waypoints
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
        is_hill = max(p_start[0], p_end[0]) > 26.82
        orig_label = orig["name"] if orig["source"] != "fallback" else clean_origin
        dest_label = dest["name"] if dest["source"] != "fallback" else clean_dest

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

        route_titles = [
            f"Primary Corridor: {orig_label} to {dest_label}",
            f"Alternate Highway: {orig_label} to {dest_label}",
            f"Bypass Approach: {orig_label} to {dest_label}",
        ]
        route_ids = ["primary-live", "alternate-live-1", "alternate-live-2"]
        for idx, cand in enumerate(osrm_candidates[:3]):
            r_id = route_ids[idx] if idx < len(route_ids) else f"route-live-{idx}"
            is_blocked = bool(blocked_corridor_id and r_id == blocked_corridor_id)
            routes.append({
                "id": r_id,
                "name": route_titles[idx] if idx < len(route_titles) else f"Alternate {idx}: {orig_label} to {dest_label}",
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

        # Ensure at least one alternate exists for landslide block simulation if road network yielded 1 path
        if len(routes) == 1:
            fallback_alts = _build_generic_corridors(orig_label, dest_label, p_start, p_end)
            alt_tpl = fallback_alts[1]
            is_blocked = bool(blocked_corridor_id and alt_tpl["id"] == blocked_corridor_id)
            routes.append({
                "id": alt_tpl["id"],
                "name": alt_tpl["name"],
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
        templates = _build_generic_corridors(clean_origin, clean_dest, p_start, p_end)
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
        clean_dest,
        is_foothill_origin=is_foothill_origin,
    )

    return {
        "origin": clean_origin,
        "destination": clean_dest,
        "origin_resolved": {
            "name": orig["name"],
            "lat": orig["lat"],
            "lng": orig["lng"],
            "region": orig.get("region", ""),
        },
        "destination_resolved": {
            "name": dest["name"],
            "lat": dest["lat"],
            "lng": dest["lng"],
            "region": dest.get("region", ""),
        },
        "routing_source": source_tag,
        "detour_notice": detour_notice,
        "active_route_id": active_route["id"],
        "routes": routes,
        "enroute_stops": enroute_stops,
    }


plan_corridor_routes = compute_corridor_routes


def get_enroute_hub(
    destination: str = "Darjeeling",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> Dict[str, Any]:
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    dest_lower = clean_dest.lower()
    raw = _load_seed_data()
    resolved = resolve_location(clean_dest, lat, lng)

    dest_id = ""
    for d in raw.get("destinations", []):
        d_name = str(d.get("name") or "").strip().lower()
        if d_name and (d_name in dest_lower or dest_lower in d_name):
            dest_id = str(d.get("id") or "").lower()
            break

    food_stops: List[Dict[str, Any]] = []
    stays: List[Dict[str, Any]] = []
    seen_food: set[str] = set()
    seen_stays: set[str] = set()

    # Fetch live nearby cafes and stays from Overpass around resolved coordinates
    with ThreadPoolExecutor(max_workers=2) as pool:
        cafes_fut = pool.submit(fetch_live_pois, resolved["lat"], resolved["lng"], "cafes", 5000, 4)
        stays_fut = pool.submit(fetch_live_pois, resolved["lat"], resolved["lng"], "stays", 6000, 4)
        live_cafes = cafes_fut.result()
        live_stays = stays_fut.result()

    for cafe in live_cafes:
        name = str(cafe.get("name") or "").strip()
        if not name or name.lower() in seen_food:
            continue
        seen_food.add(name.lower())
        cuisine_txt = f" | {cafe['cuisine']}" if cafe.get("cuisine") else ""
        loc_txt = f" in {cafe['locality']}" if cafe.get("locality") else ""
        food_stops.append({
            "name": name,
            "type": cafe.get("type") or "Cafe & Kitchen",
            "avg_cost_inr": 260 if "cafe" in str(cafe.get("type", "")).lower() else 280,
            "note": f"{cafe.get('type', 'Eatery')}{loc_txt}{cuisine_txt} ({cafe.get('distance_km', 0)} km away).",
            "lat": cafe.get("lat"),
            "lng": cafe.get("lng"),
        })

    base_room_rate = 2800 if any(k in dest_lower for k in ("gangtok", "darjeeling", "pelling", "lachung", "lachen")) else (
        2200 if any(k in dest_lower for k in ("kalimpong", "kurseong", "mirik", "lava", "rishop", "zuluk")) else 1900
    )
    for st in live_stays:
        name = str(st.get("name") or "").strip()
        if not name or name.lower() in seen_stays:
            continue
        seen_stays.add(name.lower())
        p_type = str(st.get("type") or "Hotel")
        p_low = p_type.lower()
        mult = 1.25 if "resort" in p_low else (0.8 if ("guest" in p_low or "hut" in p_low) else (0.55 if "hostel" in p_low else 1.0))
        stays.append({
            "name": name,
            "tier": p_type,
            "per_night_inr": int(round(base_room_rate * mult)),
            "note": f"{p_type} ({st.get('distance_km', 0)} km from center).",
            "lat": st.get("lat"),
            "lng": st.get("lng"),
        })

    for s in raw.get("stays_and_dining", []):
        s_ref = str(s.get("destination_id") or "").lower()
        if (dest_id and s_ref == dest_id) or (s_ref and s_ref in dest_lower):
            s_name = str(s.get("name") or f"{clean_dest} Kitchen")
            if (s.get("category") in ("restaurant", "both") or s.get("has_stay_and_dine")) and s_name.lower() not in seen_food:
                seen_food.add(s_name.lower())
                food_stops.append({
                    "name": s_name,
                    "type": "Local Dining" if s.get("category") == "restaurant" else "Stay + Dine Kitchen",
                    "avg_cost_inr": int(s.get("avg_meal_inr") or 240),
                    "note": f"Tags: {', '.join(s.get('diet_tags') or ['Regional'])}. Regional kitchen listing.",
                })
            if int(s.get("avg_stay_inr") or 0) > 0 and s_name.lower() not in seen_stays:
                seen_stays.add(s_name.lower())
                stays.append({
                    "name": s_name,
                    "tier": "Stay + Dine Combo" if s.get("has_stay_and_dine") else "Budget / Local",
                    "per_night_inr": int(s.get("avg_stay_inr") or base_room_rate),
                    "note": f"Meals ~INR {int(s.get('avg_meal_inr') or 250)}; tags: {', '.join(s.get('diet_tags') or ['Local'])}.",
                })

    for c in raw.get("corridors", []):
        c_dest = str(c.get("destination") or "").lower()
        if c_dest and (c_dest in dest_lower or dest_lower in c_dest):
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
                        "note": str(st.get("note") or "Popular corridor food and tea halt."),
                    })

    if not food_stops:
        food_stops = [
            {"name": f"{clean_dest} Central Tea & Momo Kitchen", "type": "Local Eatery", "avg_cost_inr": 180, "note": "Fresh steamed momos and regional tea halt."},
            {"name": f"{clean_dest} Thukpa & Thali House", "type": "Hill Dining", "avg_cost_inr": 250, "note": "Hot thukpa, dal-bhat, and quick turnaround."},
        ]

    if not stays:
        stays = [
            {"name": f"{clean_dest} Heritage Homestay", "tier": "Budget / Local", "per_night_inr": int(round(base_room_rate * 0.8)), "note": "Home-cooked dinner option and heater on request."},
            {"name": f"{clean_dest} Ridge View Boutique", "tier": "Comfort", "per_night_inr": base_room_rate, "note": "Scenic rooms and backup power."},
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
            {"stand": f"{clean_dest} Reserved Cab / SUV Stand", "mode": "Reserved Hill SUV", "approx_fare_inr": "3200 - 4500", "note": "Full-day local sightseeing and point-to-point transfer."},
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
