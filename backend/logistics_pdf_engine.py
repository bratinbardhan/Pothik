from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import io
import json
from pathlib import Path
import re
from typing import Any, Dict, List, Optional
import urllib.error
import urllib.request
from xml.sax.saxutils import escape as xml_escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from budget_engine import _destination_room_rate
from collab_safety_engine import EMERGENCY_DIRECTORY
from geo_live_engine import fetch_live_pois, haversine_km, resolve_location

BACKEND_DIR = Path(__file__).resolve().parent
SEED_PATH = BACKEND_DIR / "data" / "north_bengal_seed.json"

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

HUB_META: Dict[str, Dict[str, Any]] = {
    "darjeeling": {"lat": 27.0410, "lng": 88.2663, "elevation_m": 2042, "state": "WB", "golden_view": True},
    "kalimpong": {"lat": 27.0594, "lng": 88.4695, "elevation_m": 1250, "state": "WB", "golden_view": True},
    "kurseong": {"lat": 26.8821, "lng": 88.2789, "elevation_m": 1458, "state": "WB", "golden_view": True},
    "mirik": {"lat": 26.8866, "lng": 88.1872, "elevation_m": 1495, "state": "WB", "golden_view": False},
    "lava": {"lat": 27.0860, "lng": 88.6620, "elevation_m": 2138, "state": "WB", "golden_view": True},
    "lava / rishyap": {"lat": 27.0872, "lng": 88.6619, "elevation_m": 2350, "state": "WB", "golden_view": True},
    "lataguri": {"lat": 26.7069, "lng": 88.7689, "elevation_m": 120, "state": "WB", "golden_view": False},
    "lataguri (dooars)": {"lat": 26.7061, "lng": 88.7654, "elevation_m": 105, "state": "WB", "golden_view": False},
    "dooars": {"lat": 26.7500, "lng": 88.8500, "elevation_m": 150, "state": "WB", "golden_view": False},
    "siliguri": {"lat": 26.7271, "lng": 88.3953, "elevation_m": 122, "state": "WB", "golden_view": False},
    "bagdogra": {"lat": 26.6812, "lng": 88.3286, "elevation_m": 126, "state": "WB", "golden_view": False},
    "njp": {"lat": 26.6860, "lng": 88.4426, "elevation_m": 118, "state": "WB", "golden_view": False},
    "gangtok": {"lat": 27.3314, "lng": 88.6138, "elevation_m": 1650, "state": "SK", "golden_view": True},
    "pelling": {"lat": 27.2986, "lng": 88.2400, "elevation_m": 2150, "state": "SK", "golden_view": True},
    "namchi": {"lat": 27.1670, "lng": 88.3652, "elevation_m": 1315, "state": "SK", "golden_view": True},
    "lachung": {"lat": 27.6891, "lng": 88.7430, "elevation_m": 2700, "state": "SK", "golden_view": True},
    "lachen": {"lat": 27.7167, "lng": 88.5577, "elevation_m": 2750, "state": "SK", "golden_view": True},
    "tsomgo": {"lat": 27.3747, "lng": 88.7628, "elevation_m": 3753, "state": "SK", "golden_view": True},
    "zuluk": {"lat": 27.2519, "lng": 88.8153, "elevation_m": 2865, "state": "SK", "golden_view": True},
    "ravangla": {"lat": 27.3067, "lng": 88.3640, "elevation_m": 2100, "state": "SK", "golden_view": True},
    "yuksom": {"lat": 27.3712, "lng": 88.2217, "elevation_m": 1780, "state": "SK", "golden_view": True},
    "singtam": {"lat": 27.2345, "lng": 88.4987, "elevation_m": 450, "state": "SK", "golden_view": False},
    "rangpo": {"lat": 27.1756, "lng": 88.5318, "elevation_m": 350, "state": "SK", "golden_view": False},
    "melli": {"lat": 27.0920, "lng": 88.4580, "elevation_m": 260, "state": "SK", "golden_view": False},
    "sikkim": {"lat": 27.3314, "lng": 88.6138, "elevation_m": 1650, "state": "SK", "golden_view": True},
}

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


def _infer_state(place: str, region: str) -> str:
    combined = f"{place} {region}".lower()
    if any(tok in combined for tok in SIKKIM_PLACE_TOKENS):
        return "SK"
    return "WB"


def _resolve_meta(
    place: str,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> Dict[str, Any]:
    clean = (place or "Darjeeling").strip() or "Darjeeling"
    key = clean.lower()

    hub_match: Optional[Dict[str, Any]] = HUB_META.get(key)
    if not hub_match:
        for k, meta in HUB_META.items():
            if k in key:
                hub_match = meta
                break

    resolved = resolve_location(clean, lat, lng)
    use_lat = float(resolved["lat"])
    use_lng = float(resolved["lng"])
    elev = hub_match["elevation_m"] if hub_match else int(resolved.get("elevation_m") or 200)
    state = hub_match["state"] if hub_match else _infer_state(clean, str(resolved.get("region") or ""))
    golden_view = bool(hub_match["golden_view"]) if hub_match else (elev >= 1200)

    return {
        "name": resolved.get("name") or clean,
        "lat": use_lat,
        "lng": use_lng,
        "elevation_m": elev,
        "state": state,
        "golden_view": golden_view,
        "region": str(resolved.get("region") or "North Bengal"),
    }


def _weather_code_label(code: int) -> str:
    if code == 0:
        return "Clear Sky"
    if code in (1, 2, 3):
        return "Partly Cloudy"
    if code in (45, 48):
        return "Hill Fog / Mist"
    if code in (51, 53, 55, 61, 63, 65, 80, 81, 82):
        return "Rain / Showers"
    if code in (71, 73, 75, 85, 86):
        return "High-Altitude Snow"
    if code >= 95:
        return "Thunderstorm Advisory"
    return "Variable Hill Weather"


def get_weather_and_packing(
    destination: str = "Darjeeling",
    days: int = 3,
    age_group: str = "Youth",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> Dict[str, Any]:
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    meta = _resolve_meta(clean_dest, lat=lat, lng=lng)
    use_lat, use_lng, elev = meta["lat"], meta["lng"], meta["elevation_m"]
    safe_days = max(1, int(days))

    source = "elevation-model-fallback"
    temp_c = round(max(4.0, 24.0 - (elev / 160.0)), 1)
    min_c = round(max(1.0, temp_c - 6.0), 1)
    max_c = round(temp_c + 4.5, 1)
    rain_prob = 35
    wind_kmh = 12.0
    condition = "Crisp Hill Breeze"

    url = (
        f"https://api.open-meteo.com/v1/forecast?latitude={use_lat}&longitude={use_lng}"
        "&current=temperature_2m,precipitation,wind_speed_10m,weather_code"
        "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max"
        "&timezone=auto&forecast_days=3"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "PothikTravelCompanion/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        cur = data.get("current", {})
        daily = data.get("daily", {})
        if cur.get("temperature_2m") is not None:
            temp_c = round(float(cur["temperature_2m"]), 1)
            wind_kmh = round(float(cur.get("wind_speed_10m") or 10.0), 1)
            condition = _weather_code_label(int(cur.get("weather_code") or 0))
            if daily.get("temperature_2m_min"):
                min_c = round(float(daily["temperature_2m_min"][0]), 1)
            if daily.get("temperature_2m_max"):
                max_c = round(float(daily["temperature_2m_max"][0]), 1)
            if daily.get("precipitation_probability_max"):
                rain_prob = int(round(float(daily["precipitation_probability_max"][0] or 0)))
            source = "open-meteo-live"
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        pass

    packing_tips: List[str] = []
    if min_c <= 10 or elev >= 1400:
        packing_tips.append(f"Carry thermal base layers, windproof outer shell, and warm socks (lows near {min_c} C at {elev} m).")
    else:
        packing_tips.append(f"Breathable cotton layers plus a light evening jacket (range {min_c} C to {max_c} C).")

    if rain_prob >= 40 or "Rain" in condition or "Fog" in condition:
        packing_tips.append(f"High moisture/mist window ({rain_prob}% rain chance): pack rain poncho, quick-dry shoes, and zip-locks for phones.")
    else:
        packing_tips.append("Carry high-UV sunglasses, SPF 30+ sunscreen, and lip balm for clear mountain daylight.")

    cash_buffer_inr = 1500 if elev >= 1500 else 1000
    packing_tips.append(f"Keep at least INR {cash_buffer_inr} per traveler in small-denomination cash for weak-UPI hill stretches.")
    if "senior" in (age_group or "").lower():
        packing_tips.append("Include 2 extra days of regular prescriptions, insulated warm-water flask, and anti-slip walking footwear.")

    golden_window = {
        "has_kanchenjunga_view": bool(meta.get("golden_view")),
        "best_hours": "5:15 AM - 7:30 AM" if meta.get("golden_view") else "6:30 AM - 9:30 AM",
        "visibility_outlook": "High Clarity" if rain_prob < 30 else ("Intermittent Mist" if rain_prob < 60 else "Cloud Cover Likely"),
        "tip": (
            f"Reach ridge viewpoints in {clean_dest} before sunrise; valley clouds usually rise after 9:30 AM."
            if meta.get("golden_view")
            else f"Early morning starts in {clean_dest} offer the quietest forest/tea-garden lighting and zero traffic."
        ),
    }

    return {
        "destination": clean_dest,
        "elevation_m": elev,
        "days": safe_days,
        "source": source,
        "current_temp_c": temp_c,
        "min_temp_c": min_c,
        "max_temp_c": max_c,
        "rain_probability_pct": rain_prob,
        "wind_kmh": wind_kmh,
        "condition": condition,
        "recommended_cash_buffer_inr": cash_buffer_inr,
        "packing_tips": packing_tips,
        "golden_window": golden_window,
    }


def _load_seed_stays_and_dining(destination: str) -> List[Dict[str, Any]]:
    dest_lower = destination.lower()
    found: List[Dict[str, Any]] = []
    if SEED_PATH.exists():
        try:
            raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
            matched_ids = set()
            for d in raw.get("destinations", []):
                dname = str(d.get("destination_name") or d.get("name") or "").lower()
                did = str(d.get("id") or "").lower()
                if dname and (dest_lower in dname or dname in dest_lower):
                    if did:
                        matched_ids.add(did)
                    for key in ("stays", "hotels", "stays_and_dining", "accommodations"):
                        for item in d.get(key, []) or []:
                            if isinstance(item, dict):
                                found.append({
                                    "name": str(item.get("name") or f"{destination} Stay"),
                                    "stay_inr": int(item.get("price_per_night_inr") or item.get("avg_stay_inr") or item.get("per_night_inr") or 1800),
                                    "meal_inr": int(item.get("avg_meal_inr") or item.get("meal_price_inr") or 240),
                                    "diet_tags": item.get("diet_tags") or ["Veg", "Non-Veg", "Local"],
                                    "has_stay_and_dine": bool(item.get("has_stay_and_dine", True)),
                                    "note": str(item.get("note") or item.get("specialty") or "Regional listing."),
                                })

            for item in raw.get("stays_and_dining", []) or []:
                if not isinstance(item, dict):
                    continue
                ref_id = str(item.get("destination_id") or "").lower()
                if (ref_id and ref_id in matched_ids) or (ref_id and (ref_id in dest_lower or dest_lower in ref_id)):
                    stay_price = int(item.get("avg_stay_inr") or 0)
                    meal_price = int(item.get("avg_meal_inr") or 240)
                    cat = str(item.get("category") or "both").lower()
                    has_combo = bool(item.get("has_stay_and_dine"))
                    note = (
                        "Combined stay and in-house dining option."
                        if has_combo
                        else ("Local specialty dining stop." if cat == "restaurant" else "Regional stay listing.")
                    )
                    found.append({
                        "name": str(item.get("name") or f"{destination} Stay"),
                        "stay_inr": stay_price,
                        "meal_inr": meal_price,
                        "diet_tags": item.get("diet_tags") or ["Veg", "Non-Veg", "Local"],
                        "has_stay_and_dine": has_combo,
                        "lat": item.get("lat"),
                        "lng": item.get("lng"),
                        "note": note,
                    })
        except Exception:
            pass

    if len(found) < 2:
        tier_rate = _destination_room_rate(destination)
        found.extend([
            {
                "name": f"{destination} Pinewood Heritage Homestay",
                "stay_inr": int(round(tier_rate * 0.78)),
                "meal_inr": 230,
                "diet_tags": ["Veg", "Local"],
                "has_stay_and_dine": True,
                "note": "Home-cooked regional veg thali and hot momos on site; budget friendly.",
            },
            {
                "name": f"{destination} Valley View Lodge & Kitchen",
                "stay_inr": tier_rate,
                "meal_inr": 320,
                "diet_tags": ["Veg", "Non-Veg", "Local"],
                "has_stay_and_dine": True,
                "note": "In-house kitchen serving thukpa, local mains, and early breakfast.",
            },
            {
                "name": f"{destination} Central Hill Inn",
                "stay_inr": int(round(tier_rate * 0.62)),
                "meal_inr": 190,
                "diet_tags": ["Veg", "Non-Veg"],
                "has_stay_and_dine": False,
                "note": "Clean private rooms near local bazaar eateries.",
            },
        ])
    return found


def _build_live_stays_and_dining(
    destination: str,
    live_stays: List[Dict[str, Any]],
    live_cafes: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    tier_rate = _destination_room_rate(destination)
    places: List[Dict[str, Any]] = []
    seen: set[str] = set()

    for idx, st in enumerate(live_stays):
        name = str(st.get("name") or "").strip()
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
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
        places.append({
            "name": name,
            "stay_inr": rate,
            "meal_inr": 260 if rate <= 2200 else 340,
            "diet_tags": diet_tags,
            "has_stay_and_dine": has_dine,
            "lat": st.get("lat"),
            "lng": st.get("lng"),
            "distance_km": st.get("distance_km"),
            "note": f"{p_type}{loc_part}, {st.get('distance_km', 0)} km from {destination} center.",
        })

    for cafe in live_cafes:
        name = str(cafe.get("name") or "").strip()
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        c_type = str(cafe.get("type") or "Cafe")
        cuisine = str(cafe.get("cuisine") or "").strip()
        loc_part = f" in {cafe['locality']}" if cafe.get("locality") else ""
        c_lower = f"{name} {cuisine}".lower()
        if "veg" in c_lower and "non" not in c_lower:
            diet_tags = ["Veg", "Local"]
        else:
            diet_tags = ["Veg", "Non-Veg", "Local"]
        places.append({
            "name": name,
            "stay_inr": 0,
            "meal_inr": 220 if "cafe" in c_type.lower() or "fast" in c_type.lower() else 290,
            "diet_tags": diet_tags,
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

    if len(places) < 2:
        for seed_item in _load_seed_stays_and_dining(destination):
            s_name = str(seed_item.get("name") or "").strip()
            if s_name and s_name.lower() not in seen:
                seen.add(s_name.lower())
                places.append(seed_item)

    return places


def _load_seed_enroute_pins(destination: str) -> Optional[List[Dict[str, Any]]]:
    if not SEED_PATH.exists():
        return None
    dest_lower = destination.lower()
    try:
        raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
        for corridor in raw.get("corridors", []):
            c_dest = str(corridor.get("destination") or "").lower()
            if c_dest and (c_dest in dest_lower or dest_lower in c_dest):
                stops = corridor.get("en_route_stops", [])
                pins = []
                for st in stops:
                    if st.get("lat") is not None and st.get("lng") is not None:
                        pins.append({
                            "name": str(st.get("name") or "En-Route Stop"),
                            "type": str(st.get("stop_type") or "Viewpoint"),
                            "lat": float(st["lat"]),
                            "lng": float(st["lng"]),
                            "note": str(st.get("note") or ""),
                        })
                if pins:
                    return pins
    except Exception:
        pass
    return None


def get_itinerary_logistics(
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
) -> Dict[str, Any]:
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    safe_days = max(1, min(10, int(days)))
    safe_pax = max(1, int(travelers or 2))

    origin_meta = _resolve_meta(clean_origin, lat=origin_lat, lng=origin_lng)
    dest_meta = _resolve_meta(clean_dest, lat=dest_lat, lng=dest_lng)

    mid_lat = round((origin_meta["lat"] + dest_meta["lat"]) / 2.0, 5)
    mid_lng = round((origin_meta["lng"] + dest_meta["lng"]) / 2.0, 5)

    with ThreadPoolExecutor(max_workers=3) as pool:
        stays_fut = pool.submit(fetch_live_pois, dest_meta["lat"], dest_meta["lng"], "stays", 6000, 6)
        cafes_fut = pool.submit(fetch_live_pois, dest_meta["lat"], dest_meta["lng"], "cafes", 5000, 4)
        stops_fut = pool.submit(fetch_live_pois, mid_lat, mid_lng, "stops", 9000, 5)
        live_stays = stays_fut.result()
        live_cafes = cafes_fut.result()
        live_stops = stops_fut.result()

    # WB / SK border taxi handoff detection
    crosses_wb_sk = origin_meta["state"] != dest_meta["state"]
    wb_sk_alert = {
        "active": crosses_wb_sk,
        "title": "State Taxi Union (WB / SK) Border Handoff Alert",
        "message": (
            f"Crossing between {origin_meta['state']} ({clean_origin}) and {dest_meta['state']} ({clean_dest}). "
            "West Bengal-registered cabs generally drop at Rangpo/Melli or require an SK-plated local vehicle for Sikkim sightseeing circuits."
        )
        if crosses_wb_sk
        else "Intra-state corridor: no interstate WB/SK taxi union switch required.",
    }

    # NJP / Bagdogra return traffic buffer alert
    origin_lower = clean_origin.lower()
    needs_return_buffer = any(k in origin_lower for k in ("siliguri", "bagdogra", "njp")) and dest_meta["elevation_m"] >= 600
    buffer_mins = 90 if dest_meta["elevation_m"] >= 1600 else 60
    return_buffer_alert = {
        "active": needs_return_buffer,
        "recommended_buffer_min": buffer_mins if needs_return_buffer else 30,
        "title": "NJP / Bagdogra Return Buffer Advisory",
        "message": (
            f"Add a {buffer_mins}-minute hill-descent buffer when returning from {clean_dest} to {clean_origin} (NJP / Bagdogra) "
            "to absorb railway crossings, hill congestion, and afternoon mist."
        )
        if needs_return_buffer
        else f"Standard 30-minute departure margin is sufficient for {clean_dest} to {clean_origin}.",
    }

    # Live named places to enrich itinerary stops
    cafe_name = live_cafes[0]["name"] if live_cafes else f"{clean_dest} local kitchen"
    mid_stop_name = live_stops[0]["name"] if live_stops else "scenic en-route viewpoint & tea break"

    day_plans: List[Dict[str, Any]] = []
    if safe_days == 1:
        day_plans.append({
            "day": 1,
            "title": f"Same-Day Express Loop: {clean_origin} to {clean_dest}",
            "best_hours": "6:00 AM - 5:30 PM",
            "rush_level": "Moderate",
            "stops": [
                f"Depart {clean_origin} by 6:00 AM for clear corridor transit ({safe_pax} pax)",
                f"En-route pause near {mid_stop_name}",
                f"Explore {clean_dest} center, stop at {cafe_name}, and begin return before 4:30 PM",
            ],
        })
    else:
        for d_idx in range(1, safe_days + 1):
            if d_idx == 1:
                day_plans.append({
                    "day": d_idx,
                    "title": f"Transit & Arrival ({clean_origin} -> {clean_dest})",
                    "best_hours": "6:30 AM - 4:30 PM",
                    "rush_level": "Moderate",
                    "stops": [
                        f"Early pickup from {clean_origin} before peak corridor traffic",
                        f"Mid-corridor break at {mid_stop_name}",
                        f"Check-in at {clean_dest} and relaxed evening stroll near {cafe_name}",
                    ],
                })
            elif d_idx == safe_days:
                day_plans.append({
                    "day": d_idx,
                    "title": f"Morning Views & Buffer-Protected Return to {clean_origin}",
                    "best_hours": "5:30 AM - 3:30 PM",
                    "rush_level": "Low",
                    "stops": [
                        f"Early morning walk and local market stop in {clean_dest}",
                        f"Checkout by 10:30 AM with +{buffer_mins} min descent margin",
                        f"Safe arrival back at {clean_origin} hub",
                    ],
                })
            else:
                alt_stop = live_stops[min(d_idx - 1, len(live_stops) - 1)]["name"] if live_stops else f"{clean_dest} main ridge viewpoint"
                alt_cafe = live_cafes[min(d_idx - 1, len(live_cafes) - 1)]["name"] if live_cafes else f"{clean_dest} neighborhood eatery"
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

    raw_places = _build_live_stays_and_dining(clean_dest, live_stays, live_cafes)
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
                "within_budget": p["stay_inr"] <= max_nightly,
            })
    if not matched_places:
        combo_fallback = [p for p in raw_places if (not stay_and_dine_only) or bool(p.get("has_stay_and_dine"))]
        base_fallback = combo_fallback if combo_fallback else raw_places
        matched_places = [{**p, "within_budget": p["stay_inr"] <= max_nightly} for p in base_fallback]

    # Corridor en-route pins
    dist_from_siliguri = haversine_km(origin_meta["lat"], origin_meta["lng"], 26.7271, 88.3953)
    is_foothill_origin = (
        any(k in origin_lower for k in ("siliguri", "bagdogra", "njp", "matigara", "sukna"))
        or dist_from_siliguri <= 35.0
    )

    enroute_pins: List[Dict[str, Any]] = []
    seen_pins: set[str] = set()

    if is_foothill_origin:
        seed_pins = _load_seed_enroute_pins(clean_dest)
        if not seed_pins:
            dest_key = clean_dest.lower()
            for k, pins in ENROUTE_PINS_BY_DEST.items():
                if k in dest_key:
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
            {"name": f"{clean_origin} Departure Gateway", "type": "Transit Hub", "lat": origin_meta["lat"], "lng": origin_meta["lng"], "note": "Fuel & cash checkpoint before departure."},
            {"name": "Mid-Corridor Tea & View Halt", "type": "Viewpoint", "lat": mid_lat, "lng": mid_lng, "note": "Recommended 20-minute stretch and tea break."},
            {"name": f"{clean_dest} Central Hub", "type": "Destination", "lat": dest_meta["lat"], "lng": dest_meta["lng"], "note": "Main local hub and stay cluster."},
        ]

    return {
        "origin": clean_origin,
        "destination": clean_dest,
        "days": safe_days,
        "origin_resolved": {
            "name": origin_meta["name"],
            "lat": origin_meta["lat"],
            "lng": origin_meta["lng"],
            "state": origin_meta["state"],
        },
        "destination_resolved": {
            "name": dest_meta["name"],
            "lat": dest_meta["lat"],
            "lng": dest_meta["lng"],
            "state": dest_meta["state"],
        },
        "wb_sk_alert": wb_sk_alert,
        "return_buffer_alert": return_buffer_alert,
        "day_plans": day_plans,
        "stays_and_dining": matched_places[:6],
        "enroute_pins": enroute_pins[:6],
    }


build_itinerary_details = get_itinerary_logistics


def _pdf_safe(text: Any) -> str:
    """Normalize symbols for standard Helvetica PDF fonts without missing glyphs."""
    if text is None:
        return ""
    s = str(text)
    replacements = {
        "\u20b9": "INR ",
        "\u20ac": "EUR ",
        "\u00a3": "GBP ",
        "\u00a5": "JPY ",
        "\u00b7": " | ",
        "\u2022": " - ",
        "\u2014": "-",
        "\u2013": "-",
        "\u2212": "-",
        "\u2192": " -> ",
        "\u21d2": " -> ",
        "\u2190": " <- ",
        "\u00b0C": " C",
        "\u00b0c": " C",
        "\u00b0": " deg",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2026": "...",
        "\u00a0": " ",
    }
    for old, new in replacements.items():
        s = s.replace(old, new)
    s = s.encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"\s{2,}", " ", s)
    return s.strip()


def _fmt_pdf_money(
    inr_amount: Any,
    display_currency: str = "INR",
    display_rate: float = 1.0,
) -> str:
    if inr_amount is None or inr_amount == "":
        return "N/A"
    try:
        val = float(inr_amount)
    except (TypeError, ValueError):
        return _pdf_safe(inr_amount) or "N/A"
    inr_int = int(round(val))
    base_str = f"INR {inr_int:,}"
    cur = _pdf_safe(display_currency or "INR").upper() or "INR"
    try:
        rate = float(display_rate or 1.0)
    except (TypeError, ValueError):
        rate = 1.0
    if cur != "INR" and rate > 0:
        conv = val * rate
        if conv >= 10:
            conv_str = f"{int(round(conv)):,}"
        else:
            conv_str = f"{round(conv, 1)}"
        return f"{base_str} (~{cur} {conv_str})"
    return base_str


def build_trip_pass_pdf(payload: Dict[str, Any]) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        rightMargin=15 * mm,
        leftMargin=15 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
    )
    styles = getSampleStyleSheet()
    pine = colors.HexColor("#162A2C")
    gold = colors.HexColor("#C87D1E")
    forest = colors.HexColor("#1F5E3B")
    crimson = colors.HexColor("#B83227")
    ivory = colors.HexColor("#FAF8F3")
    paper = colors.HexColor("#F2EDE3")
    muted = colors.HexColor("#4B5F61")

    banner_kicker_style = ParagraphStyle(
        "PothikBannerKicker", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=8.5, textColor=gold, spaceAfter=2
    )
    banner_title_style = ParagraphStyle(
        "PothikBannerTitle", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=17, leading=21, textColor=ivory, spaceAfter=3
    )
    banner_meta_style = ParagraphStyle(
        "PothikBannerMeta", parent=styles["Normal"], fontName="Helvetica", fontSize=9, leading=13, textColor=colors.HexColor("#E6E1D6")
    )
    h2_style = ParagraphStyle(
        "PothikH2", parent=styles["Heading2"], fontName="Helvetica-Bold", textColor=forest, fontSize=11.5, spaceBefore=9, spaceAfter=4, keepWithNext=True
    )
    body_style = ParagraphStyle(
        "PothikBody", parent=styles["Normal"], fontName="Helvetica", textColor=pine, fontSize=9, leading=13, spaceAfter=3
    )
    small_muted_style = ParagraphStyle(
        "PothikSmallMuted", parent=styles["Normal"], fontName="Helvetica", textColor=muted, fontSize=8.2, leading=11.5, spaceAfter=3
    )
    alert_style = ParagraphStyle(
        "PothikAlert", parent=styles["Normal"], fontName="Helvetica", textColor=crimson, fontSize=9, leading=12.5, spaceAfter=3
    )
    replan_title_style = ParagraphStyle(
        "PothikReplanTitle", parent=styles["Normal"], fontName="Helvetica-Bold", textColor=gold, fontSize=10, leading=13, spaceAfter=3
    )

    destination = _pdf_safe(payload.get("destination") or "Darjeeling")
    origin = _pdf_safe(payload.get("origin") or "Siliguri")
    days = max(1, int(payload.get("days") or 3))
    room_code = _pdf_safe(payload.get("room_code") or "LOCAL-DRAFT") or "LOCAL-DRAFT"
    members = payload.get("members") or []
    travelers = max(1, int(payload.get("travelers") or len(members) or 1))
    display_currency = _pdf_safe(payload.get("display_currency") or "INR") or "INR"
    try:
        display_rate = float(payload.get("display_rate") or 1.0)
    except (TypeError, ValueError):
        display_rate = 1.0
    ist_now = datetime.now(timezone(timedelta(hours=5, minutes=30))).strftime("%d %b %Y, %I:%M %p IST")

    routes = payload.get("routes") or []
    live_days = payload.get("days_plan") or payload.get("day_plans") or []
    stays_list = payload.get("stays") or payload.get("stays_and_dining") or []
    permits = payload.get("permits") or []
    raw_packing = payload.get("packing_items") or payload.get("checklist") or []
    weather = payload.get("weather") or {}
    budget_summary = payload.get("budget_summary") or payload.get("budget") or {}
    replan_summary = payload.get("replan_summary") or None
    meetup_summary = payload.get("meetup_summary") or None
    enroute_stops = payload.get("enroute_stops") or []
    expenses_total_inr = payload.get("expenses_total_inr")
    settlements = payload.get("settlements") or []

    # 1. Header Band
    header_content = [
        [Paragraph("POTHIK - REGIONAL TRIP PASS", banner_kicker_style)],
        [Paragraph(xml_escape(f"{origin} -> {destination}"), banner_title_style)],
        [
            Paragraph(
                xml_escape(
                    f"{days} {'Day' if days == 1 else 'Days'} | {travelers} {'Traveler' if travelers == 1 else 'Travelers'} | "
                    f"Room: {room_code} | Currency: {display_currency} | Generated: {ist_now}"
                ),
                banner_meta_style,
            )
        ],
    ]
    header_tbl = Table(header_content, colWidths=[180 * mm])
    header_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), pine),
        ("LINEBELOW", (0, -1), (-1, -1), 2.5, gold),
        ("LEFTPADDING", (0, 0), (-1, -1), 11),
        ("RIGHTPADDING", (0, 0), (-1, -1), 11),
        ("TOPPADDING", (0, 0), (-1, 0), 9),
        ("TOPPADDING", (0, 1), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -2), 2),
        ("BOTTOMPADDING", (0, -1), (-1, -1), 9),
    ]))

    story: List[Any] = [header_tbl, Spacer(1, 4 * mm)]

    if members:
        crew_labels: List[str] = []
        for m in members:
            if isinstance(m, dict):
                m_name = _pdf_safe(m.get("name") or "Traveler")
                m_orig = _pdf_safe(m.get("origin") or "")
                crew_labels.append(f"{m_name} ({m_orig})" if m_orig else m_name)
            else:
                m_str = _pdf_safe(m)
                if m_str:
                    crew_labels.append(m_str)
        if crew_labels:
            story.append(Paragraph(f"<b>Crew Roster:</b> {xml_escape(', '.join(crew_labels))}", body_style))

    # 2. Active Road Corridor & En-Route Stoppages
    active_route_name = _pdf_safe(payload.get("route_name") or "")
    active_route_km = payload.get("route_distance_km")
    active_route_min = payload.get("route_duration_min")
    active_route_risk = _pdf_safe(payload.get("route_risk") or "")

    if not active_route_name and routes:
        rec_rt = next((r for r in routes if not r.get("blocked") and r.get("is_recommended")), None) or next(
            (r for r in routes if not r.get("blocked")), routes[0]
        )
        if isinstance(rec_rt, dict):
            active_route_name = _pdf_safe(rec_rt.get("name") or "")
            active_route_km = active_route_km if active_route_km is not None else rec_rt.get("distance_km")
            active_route_min = active_route_min if active_route_min is not None else rec_rt.get("duration_min")
            active_route_risk = active_route_risk or _pdf_safe(rec_rt.get("landslide_risk") or "Moderate")

    if active_route_name or routes or enroute_stops:
        story.append(Paragraph("Active Road Corridor &amp; En-Route Stoppages", h2_style))
        if active_route_name:
            dist_part = f"{active_route_km} km" if active_route_km is not None else "Distance synced"
            dur_part = f"~{active_route_min} min" if active_route_min is not None else "Hill timing"
            risk_part = active_route_risk or "Moderate"
            story.append(
                Paragraph(
                    f"<b>Selected Corridor:</b> {xml_escape(active_route_name)} "
                    f"({xml_escape(dist_part)} | {xml_escape(dur_part)} | Risk: {xml_escape(risk_part)})",
                    body_style,
                )
            )

        if routes:
            r_rows = [["Corridor", "Distance / ETA", "Risk", "Status"]]
            for r in routes[:3]:
                if not isinstance(r, dict):
                    continue
                status = "BLOCKED" if r.get("blocked") else ("RECOMMENDED" if r.get("is_recommended") else "OPEN ALT")
                r_rows.append([
                    _pdf_safe(r.get("name") or "Corridor")[:46],
                    f"{r.get('distance_km', '?')} km / ~{r.get('duration_min', '?')}m",
                    _pdf_safe(r.get("landslide_risk") or "Moderate"),
                    status,
                ])
            if len(r_rows) > 1:
                rt = Table(r_rows, colWidths=[84 * mm, 38 * mm, 29 * mm, 29 * mm], repeatRows=1)
                rt.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), pine),
                    ("TEXTCOLOR", (0, 0), (-1, 0), ivory),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.2),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#D2CDC2")),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, paper]),
                    ("PADDING", (0, 0), (-1, -1), 4.5),
                ]))
                story.append(rt)
                story.append(Spacer(1, 2.5 * mm))

        if enroute_stops:
            stop_strs: List[str] = []
            for st in enroute_stops[:8]:
                if isinstance(st, dict):
                    s_name = _pdf_safe(st.get("name") or "")
                    s_type = _pdf_safe(st.get("type") or "")
                    if s_name:
                        stop_strs.append(f"{s_name} ({s_type})" if s_type else s_name)
                else:
                    s_str = _pdf_safe(st)
                    if s_str:
                        stop_strs.append(s_str)
            if stop_strs:
                story.append(
                    Paragraph(f"<b>En-Route Stoppages:</b> {xml_escape(' | '.join(stop_strs))}", body_style)
                )

    # 3. Mid-Trip Adaptation Banner
    if isinstance(replan_summary, dict) and (
        replan_summary.get("summary") or replan_summary.get("applied_changes") or replan_summary.get("disruption")
    ):
        disr_label = _pdf_safe(replan_summary.get("disruption") or replan_summary.get("disruption_type") or "Live Adaptation")
        replan_rows: List[List[Any]] = [
            [Paragraph(xml_escape(f"MID-TRIP ADAPTATION ACTIVE: {disr_label}"), replan_title_style)]
        ]
        if replan_summary.get("summary"):
            replan_rows.append([Paragraph(xml_escape(_pdf_safe(replan_summary["summary"])), body_style)])
        changes = replan_summary.get("applied_changes") or []
        if changes:
            bullets = "<br/>".join(f"- {xml_escape(_pdf_safe(ch))}" for ch in changes[:6] if _pdf_safe(ch))
            if bullets:
                replan_rows.append([Paragraph(bullets, body_style)])
        custom_note = _pdf_safe(replan_summary.get("custom_note_applied") or "")
        if custom_note:
            replan_rows.append([
                Paragraph(f"<b>Custom Request Applied:</b> {xml_escape(custom_note)}", body_style)
            ])
        replan_tbl = Table(replan_rows, colWidths=[180 * mm])
        replan_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), paper),
            ("BOX", (0, 0), (-1, -1), 1.0, gold),
            ("LEFTPADDING", (0, 0), (-1, -1), 9),
            ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ("TOPPADDING", (0, 0), (-1, 0), 7),
            ("BOTTOMPADDING", (0, -1), (-1, -1), 7),
            ("TOPPADDING", (0, 1), (-1, -1), 2),
            ("BOTTOMPADDING", (0, 0), (-1, -2), 2),
        ]))
        story.append(Spacer(1, 2.5 * mm))
        story.append(KeepTogether(replan_tbl))
        story.append(Spacer(1, 2 * mm))

    # 4. Day-by-Day Itinerary
    if live_days:
        story.append(Paragraph("Day-by-Day Itinerary", h2_style))
        for dp in live_days:
            if not isinstance(dp, dict):
                continue
            day_num = _pdf_safe(dp.get("day", ""))
            day_title = _pdf_safe(dp.get("title", ""))
            best_hrs = _pdf_safe(dp.get("best_hours", ""))
            rush = _pdf_safe(dp.get("rush_level", ""))
            adapted_tag = " [ADAPTED]" if dp.get("adapted") else ""
            meta_bits = [b for b in [best_hrs, f"Rush: {rush}" if rush else ""] if b]
            meta_suffix = f" ({' | '.join(meta_bits)})" if meta_bits else ""
            day_block: List[Any] = [
                Paragraph(
                    f"<b>Day {xml_escape(day_num)}: {xml_escape(day_title)}{adapted_tag}</b>"
                    f"{xml_escape(meta_suffix)}",
                    body_style,
                )
            ]
            stops_list = dp.get("stops") or dp.get("activities") or []
            for st in stops_list:
                st_clean = _pdf_safe(st)
                if st_clean:
                    day_block.append(Paragraph(f"  - {xml_escape(st_clean)}", body_style))
            advisory = _pdf_safe(dp.get("advisory") or "")
            if advisory:
                day_block.append(Paragraph(f"<i>Advisory: {xml_escape(advisory)}</i>", small_muted_style))
            day_block.append(Spacer(1, 1.5 * mm))
            story.append(KeepTogether(day_block))

    # 5. Budget & Group Split Summary
    total_inr = budget_summary.get("total_inr")
    if total_inr is None:
        total_inr = budget_summary.get("total_trip_inr")
    per_person_inr = budget_summary.get("per_person_inr")
    tier_label = _pdf_safe(budget_summary.get("tier_label") or "")
    vehicle_rec = _pdf_safe(budget_summary.get("vehicle_recommendation") or "Hill-Appropriate Cab")
    rooms_needed = budget_summary.get("rooms_needed")
    breakdown = budget_summary.get("breakdown") if isinstance(budget_summary.get("breakdown"), dict) else {}

    if budget_summary or expenses_total_inr is not None or settlements:
        story.append(Paragraph("Budget &amp; Group Split Summary", h2_style))
        b_rows: List[List[str]] = [["Item", f"Amount ({display_currency})"]]
        if tier_label:
            b_rows.append(["Plan Tier", tier_label])
        if total_inr is not None:
            b_rows.append(["Estimated Group Total", _fmt_pdf_money(total_inr, display_currency, display_rate)])
        if per_person_inr is not None:
            b_rows.append([f"Per-Person Share ({travelers} pax)", _fmt_pdf_money(per_person_inr, display_currency, display_rate)])
        if rooms_needed:
            b_rows.append(["Rooms / Vehicle Fit", f"{rooms_needed} room(s) | {vehicle_rec}"])
        elif vehicle_rec:
            b_rows.append(["Vehicle Tier", vehicle_rec])

        breakdown_labels = [
            ("transport", "Transport (Cabs & Sightseeing)"),
            ("stay", "Stays & Homestays"),
            ("accommodation", "Stays & Homestays"),
            ("food", "Food & Tea Halts"),
            ("activities", "Tickets & Permits"),
            ("buffer", "Cash Buffer & Extras"),
        ]
        seen_bd: set[str] = set()
        for key, label in breakdown_labels:
            if key in breakdown and breakdown[key] is not None and label not in seen_bd:
                seen_bd.add(label)
                b_rows.append([label, _fmt_pdf_money(breakdown[key], display_currency, display_rate)])

        if expenses_total_inr is not None:
            b_rows.append(["Logged Group Expenses", _fmt_pdf_money(expenses_total_inr, display_currency, display_rate)])

        if len(b_rows) > 1:
            bt = Table(b_rows, colWidths=[72 * mm, 108 * mm], repeatRows=1)
            bt.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), pine),
                ("TEXTCOLOR", (0, 0), (-1, 0), ivory),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#D2CDC2")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, paper]),
                ("PADDING", (0, 0), (-1, -1), 4.5),
            ]))
            story.append(bt)
            story.append(Spacer(1, 2 * mm))

        if settlements:
            settle_strs: List[str] = []
            for st_item in settlements:
                if isinstance(st_item, dict):
                    s_from = _pdf_safe(st_item.get("from") or "")
                    s_to = _pdf_safe(st_item.get("to") or "")
                    s_amt = _fmt_pdf_money(st_item.get("amount_inr"), display_currency, display_rate)
                    if s_from and s_to:
                        settle_strs.append(f"{s_from} pays {s_to}: {s_amt}")
                else:
                    s_txt = _pdf_safe(st_item)
                    if s_txt:
                        settle_strs.append(s_txt)
            if settle_strs:
                story.append(Paragraph(f"<b>Pending Settlements:</b> {xml_escape(' | '.join(settle_strs))}", body_style))

    # 6. Recommended Stays & Fair Meet-Up Point
    if stays_list or meetup_summary:
        story.append(Paragraph("Recommended Stays &amp; Fair Meet-Up Point", h2_style))
        if stays_list:
            s_rows = [["Place", f"Nightly / Meal ({display_currency})", "Type"]]
            for s in stays_list[:4]:
                if not isinstance(s, dict):
                    continue
                stay_val_num = int(s.get("stay_inr") or s.get("per_night_inr") or 0)
                meal_val_num = int(s.get("meal_inr") or 240)
                rate_str = (
                    f"{_fmt_pdf_money(stay_val_num, display_currency, display_rate)} / night"
                    if stay_val_num > 0
                    else f"{_fmt_pdf_money(meal_val_num, display_currency, display_rate)} / meal"
                )
                s_type = "Stay + Dine" if s.get("has_stay_and_dine") else ("Mountain Stay" if stay_val_num > 0 else "Local Dining")
                s_rows.append([
                    _pdf_safe(s.get("name") or "Local Listing")[:48],
                    rate_str,
                    s_type,
                ])
            if len(s_rows) > 1:
                st_table = Table(s_rows, colWidths=[82 * mm, 66 * mm, 32 * mm], repeatRows=1)
                st_table.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), pine),
                    ("TEXTCOLOR", (0, 0), (-1, 0), ivory),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.2),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#D2CDC2")),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, paper]),
                    ("PADDING", (0, 0), (-1, -1), 4.5),
                ]))
                story.append(st_table)
                story.append(Spacer(1, 2.5 * mm))

        if isinstance(meetup_summary, dict) and meetup_summary.get("name"):
            m_name = _pdf_safe(meetup_summary.get("name"))
            m_area = _pdf_safe(meetup_summary.get("area") or "")
            m_avg = meetup_summary.get("avg_eta_min")
            m_spread = meetup_summary.get("eta_spread_min")
            eta_txt = f" | Avg ETA {m_avg} min (Spread {m_spread} min)" if m_avg is not None else ""
            area_txt = f" ({m_area})" if m_area else ""
            story.append(
                Paragraph(
                    f"<b>Fair Meet-Up Rally Point:</b> {xml_escape(m_name)}{xml_escape(area_txt)}{xml_escape(eta_txt)}",
                    body_style,
                )
            )

    # 7. Weather, Permits, Packing Checklist & Regional Emergency Helplines
    if weather:
        story.append(Paragraph("Weather, Elevation &amp; Cash Readiness", h2_style))
        cash_buf = _fmt_pdf_money(weather.get("recommended_cash_buffer_inr", 1500), display_currency, display_rate)
        w_line = (
            f"Condition: {_pdf_safe(weather.get('condition', 'Hill Weather'))} | "
            f"Temp: {_pdf_safe(weather.get('min_temp_c', '?'))} C - {_pdf_safe(weather.get('max_temp_c', '?'))} C | "
            f"Rain Chance: {_pdf_safe(weather.get('rain_probability_pct', '?'))}% | "
            f"Elevation: {_pdf_safe(weather.get('elevation_m', '?'))} m | "
            f"Cash Buffer: {cash_buf}/pax"
        )
        story.append(Paragraph(xml_escape(w_line), body_style))
        for tip in weather.get("packing_tips", [])[:3]:
            t_clean = _pdf_safe(tip)
            if t_clean:
                story.append(Paragraph(f"  - {xml_escape(t_clean)}", body_style))

    if permits:
        story.append(Paragraph("Permits &amp; Checkpost Compliance", h2_style))
        for p in permits:
            if not isinstance(p, dict):
                continue
            p_title = _pdf_safe(p.get("title") or "Permit")
            p_req = _pdf_safe(p.get("requirement") or "")
            story.append(Paragraph(f"<b>{xml_escape(p_title)}:</b> {xml_escape(p_req)}", alert_style))

    if raw_packing:
        story.append(Paragraph("Packing Checklist", h2_style))
        seen_pack: set[str] = set()
        for item in raw_packing[:22]:
            if isinstance(item, dict):
                label = _pdf_safe(item.get("label") or "")
                cat = _pdf_safe(item.get("category") or "Gear")
                mark = "[X]" if item.get("checked") else "[ ]"
                line_html = f"{mark} <b>{xml_escape(cat)}:</b> {xml_escape(label)}"
                dedup_key = label.lower()
            else:
                label = _pdf_safe(item)
                line_html = f"[ ] {xml_escape(label)}"
                dedup_key = label.lower()
            if dedup_key and dedup_key not in seen_pack:
                seen_pack.add(dedup_key)
                story.append(Paragraph(line_html, body_style))

    story.append(Paragraph("Regional Emergency Helplines", h2_style))
    e_rows: List[List[str]] = [
        ["Service", "Number", "Region"],
        ["Emergency All-in-One", "112", "All India (WB & Sikkim)"],
        ["Tourist Helpline (24x7)", "1363", "National / Regional"],
        ["Ambulance / Medical Emergency", "108 / 102", "West Bengal & Sikkim"],
        ["Siliguri / Sikkim Hill Control", "0353-2662210 / 1070", "Siliguri & Sikkim State Control"],
    ]
    seen_nums = {"112", "1363", "108", "102", "1070", "0353-2662210"}
    for c in EMERGENCY_DIRECTORY:
        num = _pdf_safe(c.get("number") or "")
        if num and num not in seen_nums:
            seen_nums.add(num)
            e_rows.append([
                _pdf_safe(c.get("service") or ""),
                num,
                _pdf_safe(c.get("region") or ""),
            ])

    et = Table(e_rows, colWidths=[76 * mm, 42 * mm, 62 * mm], repeatRows=1)
    et.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), crimson),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.2),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#D2CDC2")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, paper]),
        ("PADDING", (0, 0), (-1, -1), 4.5),
    ]))
    story.append(KeepTogether([et, Spacer(1, 4 * mm), HRFlowable(width="100%", thickness=0.6, color=gold)]))
    story.append(Spacer(1, 2 * mm))
    story.append(
        Paragraph(
            "Offline-ready Regional Trip Pass prepared by Pothik - North Bengal, Dooars &amp; Sikkim Companion (Team CHRONEMICS').",
            small_muted_style,
        )
    )

    doc.build(story)
    return buf.getvalue()
