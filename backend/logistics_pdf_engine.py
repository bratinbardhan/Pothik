from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import io
import json
from pathlib import Path
from typing import Any, Dict, List, Optional
import urllib.error
import urllib.request
from xml.sax.saxutils import escape as xml_escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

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


def build_trip_pass_pdf(payload: Dict[str, Any]) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        rightMargin=16 * mm,
        leftMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )
    styles = getSampleStyleSheet()
    slate = colors.HexColor("#2A4356")
    crimson = colors.HexColor("#C0392B")
    cream = colors.HexColor("#FDFBF7")

    title_style = ParagraphStyle("PothikTitle", parent=styles["Heading1"], textColor=slate, fontSize=18, spaceAfter=4)
    sub_style = ParagraphStyle("PothikSub", parent=styles["Normal"], textColor=colors.HexColor("#4F6475"), fontSize=9.5, spaceAfter=10)
    h2_style = ParagraphStyle("PothikH2", parent=styles["Heading2"], textColor=slate, fontSize=12, spaceBefore=10, spaceAfter=5)
    body_style = ParagraphStyle("PothikBody", parent=styles["Normal"], textColor=slate, fontSize=9.5, leading=13, spaceAfter=4)
    alert_style = ParagraphStyle("PothikAlert", parent=styles["Normal"], textColor=crimson, fontSize=9.5, leading=13, spaceAfter=4)

    destination = str(payload.get("destination") or "Darjeeling")
    origin = str(payload.get("origin") or "Siliguri")
    days = int(payload.get("days") or 3)
    room_code = str(payload.get("room_code") or "LOCAL-DRAFT")
    members = payload.get("members") or []
    routes = payload.get("routes") or []
    day_plans = payload.get("day_plans") or []
    stays_and_dining = payload.get("stays_and_dining") or []
    permits = payload.get("permits") or []
    checklist = payload.get("checklist") or []
    weather = payload.get("weather") or {}
    budget = payload.get("budget") or {}

    story: List[Any] = [
        Paragraph(f"Pothik Offline Trip Pass: {xml_escape(destination)}", title_style),
        Paragraph(
            xml_escape(
                f"Room Code: {room_code} | Origin: {origin} | Duration: {days} Days | Crew: {len(members) or 1} Travelers | Team CHRONEMICS'"
            ),
            sub_style,
        ),
    ]

    if members:
        crew_str = ", ".join(f"{m.get('name', 'Traveler')} ({m.get('origin', origin)})" for m in members if isinstance(m, dict))
        story.append(Paragraph(f"<b>Crew Roster:</b> {xml_escape(crew_str)}", body_style))

    if budget:
        story.append(Paragraph("Budget Overview", h2_style))
        b_rows = [
            ["Metric", "Value (INR)"],
            ["Total Group Estimate", f"INR {budget.get('total_trip_inr', 'N/A')}"],
            ["Per-Person Estimate", f"INR {budget.get('per_person_inr', 'N/A')}"],
            ["Vehicle Tier", str(budget.get("vehicle_recommendation") or "Hill-Appropriate Cab")],
        ]
        t = Table(b_rows, colWidths=[65 * mm, 110 * mm])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), slate),
            ("TEXTCOLOR", (0, 0), (-1, 0), cream),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
            ("BACKGROUND", (0, 1), (-1, -1), cream),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t)
        story.append(Spacer(1, 4 * mm))

    if routes:
        story.append(Paragraph(xml_escape("Primary & Alternate Hill Corridors"), h2_style))
        r_rows = [["Corridor", "Dist / ETA", "Risk", "Status"]]
        for r in routes[:3]:
            status = "BLOCKED" if r.get("blocked") else ("RECOMMENDED" if r.get("is_recommended") else "OPEN ALT")
            r_rows.append([
                str(r.get("name") or "Corridor")[:44],
                f"{r.get('distance_km', '?')} km / {r.get('duration_min', '?')}m",
                str(r.get("landslide_risk") or "Moderate"),
                status,
            ])
        rt = Table(r_rows, colWidths=[82 * mm, 36 * mm, 28 * mm, 29 * mm])
        rt.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), slate),
            ("TEXTCOLOR", (0, 0), (-1, 0), cream),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
            ("PADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(rt)
        story.append(Spacer(1, 3 * mm))

    if day_plans:
        story.append(Paragraph("Day-by-Day Itinerary", h2_style))
        for dp in day_plans:
            story.append(Paragraph(
                f"<b>Day {xml_escape(str(dp.get('day', '')))}: {xml_escape(str(dp.get('title', '')))}</b> "
                f"({xml_escape(str(dp.get('best_hours', '')))} | Rush: {xml_escape(str(dp.get('rush_level', '')))})",
                body_style,
            ))
            for st in dp.get("stops", []):
                story.append(Paragraph(f"- {xml_escape(str(st))}", body_style))

    if stays_and_dining:
        story.append(Paragraph(xml_escape("Recommended Stays & Dining"), h2_style))
        s_rows = [["Place", "Stay / Night", "Avg Meal", "Combo"]]
        for s in stays_and_dining[:6]:
            stay_val = f"INR {s.get('stay_inr', 0)}" if int(s.get("stay_inr") or 0) > 0 else "Dining Only"
            s_rows.append([
                str(s.get("name") or "Local Listing")[:44],
                stay_val,
                f"INR {s.get('meal_inr', 250)}",
                "Stay+Dine" if s.get("has_stay_and_dine") else "Standard",
            ])
        st_table = Table(s_rows, colWidths=[85 * mm, 32 * mm, 28 * mm, 30 * mm])
        st_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), slate),
            ("TEXTCOLOR", (0, 0), (-1, 0), cream),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
            ("PADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(st_table)
        story.append(Spacer(1, 3 * mm))

    if weather:
        story.append(Paragraph(xml_escape("Weather, Elevation & Golden Window"), h2_style))
        story.append(Paragraph(
            xml_escape(
                f"Condition: {weather.get('condition', 'Hill Weather')} | Temp: {weather.get('min_temp_c', '?')}C - {weather.get('max_temp_c', '?')}C | "
                f"Rain Chance: {weather.get('rain_probability_pct', '?')}% | Elevation: {weather.get('elevation_m', '?')} m | "
                f"Recommended Cash Buffer: INR {weather.get('recommended_cash_buffer_inr', 1500)}/pax"
            ),
            body_style,
        ))
        for tip in weather.get("packing_tips", []):
            story.append(Paragraph(f"- {xml_escape(str(tip))}", body_style))

    if permits:
        story.append(Paragraph(xml_escape("Permits & Checkpost Compliance"), h2_style))
        for p in permits:
            story.append(Paragraph(
                f"<b>{xml_escape(str(p.get('title', 'Permit')))}:</b> {xml_escape(str(p.get('requirement', '')))}",
                alert_style,
            ))

    if checklist:
        story.append(Paragraph("Packing Checklist", h2_style))
        for item in checklist[:16]:
            mark = "[X]" if item.get("checked") else "[ ]"
            story.append(Paragraph(
                f"{mark} <b>{xml_escape(str(item.get('category', 'Gear')))}:</b> {xml_escape(str(item.get('label', '')))}",
                body_style,
            ))

    story.append(Paragraph("Verified Emergency SOS Directory", h2_style))
    e_rows = [["Service", "Number", "Region"]] + [
        [c["service"], c["number"], c["region"]] for c in EMERGENCY_DIRECTORY
    ]
    et = Table(e_rows, colWidths=[75 * mm, 35 * mm, 65 * mm])
    et.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), crimson),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(et)
    story.append(Spacer(1, 4 * mm))
    story.append(Paragraph("Generated offline-ready by Pothik (Team CHRONEMICS', Vibe Code 1.0).", sub_style))

    doc.build(story)
    return buf.getvalue()
