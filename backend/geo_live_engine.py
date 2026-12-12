from __future__ import annotations

import json
import math
import threading
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

USER_AGENT = "PothikTravelCompanion/1.0 (NorthBengal-NER-Planner)"
SEED_PATH = Path(__file__).resolve().parent / "data" / "north_bengal_seed.json"

_CACHE_LOCK = threading.Lock()
_TTL_CACHE: Dict[str, Tuple[float, Any]] = {}
_MAX_CACHE_ENTRIES = 300

_SEED_HUBS_CACHE: Optional[List[Dict[str, Any]]] = None


def _cache_get(key: str) -> Any:
    now = time.time()
    with _CACHE_LOCK:
        entry = _TTL_CACHE.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if expires_at < now:
            _TTL_CACHE.pop(key, None)
            return None
        return value


def _cache_set(key: str, value: Any, ttl_sec: int = 600) -> None:
    now = time.time()
    with _CACHE_LOCK:
        if len(_TTL_CACHE) >= _MAX_CACHE_ENTRIES:
            expired = [k for k, (exp, _) in _TTL_CACHE.items() if exp < now]
            for k in expired:
                _TTL_CACHE.pop(k, None)
            if len(_TTL_CACHE) >= _MAX_CACHE_ENTRIES:
                oldest_key = next(iter(_TTL_CACHE))
                _TTL_CACHE.pop(oldest_key, None)
        _TTL_CACHE[key] = (now + ttl_sec, value)


def _http_get_json(url: str, timeout: float = 4.5) -> Optional[Any]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="ignore")
            return json.loads(raw)
    except Exception:
        return None


def _http_post_form_json(url: str, form_data: Dict[str, str], timeout: float = 4.8) -> Optional[Any]:
    body = urllib.parse.urlencode(form_data).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
            "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="ignore")
            return json.loads(raw)
    except Exception:
        return None


def is_valid_coord(lat: Any, lng: Any) -> bool:
    try:
        la = float(lat)
        ln = float(lng)
        return math.isfinite(la) and math.isfinite(ln) and -90.0 <= la <= 90.0 and -180.0 <= ln <= 180.0
    except (TypeError, ValueError):
        return False


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return round(2.0 * r * math.asin(min(1.0, math.sqrt(a))), 2)


def _load_seed_hubs() -> List[Dict[str, Any]]:
    global _SEED_HUBS_CACHE
    if _SEED_HUBS_CACHE is not None:
        return _SEED_HUBS_CACHE
    hubs: List[Dict[str, Any]] = []
    try:
        data = json.loads(SEED_PATH.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            raw_list = data.get("destinations") or data.get("hubs") or []
        elif isinstance(data, list):
            raw_list = data
        else:
            raw_list = []
        for item in raw_list:
            name = item.get("name") or item.get("destination_name")
            lat = item.get("lat")
            lng = item.get("lng")
            if name and is_valid_coord(lat, lng):
                hubs.append(
                    {
                        "name": str(name),
                        "region": str(item.get("region") or "North Bengal"),
                        "elevation_m": int(item.get("elevation_m") or 200),
                        "lat": float(lat),
                        "lng": float(lng),
                        "raw": item,
                    }
                )
    except Exception:
        hubs = []

    # Core regional transit anchors if absent from seed
    known_names = {h["name"].lower() for h in hubs}
    anchors = [
        {"name": "Siliguri", "region": "North Bengal Gateway", "elevation_m": 122, "lat": 26.7271, "lng": 88.3953},
        {"name": "NJP", "region": "Siliguri Rail Hub", "elevation_m": 116, "lat": 26.6833, "lng": 88.4437},
        {"name": "Bagdogra", "region": "Siliguri Airport Hub", "elevation_m": 126, "lat": 26.6812, "lng": 88.3286},
        {"name": "Darjeeling", "region": "Darjeeling Hills", "elevation_m": 2042, "lat": 27.0410, "lng": 88.2663},
        {"name": "Kurseong", "region": "Darjeeling Hills", "elevation_m": 1458, "lat": 26.8821, "lng": 88.2789},
        {"name": "Mirik", "region": "Darjeeling Hills", "elevation_m": 1495, "lat": 26.8855, "lng": 88.1862},
        {"name": "Kalimpong", "region": "Kalimpong Hills", "elevation_m": 1247, "lat": 27.0594, "lng": 88.4695},
        {"name": "Gangtok", "region": "East Sikkim", "elevation_m": 1650, "lat": 27.3389, "lng": 88.6065},
        {"name": "Pelling", "region": "West Sikkim", "elevation_m": 2150, "lat": 27.2997, "lng": 88.2392},
        {"name": "Lataguri", "region": "Dooars", "elevation_m": 110, "lat": 26.7069, "lng": 88.7681},
        {"name": "Lava", "region": "Kalimpong Hills", "elevation_m": 2138, "lat": 27.0861, "lng": 88.6612},
    ]
    for a in anchors:
        if a["name"].lower() not in known_names:
            hubs.append({**a, "raw": a})
            known_names.add(a["name"].lower())

    _SEED_HUBS_CACHE = hubs
    return hubs


def _match_seed_hub_exact(query: str) -> Optional[Dict[str, Any]]:
    clean = (query or "").strip().lower()
    if not clean:
        return None
    alias_map = {
        "new jalpaiguri": "njp",
        "njp station": "njp",
        "bagdogra airport": "bagdogra",
        "ixb": "bagdogra",
        "dooars": "lataguri",
        "gorumara": "lataguri",
        "gangtok & tsomgo": "gangtok",
    }
    target = alias_map.get(clean, clean)
    for hub in _load_seed_hubs():
        if hub["name"].lower() == target:
            return hub
    return None


def search_places(
    query: str,
    limit: int = 5,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> List[Dict[str, Any]]:
    clean = (query or "").strip()
    if len(clean) < 2:
        return []
    safe_limit = max(1, min(10, int(limit or 5)))
    bias_key = f"{round(float(lat), 2)},{round(float(lng), 2)}" if is_valid_coord(lat, lng) else "none"
    cache_key = f"search:{clean.lower()}:{safe_limit}:{bias_key}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    results: List[Dict[str, Any]] = []
    seen: set[str] = set()

    # 1. Primary: Photon (fast, OpenStreetMap-backed, supports proximity bias)
    params: Dict[str, Any] = {"q": clean, "limit": safe_limit}
    if is_valid_coord(lat, lng):
        params["lat"] = round(float(lat), 5)
        params["lon"] = round(float(lng), 5)
    photon_url = "https://photon.komoot.io/api/?" + urllib.parse.urlencode(params)
    photon_data = _http_get_json(photon_url, timeout=4.2)

    if isinstance(photon_data, dict):
        for feat in photon_data.get("features") or []:
            coords = (feat.get("geometry") or {}).get("coordinates") or []
            props = feat.get("properties") or {}
            if len(coords) < 2 or not is_valid_coord(coords[1], coords[0]):
                continue
            p_lng, p_lat = float(coords[0]), float(coords[1])
            name = str(props.get("name") or props.get("street") or props.get("city") or clean).strip()
            locality = str(props.get("district") or props.get("locality") or props.get("street") or "").strip()
            city = str(props.get("city") or props.get("county") or name).strip()
            state = str(props.get("state") or "").strip()
            country = str(props.get("country") or "").strip()
            parts = [p for p in [name, locality if locality.lower() != name.lower() else "", city if city.lower() != name.lower() else "", state] if p]
            display = ", ".join(dict.fromkeys(parts)) or name
            dedup_key = f"{name.lower()}:{round(p_lat, 3)}:{round(p_lng, 3)}"
            if dedup_key in seen:
                continue
            seen.add(dedup_key)
            results.append(
                {
                    "name": name,
                    "display_name": display,
                    "locality": locality or name,
                    "city": city or name,
                    "state": state or country or "India",
                    "lat": round(p_lat, 6),
                    "lng": round(p_lng, 6),
                    "source": "live",
                }
            )

    # 2. Fallback: Nominatim (India-biased) if Photon returned empty or timed out
    if not results:
        nom_params = urllib.parse.urlencode(
            {
                "q": clean,
                "format": "json",
                "addressdetails": 1,
                "countrycodes": "in",
                "limit": safe_limit,
            }
        )
        nom_data = _http_get_json(f"https://nominatim.openstreetmap.org/search?{nom_params}", timeout=4.5)
        if isinstance(nom_data, list):
            for item in nom_data:
                if not is_valid_coord(item.get("lat"), item.get("lon")):
                    continue
                p_lat, p_lng = float(item["lat"]), float(item["lon"])
                addr = item.get("address") or {}
                name = str(
                    item.get("name")
                    or addr.get("suburb")
                    or addr.get("town")
                    or addr.get("city")
                    or (item.get("display_name") or clean).split(",")[0]
                ).strip()
                locality = str(addr.get("neighbourhood") or addr.get("suburb") or addr.get("village") or name).strip()
                city = str(addr.get("city") or addr.get("town") or addr.get("county") or addr.get("state_district") or name).strip()
                state = str(addr.get("state") or "India").strip()
                display = ", ".join(dict.fromkeys([p for p in [name, city if city.lower() != name.lower() else "", state] if p]))
                results.append(
                    {
                        "name": name,
                        "display_name": display or item.get("display_name") or name,
                        "locality": locality,
                        "city": city,
                        "state": state,
                        "lat": round(p_lat, 6),
                        "lng": round(p_lng, 6),
                        "source": "live",
                    }
                )

    # 3. Offline-only fallback: partial match against regional seed hubs
    if not results:
        q_low = clean.lower()
        for hub in _load_seed_hubs():
            if q_low in hub["name"].lower() or q_low in hub["region"].lower():
                results.append(
                    {
                        "name": hub["name"],
                        "display_name": f"{hub['name']}, {hub['region']}",
                        "locality": hub["name"],
                        "city": hub["name"],
                        "state": "Sikkim" if "sikkim" in hub["region"].lower() else "West Bengal",
                        "lat": hub["lat"],
                        "lng": hub["lng"],
                        "source": "regional",
                    }
                )
                if len(results) >= safe_limit:
                    break

    _cache_set(cache_key, results, ttl_sec=900)
    return results


def reverse_geocode(lat: float, lng: float) -> Dict[str, Any]:
    if not is_valid_coord(lat, lng):
        raise ValueError("Invalid latitude or longitude coordinates.")
    r_lat = round(float(lat), 5)
    r_lng = round(float(lng), 5)
    cache_key = f"rev:{round(r_lat, 4)}:{round(r_lng, 4)}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    nom_params = urllib.parse.urlencode(
        {"format": "json", "lat": r_lat, "lon": r_lng, "zoom": 16, "addressdetails": 1}
    )
    data = _http_get_json(f"https://nominatim.openstreetmap.org/reverse?{nom_params}", timeout=4.5)

    if isinstance(data, dict) and data.get("address"):
        addr = data["address"]
        locality = str(
            addr.get("neighbourhood")
            or addr.get("suburb")
            or addr.get("residential")
            or addr.get("village")
            or addr.get("hamlet")
            or addr.get("road")
            or ""
        ).strip()
        city = str(
            addr.get("city")
            or addr.get("town")
            or addr.get("municipality")
            or addr.get("state_district")
            or addr.get("county")
            or ""
        ).strip()
        state = str(addr.get("state") or "India").strip()

        if locality and city and locality.lower() != city.lower():
            label = f"{locality}, {city}"
        else:
            label = locality or city or state or f"{r_lat}, {r_lng}"

        result = {
            "label": label,
            "locality": locality or city or label,
            "city": city or locality or "Siliguri",
            "state": state,
            "full_address": str(data.get("display_name") or label),
            "lat": r_lat,
            "lng": r_lng,
            "source": "live",
        }
        _cache_set(cache_key, result, ttl_sec=1200)
        return result

    # Offline fallback: nearest regional hub label
    hubs = _load_seed_hubs()
    nearest = min(hubs, key=lambda h: haversine_km(r_lat, r_lng, h["lat"], h["lng"]))
    dist = haversine_km(r_lat, r_lng, nearest["lat"], nearest["lng"])
    label = f"Near {nearest['name']}" if dist > 3 else nearest["name"]
    result = {
        "label": label,
        "locality": nearest["name"],
        "city": nearest["name"],
        "state": "Sikkim" if "sikkim" in nearest["region"].lower() else "West Bengal",
        "full_address": f"{label}, {nearest['region']}",
        "lat": r_lat,
        "lng": r_lng,
        "source": "regional",
    }
    _cache_set(cache_key, result, ttl_sec=300)
    return result


def resolve_location(
    name_or_query: str,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> Dict[str, Any]:
    clean = (name_or_query or "").strip()

    # 1. Explicit valid coordinates always win
    if is_valid_coord(lat, lng):
        seed_match = _match_seed_hub_exact(clean)
        return {
            "name": clean or (seed_match["name"] if seed_match else "Selected Location"),
            "lat": round(float(lat), 6),
            "lng": round(float(lng), 6),
            "elevation_m": seed_match["elevation_m"] if seed_match else (1500 if float(lat) > 26.86 else 140),
            "region": seed_match["region"] if seed_match else ("Sikkim" if float(lat) > 27.14 else "North Bengal"),
            "source": "coords",
        }

    # 2. Exact canonical regional hub match
    seed_match = _match_seed_hub_exact(clean)
    if seed_match:
        return {
            "name": seed_match["name"],
            "lat": seed_match["lat"],
            "lng": seed_match["lng"],
            "elevation_m": seed_match["elevation_m"],
            "region": seed_match["region"],
            "source": "seed",
        }

    # 3. Live geocode ANY place typed by the user (biased near North Bengal / NER)
    if clean:
        hits = search_places(clean, limit=1, lat=26.9, lng=88.4)
        if hits:
            top = hits[0]
            inferred_elev = 1600 if top["lat"] > 26.86 else 140
            return {
                "name": top["name"] or clean,
                "display_name": top["display_name"],
                "lat": top["lat"],
                "lng": top["lng"],
                "elevation_m": inferred_elev,
                "region": top["state"] or top["city"] or "Regional",
                "source": top["source"],
            }

    # 4. Last-resort default only if query was empty and offline
    return {
        "name": clean or "Siliguri",
        "lat": 26.7271,
        "lng": 88.3953,
        "elevation_m": 122,
        "region": "North Bengal Gateway",
        "source": "fallback",
    }


def _downsample_coords(coords: List[List[float]], max_points: int = 240) -> List[List[float]]:
    if len(coords) <= max_points:
        return coords
    step = (len(coords) - 1) / float(max_points - 1)
    sampled = [coords[int(round(i * step))] for i in range(max_points - 1)]
    sampled.append(coords[-1])
    return sampled


def fetch_osrm_routes(
    orig_lat: float,
    orig_lng: float,
    dest_lat: float,
    dest_lng: float,
    via_points: Optional[List[Tuple[float, float]]] = None,
) -> List[Dict[str, Any]]:
    if not (is_valid_coord(orig_lat, orig_lng) and is_valid_coord(dest_lat, dest_lng)):
        return []

    waypoints: List[Tuple[float, float]] = [(float(orig_lat), float(orig_lng))]
    if via_points:
        for v_lat, v_lng in via_points:
            if is_valid_coord(v_lat, v_lng):
                waypoints.append((float(v_lat), float(v_lng)))
    waypoints.append((float(dest_lat), float(dest_lng)))

    coord_str = ";".join(f"{round(ln, 5)},{round(la, 5)}" for la, ln in waypoints)
    alternatives = "false" if via_points else "true"
    cache_key = f"osrm_route:{coord_str}:{alternatives}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    url = (
        f"https://router.project-osrm.org/route/v1/driving/{coord_str}"
        f"?overview=full&geometries=geojson&alternatives={alternatives}&steps=false"
    )
    data = _http_get_json(url, timeout=4.8)
    out: List[Dict[str, Any]] = []

    if isinstance(data, dict) and data.get("code") == "Ok":
        is_hill_climb = max(float(orig_lat), float(dest_lat)) > 26.82
        hill_factor = 1.28 if is_hill_climb else 1.12
        for idx, route in enumerate(data.get("routes") or []):
            raw_geom = (route.get("geometry") or {}).get("coordinates") or []
            lat_lng_pts = [
                [round(float(pt[1]), 5), round(float(pt[0]), 5)]
                for pt in raw_geom
                if isinstance(pt, list) and len(pt) >= 2 and is_valid_coord(pt[1], pt[0])
            ]
            if len(lat_lng_pts) < 2:
                continue
            dist_km = round(float(route.get("distance") or 0.0) / 1000.0, 1)
            raw_min = float(route.get("duration") or 0.0) / 60.0
            adj_min = max(10, int(round(raw_min * hill_factor)))
            out.append(
                {
                    "index": idx,
                    "distance_km": max(1.0, dist_km),
                    "duration_min": adj_min,
                    "coordinates": _downsample_coords(lat_lng_pts, max_points=240),
                    "source": "osrm-live",
                }
            )

    _cache_set(cache_key, out, ttl_sec=900)
    return out


def fetch_osrm_matrix(
    sources: List[Tuple[float, float]],
    destinations: List[Tuple[float, float]],
) -> Optional[List[List[float]]]:
    if not sources or not destinations:
        return None
    all_pts = list(sources) + list(destinations)
    coord_str = ";".join(f"{round(float(ln), 5)},{round(float(la), 5)}" for la, ln in all_pts)
    src_idx = ";".join(str(i) for i in range(len(sources)))
    dst_idx = ";".join(str(len(sources) + j) for j in range(len(destinations)))
    cache_key = f"osrm_tbl:{coord_str}:{src_idx}:{dst_idx}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    url = (
        f"https://router.project-osrm.org/table/v1/driving/{coord_str}"
        f"?sources={src_idx}&destinations={dst_idx}&annotations=duration"
    )
    data = _http_get_json(url, timeout=4.8)
    if not isinstance(data, dict) or data.get("code") != "Ok":
        return None

    raw_durations = data.get("durations")
    if not isinstance(raw_durations, list):
        return None

    matrix_min: List[List[float]] = []
    for i, row in enumerate(raw_durations):
        out_row: List[float] = []
        s_lat, s_lng = sources[i]
        for j, val in enumerate(row):
            d_lat, d_lng = destinations[j]
            if isinstance(val, (int, float)) and math.isfinite(val):
                hill_mult = 1.22 if max(s_lat, d_lat) > 26.82 else 1.1
                out_row.append(round((float(val) / 60.0) * hill_mult, 1))
            else:
                # Fallback single cell via road-adjusted Haversine (~32 km/h hills, 42 km/h plains)
                km = haversine_km(s_lat, s_lng, d_lat, d_lng) * 1.42
                speed = 28.0 if max(s_lat, d_lat) > 26.82 else 38.0
                out_row.append(round(max(5.0, (km / speed) * 60.0), 1))
        matrix_min.append(out_row)

    _cache_set(cache_key, matrix_min, ttl_sec=900)
    return matrix_min


def fetch_live_pois(
    lat: float,
    lng: float,
    kind: str = "stays",
    radius_m: int = 7500,
    limit: int = 6,
) -> List[Dict[str, Any]]:
    if not is_valid_coord(lat, lng):
        return []
    safe_radius = max(1000, min(20000, int(radius_m or 7500)))
    safe_limit = max(1, min(15, int(limit or 6)))
    cache_key = f"poi:{kind}:{round(float(lat), 3)}:{round(float(lng), 3)}:{safe_radius}:{safe_limit}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    filter_map = {
        "stays": '["tourism"~"^(hotel|guest_house|resort|hostel|motel|alpine_hut)$"]',
        "cafes": '["amenity"~"^(cafe|restaurant|fast_food)$"]',
        "stops": '["tourism"~"^(viewpoint|attraction|picnic_site|museum)$"]',
        "safety": '["amenity"~"^(hospital|clinic|police|pharmacy)$"]',
    }
    selector = filter_map.get(kind, filter_map["stays"])
    ql = (
        f"[out:json][timeout:4];"
        f"(node{selector}(around:{safe_radius},{lat:.5f},{lng:.5f});"
        f"way{selector}(around:{safe_radius},{lat:.5f},{lng:.5f}););"
        f"out center tags {safe_limit * 3};"
    )

    data = _http_post_form_json("https://overpass-api.de/api/interpreter", {"data": ql}, timeout=4.8)
    pois: List[Dict[str, Any]] = []
    seen_names: set[str] = set()

    if isinstance(data, dict):
        for el in data.get("elements") or []:
            tags = el.get("tags") or {}
            name = str(tags.get("name") or "").strip()
            if not name or name.lower() in seen_names:
                continue
            p_lat = el.get("lat") if el.get("lat") is not None else (el.get("center") or {}).get("lat")
            p_lng = el.get("lon") if el.get("lon") is not None else (el.get("center") or {}).get("lon")
            if not is_valid_coord(p_lat, p_lng):
                continue
            seen_names.add(name.lower())
            raw_type = str(tags.get("tourism") or tags.get("amenity") or kind).replace("_", " ").title()
            locality = str(tags.get("addr:suburb") or tags.get("addr:city") or tags.get("addr:street") or "").strip()
            cuisine = str(tags.get("cuisine") or "").replace(";", ", ").strip()
            dist_km = haversine_km(float(lat), float(lng), float(p_lat), float(p_lng))
            pois.append(
                {
                    "name": name,
                    "type": raw_type,
                    "locality": locality,
                    "cuisine": cuisine,
                    "distance_km": dist_km,
                    "lat": round(float(p_lat), 6),
                    "lng": round(float(p_lng), 6),
                    "source": "live",
                }
            )
            if len(pois) >= safe_limit:
                break

    pois.sort(key=lambda x: x["distance_km"])
    _cache_set(cache_key, pois, ttl_sec=1800)
    return pois
