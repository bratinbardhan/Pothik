from __future__ import annotations

import json
import math
import re
import threading
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

USER_AGENT = "PothikTravelCompanion/1.0 (NorthBengal-NER-Planner)"
SEED_PATH = Path(__file__).resolve().parent / "data" / "north_bengal_seed.json"

OVERPASS_MIRRORS: List[str] = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
]
_MIRROR_COOLDOWN_SEC = 90.0

_CACHE_LOCK = threading.Lock()
_TTL_CACHE: Dict[str, Tuple[float, Any]] = {}
_MIRROR_COOLDOWN: Dict[str, float] = {}
_MAX_CACHE_ENTRIES = 300

_SEED_HUBS_CACHE: Optional[List[Dict[str, Any]]] = None

# Verified high-frequency North Bengal, Dooars, and Sikkim localities & transit hubs
REGIONAL_LOCALITIES: Dict[str, Dict[str, Any]] = {
    "siliguri": {
        "name": "Siliguri",
        "display_name": "Siliguri, West Bengal",
        "locality": "Siliguri",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 122,
        "lat": 26.7271,
        "lng": 88.3953,
    },
    "njp": {
        "name": "New Jalpaiguri Railway Station (NJP)",
        "display_name": "New Jalpaiguri Railway Station (NJP), Siliguri, West Bengal",
        "locality": "New Jalpaiguri",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 116,
        "lat": 26.6833,
        "lng": 88.4437,
    },
    "new jalpaiguri": {
        "name": "New Jalpaiguri Railway Station (NJP)",
        "display_name": "New Jalpaiguri Railway Station (NJP), Siliguri, West Bengal",
        "locality": "New Jalpaiguri",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 116,
        "lat": 26.6833,
        "lng": 88.4437,
    },
    "new jalpaiguri railway station": {
        "name": "New Jalpaiguri Railway Station (NJP)",
        "display_name": "New Jalpaiguri Railway Station (NJP), Siliguri, West Bengal",
        "locality": "New Jalpaiguri",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 116,
        "lat": 26.6833,
        "lng": 88.4437,
    },
    "njp station": {
        "name": "New Jalpaiguri Railway Station (NJP)",
        "display_name": "New Jalpaiguri Railway Station (NJP), Siliguri, West Bengal",
        "locality": "New Jalpaiguri",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 116,
        "lat": 26.6833,
        "lng": 88.4437,
    },
    "bagdogra": {
        "name": "Bagdogra",
        "display_name": "Bagdogra, Siliguri, West Bengal",
        "locality": "Bagdogra",
        "city": "Bagdogra",
        "state": "West Bengal",
        "elevation_m": 126,
        "lat": 26.6812,
        "lng": 88.3286,
    },
    "bagdogra airport": {
        "name": "Bagdogra Airport (IXB)",
        "display_name": "Bagdogra Airport (IXB), Siliguri, West Bengal",
        "locality": "Bagdogra Airport",
        "city": "Bagdogra",
        "state": "West Bengal",
        "elevation_m": 126,
        "lat": 26.6812,
        "lng": 88.3286,
    },
    "ixb": {
        "name": "Bagdogra Airport (IXB)",
        "display_name": "Bagdogra Airport (IXB), Siliguri, West Bengal",
        "locality": "Bagdogra Airport",
        "city": "Bagdogra",
        "state": "West Bengal",
        "elevation_m": 126,
        "lat": 26.6812,
        "lng": 88.3286,
    },
    "matigara": {
        "name": "Matigara",
        "display_name": "Matigara, Siliguri, West Bengal",
        "locality": "Matigara",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 124,
        "lat": 26.7166,
        "lng": 88.3748,
    },
    "city centre siliguri": {
        "name": "City Centre Siliguri",
        "display_name": "City Centre Siliguri, Matigara, West Bengal",
        "locality": "Matigara",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 124,
        "lat": 26.7219,
        "lng": 88.3812,
    },
    "city centre": {
        "name": "City Centre Siliguri",
        "display_name": "City Centre Siliguri, Matigara, West Bengal",
        "locality": "Matigara",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 124,
        "lat": 26.7219,
        "lng": 88.3812,
    },
    "sevoke road": {
        "name": "Sevoke Road",
        "display_name": "Sevoke Road, Siliguri, West Bengal",
        "locality": "Sevoke Road",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 128,
        "lat": 26.7429,
        "lng": 88.4368,
    },
    "sevoke more": {
        "name": "Sevoke More",
        "display_name": "Sevoke More, Siliguri, West Bengal",
        "locality": "Sevoke More",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 128,
        "lat": 26.7429,
        "lng": 88.4368,
    },
    "sevoke": {
        "name": "Sevoke Road",
        "display_name": "Sevoke Road, Siliguri, West Bengal",
        "locality": "Sevoke Road",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 128,
        "lat": 26.7429,
        "lng": 88.4368,
    },
    "pradhan nagar": {
        "name": "Pradhan Nagar",
        "display_name": "Pradhan Nagar, Siliguri, West Bengal",
        "locality": "Pradhan Nagar",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 123,
        "lat": 26.7347,
        "lng": 88.4148,
    },
    "darjeeling more": {
        "name": "Darjeeling More",
        "display_name": "Darjeeling More, Siliguri, West Bengal",
        "locality": "Darjeeling More",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 125,
        "lat": 26.7327,
        "lng": 88.4044,
    },
    "shiv mandir": {
        "name": "Shiv Mandir",
        "display_name": "Shiv Mandir, Siliguri, West Bengal",
        "locality": "Shiv Mandir",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 126,
        "lat": 26.7094,
        "lng": 88.3526,
    },
    "shivmandir": {
        "name": "Shiv Mandir",
        "display_name": "Shiv Mandir, Siliguri, West Bengal",
        "locality": "Shiv Mandir",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 126,
        "lat": 26.7094,
        "lng": 88.3526,
    },
    "champasari": {
        "name": "Champasari",
        "display_name": "Champasari, Siliguri, West Bengal",
        "locality": "Champasari",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 130,
        "lat": 26.7518,
        "lng": 88.4112,
    },
    "salugara": {
        "name": "Salugara",
        "display_name": "Salugara, Siliguri, West Bengal",
        "locality": "Salugara",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 145,
        "lat": 26.7689,
        "lng": 88.4442,
    },
    "sukna": {
        "name": "Sukna",
        "display_name": "Sukna, Darjeeling Foothills, West Bengal",
        "locality": "Sukna",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 165,
        "lat": 26.7916,
        "lng": 88.3627,
    },
    "siliguri junction": {
        "name": "Siliguri Junction",
        "display_name": "Siliguri Junction, Siliguri, West Bengal",
        "locality": "Siliguri Junction",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 122,
        "lat": 26.7263,
        "lng": 88.4178,
    },
    "hong kong market": {
        "name": "Hong Kong Market",
        "display_name": "Hong Kong Market, Siliguri, West Bengal",
        "locality": "Hong Kong Market",
        "city": "Siliguri",
        "state": "West Bengal",
        "elevation_m": 120,
        "lat": 26.7196,
        "lng": 88.4274,
    },
    "darjeeling": {
        "name": "Darjeeling",
        "display_name": "Darjeeling, West Bengal",
        "locality": "Darjeeling",
        "city": "Darjeeling",
        "state": "West Bengal",
        "elevation_m": 2042,
        "lat": 27.0410,
        "lng": 88.2663,
    },
    "mall road darjeeling": {
        "name": "Mall Road Darjeeling",
        "display_name": "Mall Road, Darjeeling, West Bengal",
        "locality": "Mall Road",
        "city": "Darjeeling",
        "state": "West Bengal",
        "elevation_m": 2042,
        "lat": 27.0410,
        "lng": 88.2663,
    },
    "chowrasta": {
        "name": "Chowrasta, Darjeeling",
        "display_name": "Chowrasta, Mall Road, Darjeeling, West Bengal",
        "locality": "Chowrasta",
        "city": "Darjeeling",
        "state": "West Bengal",
        "elevation_m": 2042,
        "lat": 27.0410,
        "lng": 88.2663,
    },
    "ghoom": {
        "name": "Ghoom",
        "display_name": "Ghoom, Darjeeling, West Bengal",
        "locality": "Ghoom",
        "city": "Darjeeling",
        "state": "West Bengal",
        "elevation_m": 2258,
        "lat": 27.0117,
        "lng": 88.2427,
    },
    "ghoom monastery": {
        "name": "Ghoom Monastery",
        "display_name": "Ghoom Monastery, Darjeeling, West Bengal",
        "locality": "Ghoom",
        "city": "Darjeeling",
        "state": "West Bengal",
        "elevation_m": 2258,
        "lat": 27.0117,
        "lng": 88.2427,
    },
    "kurseong": {
        "name": "Kurseong",
        "display_name": "Kurseong, Darjeeling Hills, West Bengal",
        "locality": "Kurseong",
        "city": "Kurseong",
        "state": "West Bengal",
        "elevation_m": 1458,
        "lat": 26.8821,
        "lng": 88.2789,
    },
    "rohini": {
        "name": "Rohini",
        "display_name": "Rohini, Kurseong, West Bengal",
        "locality": "Rohini",
        "city": "Kurseong",
        "state": "West Bengal",
        "elevation_m": 780,
        "lat": 26.8277,
        "lng": 88.3081,
    },
    "mirik": {
        "name": "Mirik",
        "display_name": "Mirik, Darjeeling Hills, West Bengal",
        "locality": "Mirik",
        "city": "Mirik",
        "state": "West Bengal",
        "elevation_m": 1495,
        "lat": 26.8855,
        "lng": 88.1862,
    },
    "kalimpong": {
        "name": "Kalimpong",
        "display_name": "Kalimpong, West Bengal",
        "locality": "Kalimpong",
        "city": "Kalimpong",
        "state": "West Bengal",
        "elevation_m": 1247,
        "lat": 27.0594,
        "lng": 88.4695,
    },
    "deolo": {
        "name": "Deolo",
        "display_name": "Deolo Hill, Kalimpong, West Bengal",
        "locality": "Deolo",
        "city": "Kalimpong",
        "state": "West Bengal",
        "elevation_m": 1704,
        "lat": 27.0894,
        "lng": 88.5015,
    },
    "delo": {
        "name": "Deolo",
        "display_name": "Deolo Hill, Kalimpong, West Bengal",
        "locality": "Deolo",
        "city": "Kalimpong",
        "state": "West Bengal",
        "elevation_m": 1704,
        "lat": 27.0894,
        "lng": 88.5015,
    },
    "lava": {
        "name": "Lava",
        "display_name": "Lava, Kalimpong Hills, West Bengal",
        "locality": "Lava",
        "city": "Lava",
        "state": "West Bengal",
        "elevation_m": 2138,
        "lat": 27.0861,
        "lng": 88.6612,
    },
    "rishop": {
        "name": "Rishop",
        "display_name": "Rishop, Kalimpong Hills, West Bengal",
        "locality": "Rishop",
        "city": "Rishop",
        "state": "West Bengal",
        "elevation_m": 2591,
        "lat": 27.1079,
        "lng": 88.6512,
    },
    "rishyap": {
        "name": "Rishyap",
        "display_name": "Rishyap, Kalimpong Hills, West Bengal",
        "locality": "Rishyap",
        "city": "Rishyap",
        "state": "West Bengal",
        "elevation_m": 2591,
        "lat": 27.1079,
        "lng": 88.6512,
    },
    "pedong": {
        "name": "Pedong",
        "display_name": "Pedong, Kalimpong Hills, West Bengal",
        "locality": "Pedong",
        "city": "Pedong",
        "state": "West Bengal",
        "elevation_m": 1240,
        "lat": 27.1525,
        "lng": 88.6137,
    },
    "lataguri": {
        "name": "Lataguri",
        "display_name": "Lataguri, Dooars, West Bengal",
        "locality": "Lataguri",
        "city": "Lataguri",
        "state": "West Bengal",
        "elevation_m": 110,
        "lat": 26.7069,
        "lng": 88.7681,
    },
    "gorumara": {
        "name": "Gorumara (Lataguri)",
        "display_name": "Gorumara National Park, Lataguri, West Bengal",
        "locality": "Lataguri",
        "city": "Lataguri",
        "state": "West Bengal",
        "elevation_m": 110,
        "lat": 26.7069,
        "lng": 88.7681,
    },
    "dooars": {
        "name": "Dooars (Lataguri)",
        "display_name": "Lataguri, Dooars, West Bengal",
        "locality": "Lataguri",
        "city": "Lataguri",
        "state": "West Bengal",
        "elevation_m": 110,
        "lat": 26.7069,
        "lng": 88.7681,
    },
    "chalsa": {
        "name": "Chalsa",
        "display_name": "Chalsa, Dooars, West Bengal",
        "locality": "Chalsa",
        "city": "Chalsa",
        "state": "West Bengal",
        "elevation_m": 160,
        "lat": 26.8808,
        "lng": 88.7824,
    },
    "murti": {
        "name": "Murti",
        "display_name": "Murti, Dooars, West Bengal",
        "locality": "Murti",
        "city": "Murti",
        "state": "West Bengal",
        "elevation_m": 145,
        "lat": 26.8439,
        "lng": 88.8312,
    },
    "jaldapara": {
        "name": "Jaldapara",
        "display_name": "Jaldapara, Madarihat, West Bengal",
        "locality": "Madarihat",
        "city": "Jaldapara",
        "state": "West Bengal",
        "elevation_m": 95,
        "lat": 26.6974,
        "lng": 89.2869,
    },
    "madarihat": {
        "name": "Madarihat (Jaldapara)",
        "display_name": "Madarihat, Jaldapara, West Bengal",
        "locality": "Madarihat",
        "city": "Madarihat",
        "state": "West Bengal",
        "elevation_m": 95,
        "lat": 26.6974,
        "lng": 89.2869,
    },
    "gangtok": {
        "name": "Gangtok",
        "display_name": "Gangtok, Sikkim",
        "locality": "Gangtok",
        "city": "Gangtok",
        "state": "Sikkim",
        "elevation_m": 1650,
        "lat": 27.3389,
        "lng": 88.6065,
    },
    "mg marg": {
        "name": "MG Marg, Gangtok",
        "display_name": "MG Marg, Gangtok, Sikkim",
        "locality": "MG Marg",
        "city": "Gangtok",
        "state": "Sikkim",
        "elevation_m": 1650,
        "lat": 27.3389,
        "lng": 88.6065,
    },
    "mg marg gangtok": {
        "name": "MG Marg, Gangtok",
        "display_name": "MG Marg, Gangtok, Sikkim",
        "locality": "MG Marg",
        "city": "Gangtok",
        "state": "Sikkim",
        "elevation_m": 1650,
        "lat": 27.3389,
        "lng": 88.6065,
    },
    "pelling": {
        "name": "Pelling",
        "display_name": "Pelling, West Sikkim",
        "locality": "Pelling",
        "city": "Pelling",
        "state": "Sikkim",
        "elevation_m": 2150,
        "lat": 27.2997,
        "lng": 88.2392,
    },
    "lachung": {
        "name": "Lachung",
        "display_name": "Lachung, North Sikkim",
        "locality": "Lachung",
        "city": "Lachung",
        "state": "Sikkim",
        "elevation_m": 2700,
        "lat": 27.6891,
        "lng": 88.7430,
    },
    "lachen": {
        "name": "Lachen",
        "display_name": "Lachen, North Sikkim",
        "locality": "Lachen",
        "city": "Lachen",
        "state": "Sikkim",
        "elevation_m": 2750,
        "lat": 27.7277,
        "lng": 88.5567,
    },
    "zuluk": {
        "name": "Zuluk",
        "display_name": "Zuluk, East Sikkim",
        "locality": "Zuluk",
        "city": "Zuluk",
        "state": "Sikkim",
        "elevation_m": 2865,
        "lat": 27.2528,
        "lng": 88.7782,
    },
    "namchi": {
        "name": "Namchi",
        "display_name": "Namchi, South Sikkim",
        "locality": "Namchi",
        "city": "Namchi",
        "state": "Sikkim",
        "elevation_m": 1315,
        "lat": 27.1670,
        "lng": 88.3652,
    },
    "ravangla": {
        "name": "Ravangla",
        "display_name": "Ravangla, South Sikkim",
        "locality": "Ravangla",
        "city": "Ravangla",
        "state": "Sikkim",
        "elevation_m": 2130,
        "lat": 27.3065,
        "lng": 88.3638,
    },
    "cooch behar": {
        "name": "Cooch Behar",
        "display_name": "Cooch Behar, West Bengal",
        "locality": "Cooch Behar",
        "city": "Cooch Behar",
        "state": "West Bengal",
        "elevation_m": 43,
        "lat": 26.3242,
        "lng": 89.4460,
    },
    "jalpaiguri": {
        "name": "Jalpaiguri",
        "display_name": "Jalpaiguri, West Bengal",
        "locality": "Jalpaiguri",
        "city": "Jalpaiguri",
        "state": "West Bengal",
        "elevation_m": 89,
        "lat": 26.5435,
        "lng": 88.7194,
    },
    "alipurduar": {
        "name": "Alipurduar",
        "display_name": "Alipurduar, West Bengal",
        "locality": "Alipurduar",
        "city": "Alipurduar",
        "state": "West Bengal",
        "elevation_m": 93,
        "lat": 26.4892,
        "lng": 89.5270,
    },
    "shillong": {
        "name": "Shillong",
        "display_name": "Shillong, Meghalaya",
        "locality": "Shillong",
        "city": "Shillong",
        "state": "Meghalaya",
        "elevation_m": 1496,
        "lat": 25.5788,
        "lng": 91.8933,
    },
    "guwahati": {
        "name": "Guwahati",
        "display_name": "Guwahati, Assam",
        "locality": "Guwahati",
        "city": "Guwahati",
        "state": "Assam",
        "elevation_m": 55,
        "lat": 26.1445,
        "lng": 91.7362,
    },
}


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


def _is_mirror_cooled(mirror: str) -> bool:
    now = time.time()
    with _CACHE_LOCK:
        until = _MIRROR_COOLDOWN.get(mirror, 0.0)
        if until <= now:
            _MIRROR_COOLDOWN.pop(mirror, None)
            return False
        return True


def _mark_mirror_cooldown(mirror: str, duration_sec: float = _MIRROR_COOLDOWN_SEC) -> None:
    with _CACHE_LOCK:
        _MIRROR_COOLDOWN[mirror] = time.time() + duration_sec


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


def _http_post_form_json(url: str, form_data: Dict[str, str], timeout: float = 3.6) -> Optional[Any]:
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


def _norm_text(value: str) -> str:
    return re.sub(r"\s+", " ", (value or "").strip().lower())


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

    known_names = {h["name"].lower() for h in hubs}
    for alias, entry in REGIONAL_LOCALITIES.items():
        if entry["name"].lower() not in known_names:
            hubs.append(
                {
                    "name": entry["name"],
                    "region": entry["state"] if entry["city"] == entry["name"] else f"{entry['city']}, {entry['state']}",
                    "elevation_m": entry["elevation_m"],
                    "lat": entry["lat"],
                    "lng": entry["lng"],
                    "raw": entry,
                }
            )
            known_names.add(entry["name"].lower())

    _SEED_HUBS_CACHE = hubs
    return hubs


def _match_regional_exact(query: str) -> Optional[Dict[str, Any]]:
    clean = _norm_text(query)
    if not clean:
        return None

    if clean in REGIONAL_LOCALITIES:
        return REGIONAL_LOCALITIES[clean]

    # Support full display labels such as "Matigara, Siliguri, West Bengal"
    if "," in clean:
        head, tail = [part.strip() for part in clean.split(",", 1)]
        if head in REGIONAL_LOCALITIES:
            cand = REGIONAL_LOCALITIES[head]
            if (
                cand["city"].lower() in tail
                or cand["state"].lower() in tail
                or "india" in tail
            ):
                return cand

    for entry in REGIONAL_LOCALITIES.values():
        if _norm_text(entry["name"]) == clean or _norm_text(entry["display_name"]) == clean:
            return entry

    return None


def _match_seed_hub_exact(query: str) -> Optional[Dict[str, Any]]:
    clean = _norm_text(query)
    if not clean:
        return None
    regional = _match_regional_exact(clean)
    if regional:
        region_str = (
            regional["state"]
            if regional["city"].lower() == regional["name"].lower()
            else f"{regional['city']}, {regional['state']}"
        )
        return {
            "name": regional["name"],
            "display_name": regional["display_name"],
            "region": region_str,
            "elevation_m": regional["elevation_m"],
            "lat": regional["lat"],
            "lng": regional["lng"],
            "raw": regional,
        }
    alias_map = {
        "gangtok & tsomgo": "gangtok",
        "lava / rishyap": "lava / rishyap",
        "lataguri (dooars)": "lataguri (dooars)",
    }
    target = alias_map.get(clean, clean)
    for hub in _load_seed_hubs():
        if hub["name"].lower() == target:
            return hub
    return None


def _gather_regional_matches(query: str) -> List[Tuple[int, Dict[str, Any]]]:
    q_low = _norm_text(query)
    if len(q_low) < 2:
        return []

    best_by_coord_name: Dict[str, Tuple[int, Dict[str, Any]]] = {}
    for alias, entry in REGIONAL_LOCALITIES.items():
        name_low = _norm_text(entry["name"])
        locality_low = _norm_text(entry["locality"])
        words = alias.split() + name_low.split()

        if alias == q_low or name_low == q_low:
            tier = 0
        elif alias.startswith(q_low) or name_low.startswith(q_low) or locality_low.startswith(q_low):
            tier = 1
        elif len(q_low) >= 3 and any(w.startswith(q_low) for w in words):
            tier = 2
        else:
            continue

        key = f"{name_low}:{round(entry['lat'], 3)}:{round(entry['lng'], 3)}"
        existing = best_by_coord_name.get(key)
        if existing is None or tier < existing[0]:
            best_by_coord_name[key] = (
                tier,
                {
                    "name": entry["name"],
                    "display_name": entry["display_name"],
                    "locality": entry["locality"],
                    "city": entry["city"],
                    "state": entry["state"],
                    "lat": round(float(entry["lat"]), 6),
                    "lng": round(float(entry["lng"]), 6),
                    "source": "regional",
                },
            )

    return list(best_by_coord_name.values())


def _is_duplicate_place(existing: Dict[str, Any], cand: Dict[str, Any]) -> bool:
    e_name = _norm_text(existing.get("name", ""))
    c_name = _norm_text(cand.get("name", ""))
    dist_km = haversine_km(existing["lat"], existing["lng"], cand["lat"], cand["lng"])
    if dist_km <= 0.22 and (e_name == c_name or c_name in e_name or e_name in c_name):
        return True
    if (
        round(existing["lat"], 3) == round(cand["lat"], 3)
        and round(existing["lng"], 3) == round(cand["lng"], 3)
        and e_name == c_name
    ):
        return True
    return False


def _rank_search_candidate(
    item: Dict[str, Any],
    q_low: str,
    bias_lat: float,
    bias_lng: float,
    regional_tier: Optional[int] = None,
) -> Tuple[int, float, int]:
    name_low = _norm_text(item.get("name", ""))
    display_low = _norm_text(item.get("display_name", ""))
    if regional_tier is not None:
        tier = regional_tier
    elif name_low == q_low:
        tier = 0
    elif name_low.startswith(q_low):
        tier = 1
    elif any(w.startswith(q_low) for w in name_low.split()):
        tier = 2
    elif q_low in display_low:
        tier = 3
    else:
        tier = 4

    dist_km = haversine_km(bias_lat, bias_lng, float(item["lat"]), float(item["lng"]))
    source_rank = 0 if item.get("source") == "regional" else 1
    return (tier, round(dist_km, 1), source_rank)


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
    bias_lat = round(float(lat), 5) if is_valid_coord(lat, lng) else 26.9
    bias_lng = round(float(lng), 5) if is_valid_coord(lat, lng) else 88.4
    bias_key = f"{round(bias_lat, 2)},{round(bias_lng, 2)}" if is_valid_coord(lat, lng) else "ner"
    cache_key = f"search:{clean.lower()}:{safe_limit}:{bias_key}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    q_low = _norm_text(clean)
    scored_candidates: List[Tuple[Tuple[int, float, int], Dict[str, Any]]] = []

    # 1. Instant regional gazetteer matches (North Bengal, Dooars, Sikkim, NER)
    regional_hits = _gather_regional_matches(clean)
    for tier, item in regional_hits:
        scored_candidates.append((_rank_search_candidate(item, q_low, bias_lat, bias_lng, regional_tier=tier), item))

    exact_reg = _match_regional_exact(clean)
    outbound_query = (
        re.sub(r"\s*\([^)]*\)", "", exact_reg["name"]).strip()
        if (exact_reg and q_low in ("njp", "ixb"))
        else clean
    )

    # 2. Primary live geocoder: Photon with India bbox + NER proximity bias
    photon_hits_count = 0
    params: Dict[str, Any] = {
        "q": outbound_query,
        "limit": max(safe_limit * 2, 6),
        "lat": bias_lat,
        "lon": bias_lng,
        "bbox": "68.0,6.5,97.5,35.8",
    }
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
            parts = [
                p
                for p in [
                    name,
                    locality if locality.lower() != name.lower() else "",
                    city if city.lower() != name.lower() else "",
                    state,
                ]
                if p
            ]
            display = ", ".join(dict.fromkeys(parts)) or name
            item = {
                "name": name,
                "display_name": display,
                "locality": locality or name,
                "city": city or name,
                "state": state or country or "India",
                "lat": round(p_lat, 6),
                "lng": round(p_lng, 6),
                "source": "live",
            }
            photon_hits_count += 1
            scored_candidates.append((_rank_search_candidate(item, q_low, bias_lat, bias_lng), item))

    # 3. Fallback live geocoder: Nominatim (India-biased + NER viewbox) if Photon returned < 2 hits
    if photon_hits_count < 2:
        nom_params = urllib.parse.urlencode(
            {
                "q": outbound_query,
                "format": "json",
                "addressdetails": 1,
                "countrycodes": "in",
                "viewbox": "85.5,28.9,97.5,21.5",
                "bounded": 0,
                "limit": max(safe_limit, 5),
            }
        )
        nom_data = _http_get_json(f"https://nominatim.openstreetmap.org/search?{nom_params}", timeout=4.5)
        if isinstance(nom_data, list):
            for item_raw in nom_data:
                if not is_valid_coord(item_raw.get("lat"), item_raw.get("lon")):
                    continue
                p_lat, p_lng = float(item_raw["lat"]), float(item_raw["lon"])
                addr = item_raw.get("address") or {}
                name = str(
                    item_raw.get("name")
                    or addr.get("suburb")
                    or addr.get("town")
                    or addr.get("city")
                    or (item_raw.get("display_name") or clean).split(",")[0]
                ).strip()
                locality = str(addr.get("neighbourhood") or addr.get("suburb") or addr.get("village") or name).strip()
                city = str(
                    addr.get("city")
                    or addr.get("town")
                    or addr.get("county")
                    or addr.get("state_district")
                    or name
                ).strip()
                state = str(addr.get("state") or "India").strip()
                display = ", ".join(
                    dict.fromkeys([p for p in [name, city if city.lower() != name.lower() else "", state] if p])
                )
                item = {
                    "name": name,
                    "display_name": display or item_raw.get("display_name") or name,
                    "locality": locality,
                    "city": city,
                    "state": state,
                    "lat": round(p_lat, 6),
                    "lng": round(p_lng, 6),
                    "source": "live",
                }
                scored_candidates.append((_rank_search_candidate(item, q_low, bias_lat, bias_lng), item))

    # 4. Offline-only fallback against regional seed hubs if both live & alias lookups yielded nothing
    if not scored_candidates:
        for hub in _load_seed_hubs():
            if q_low in hub["name"].lower() or q_low in hub["region"].lower():
                item = {
                    "name": hub["name"],
                    "display_name": f"{hub['name']}, {hub['region']}",
                    "locality": hub["name"],
                    "city": hub["name"],
                    "state": "Sikkim" if "sikkim" in hub["region"].lower() else "West Bengal",
                    "lat": round(float(hub["lat"]), 6),
                    "lng": round(float(hub["lng"]), 6),
                    "source": "regional",
                }
                scored_candidates.append((_rank_search_candidate(item, q_low, bias_lat, bias_lng, regional_tier=2), item))

    # Sort by rank and deduplicate within ~200m tolerance + normalized name
    scored_candidates.sort(key=lambda pair: pair[0])
    results: List[Dict[str, Any]] = []
    for _, cand in scored_candidates:
        if any(_is_duplicate_place(existing, cand) for existing in results):
            continue
        results.append(cand)
        if len(results) >= safe_limit:
            break

    _cache_set(cache_key, results, ttl_sec=900 if results else 180)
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

    # 2. Exact normalized match in regional gazetteer or north_bengal_seed.json
    seed_match = _match_seed_hub_exact(clean)
    if seed_match:
        return {
            "name": seed_match["name"],
            "display_name": seed_match.get("display_name") or seed_match["name"],
            "lat": round(float(seed_match["lat"]), 6),
            "lng": round(float(seed_match["lng"]), 6),
            "elevation_m": seed_match["elevation_m"],
            "region": seed_match["region"],
            "source": "seed",
        }

    # 3. Live geocode any place typed by the user (India/NER biased)
    if clean:
        hits = search_places(clean, limit=3, lat=26.9, lng=88.4)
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

    # 4. Last-resort fallback only when query is empty or offline with zero matches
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

    o_lat, o_lng = float(orig_lat), float(orig_lng)
    d_lat, d_lng = float(dest_lat), float(dest_lng)

    if not via_points and haversine_km(o_lat, o_lng, d_lat, d_lng) < 0.3:
        p1 = [round(o_lat, 5), round(o_lng, 5)]
        p2 = (
            [round(d_lat + 0.001, 5), round(d_lng + 0.001, 5)]
            if abs(o_lat - d_lat) < 1e-5 and abs(o_lng - d_lng) < 1e-5
            else [round(d_lat, 5), round(d_lng, 5)]
        )
        return [
            {
                "index": 0,
                "distance_km": 1.0,
                "duration_min": 10,
                "coordinates": [p1, p2],
                "source": "local-same-point",
            }
        ]

    waypoints: List[Tuple[float, float]] = [(o_lat, o_lng)]
    if via_points:
        for v_lat, v_lng in via_points:
            if is_valid_coord(v_lat, v_lng):
                waypoints.append((float(v_lat), float(v_lng)))
    waypoints.append((d_lat, d_lng))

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
    data = _http_get_json(url, timeout=4.5)
    out: List[Dict[str, Any]] = []

    if isinstance(data, dict) and data.get("code") == "Ok":
        is_hill_climb = max(o_lat, d_lat) > 26.82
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

    _cache_set(cache_key, out, ttl_sec=900 if out else 180)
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
    data = _http_get_json(url, timeout=4.5)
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
                km = haversine_km(s_lat, s_lng, d_lat, d_lng) * 1.42
                speed = 28.0 if max(s_lat, d_lat) > 26.82 else 38.0
                out_row.append(round(max(5.0, (km / speed) * 60.0), 1))
        matrix_min.append(out_row)

    _cache_set(cache_key, matrix_min, ttl_sec=900)
    return matrix_min


def _fetch_photon_pois(
    lat: float,
    lng: float,
    kind: str,
    radius_m: int,
    limit: int,
) -> List[Dict[str, Any]]:
    term_map = {
        "stays": "hotel",
        "cafes": "cafe",
        "stops": "viewpoint",
        "safety": "hospital",
    }
    term = term_map.get(kind, "hotel")
    max_dist_km = max(float(radius_m) / 1000.0, 12.0)
    params = urllib.parse.urlencode(
        {
            "q": term,
            "lat": round(float(lat), 5),
            "lon": round(float(lng), 5),
            "limit": limit * 2,
        }
    )
    data = _http_get_json(f"https://photon.komoot.io/api/?{params}", timeout=3.8)
    pois: List[Dict[str, Any]] = []
    seen_names: set[str] = set()

    if isinstance(data, dict):
        for feat in data.get("features") or []:
            coords = (feat.get("geometry") or {}).get("coordinates") or []
            props = feat.get("properties") or {}
            if len(coords) < 2 or not is_valid_coord(coords[1], coords[0]):
                continue
            p_lng, p_lat = float(coords[0]), float(coords[1])
            name = str(props.get("name") or "").strip()
            if not name or name.lower() in seen_names:
                continue
            dist_km = haversine_km(float(lat), float(lng), p_lat, p_lng)
            if dist_km > max_dist_km:
                continue
            seen_names.add(name.lower())
            raw_type = str(props.get("osm_value") or props.get("type") or term).replace("_", " ").title()
            locality = str(
                props.get("district")
                or props.get("locality")
                or props.get("city")
                or props.get("street")
                or ""
            ).strip()
            pois.append(
                {
                    "name": name,
                    "type": raw_type,
                    "locality": locality,
                    "cuisine": "",
                    "distance_km": dist_km,
                    "lat": round(p_lat, 6),
                    "lng": round(p_lng, 6),
                    "source": "live-photon",
                }
            )

    pois.sort(key=lambda x: x["distance_km"])
    return pois[:limit]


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

    pois: List[Dict[str, Any]] = []
    seen_names: set[str] = set()

    # 1. Try non-cooled Overpass mirrors in order
    for mirror in OVERPASS_MIRRORS:
        if _is_mirror_cooled(mirror):
            continue
        data = _http_post_form_json(mirror, {"data": ql}, timeout=3.6)
        if not isinstance(data, dict) or not isinstance(data.get("elements"), list):
            _mark_mirror_cooldown(mirror)
            continue
        elements = data.get("elements") or []
        remark = str(data.get("remark") or "").lower()
        if not elements and ("timeout" in remark or "error" in remark):
            _mark_mirror_cooldown(mirror)
            continue

        for el in elements:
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
        if pois:
            break
        # Mirror succeeded cleanly with 0 named elements; stop mirror rotation and use Photon fallback
        break

    # 2. Photon POI fallback if Overpass mirrors failed or returned 0 named elements
    if not pois:
        pois = _fetch_photon_pois(float(lat), float(lng), kind, safe_radius, safe_limit)

    pois.sort(key=lambda x: x["distance_km"])
    pois = pois[:safe_limit]
    _cache_set(cache_key, pois, ttl_sec=1800 if pois else 180)
    return pois
