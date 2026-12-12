from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import json
import os
import re
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
import httpx

from budget_engine import estimate_trip_pricing
from geo_live_engine import fetch_osrm_routes, haversine_km, is_valid_coord, resolve_location, reverse_geocode

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

ORIGIN_KEYWORDS = [
    "siliguri",
    "bagdogra",
    "njp",
    "new jalpaiguri",
    "jalpaiguri",
    "matigara",
    "sevoke",
    "kurseong",
    "darjeeling",
    "kalimpong",
    "mirik",
    "gangtok",
    "cooch behar",
    "alipurduar",
]

GENERIC_TARGET_STOPWORDS = {
    "hills",
    "hill",
    "mountains",
    "mountain",
    "forest",
    "forests",
    "tea",
    "tea garden",
    "tea gardens",
    "tea estate",
    "safari",
    "wildlife",
    "nature",
    "snow",
    "sunrise",
    "weekend",
    "long weekend",
    "trip",
    "escape",
    "getaway",
    "somewhere",
    "nearby",
    "friends",
    "family",
    "seniors",
    "couple",
    "solo",
    "budget",
    "calm",
    "quiet",
    "peace",
    "peaceful",
    "offbeat",
    "adventure",
    "north bengal",
    "dooars",
    "sikkim",
    "east sikkim",
    "west sikkim",
    "relax",
    "view",
    "views",
    "place",
    "places",
    "town",
    "towns",
    "anywhere",
    "home",
    "relax",
    "chill",
    "enjoy",
    "see",
    "stay",
    "travel",
    "visit",
    "explore",
    "unwind",
    "rest",
    "trek",
    "hike",
    "winter",
    "summer",
    "monsoon",
    "autumn",
    "spring",
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
    "oct",
    "nov",
    "dec",
}


def _clean_place_phrase(raw: str) -> str:
    cleaned = re.sub(r"\s+", " ", (raw or "").strip(" ,.;:-"))
    low = cleaned.lower()
    if low == "njp":
        return "NJP"
    if low == "ixb":
        return "Bagdogra"
    return cleaned.title() if cleaned.islower() else cleaned


def _deterministic_parse_vibe(prompt_text: str, defaults: Dict[str, Any]) -> Dict[str, Any]:
    text = (prompt_text or "").strip()
    lower = text.lower()

    explicit_origin = (defaults.get("origin") or "").strip() or None
    explicit_days = defaults.get("days")
    explicit_travelers = defaults.get("travelers")
    explicit_budget = defaults.get("budget_inr")

    parsed: Dict[str, Any] = {
        "origin": explicit_origin or "Siliguri",
        "days": max(1, min(14, int(explicit_days))) if explicit_days is not None else 2,
        "travelers": max(1, min(20, int(explicit_travelers))) if explicit_travelers is not None else 2,
        "budget_inr": max(1000, int(explicit_budget)) if explicit_budget is not None else 8000,
        "age_group": defaults.get("age_group") or "Youth",
        "food_pref": defaults.get("food_pref") or "All",
        "vibe": "Balanced",
        "vibe_cues": [],
        "target_destination": None,
        "parser_source": "deterministic",
        "ai_note": "Matched from your trip notes using regional road and fare profiles.",
    }

    # Days detection (supports "4 days", "4-day", "3 nights" -> 4 days, "long weekend", "weekend", "day trip")
    day_match = re.search(r"(\d+)[\s-]*(?:day|days|d\b)", lower)
    night_match = re.search(r"(\d+)[\s-]*(?:night|nights|n\b)", lower)
    if day_match:
        parsed["days"] = max(1, min(14, int(day_match.group(1))))
    elif night_match:
        parsed["days"] = max(1, min(14, int(night_match.group(1)) + 1))
    elif "long weekend" in lower:
        parsed["days"] = 3
    elif "weekend" in lower:
        parsed["days"] = 2
    elif "single day" in lower or "one day" in lower or "day trip" in lower:
        parsed["days"] = 1

    # Travelers detection ("solo" -> 1, "couple" -> 2, "with N friends" -> N+1, "family of N" -> N, "N pax" -> N)
    # Honor explicit defaults["travelers"] if caller passed it explicitly.
    if explicit_travelers is None:
        with_friends = re.search(r"with\s+(?:my\s+)?(\d+)[\s-]*(?:friend|friends|buddy|buddies|people|others|colleagues)", lower)
        family_of = re.search(r"(?:family|group|team|crew|batch)\s+of\s+(\d+)", lower)
        explicit_group = re.search(r"(\d+)[\s-]*(?:people|persons|person|travelers|travellers|members|friends|pax|adults|guests)", lower)
        if any(tok in lower for tok in ("solo", "alone", "by myself", "single traveler", "1 person")):
            parsed["travelers"] = 1
        elif any(tok in lower for tok in ("couple", "partner", "honeymoon", "two of us", "2 of us")):
            parsed["travelers"] = 2
        elif with_friends:
            parsed["travelers"] = max(1, min(20, int(with_friends.group(1)) + 1))
        elif family_of:
            parsed["travelers"] = max(1, min(20, int(family_of.group(1))))
        elif explicit_group:
            parsed["travelers"] = max(1, min(20, int(explicit_group.group(1))))

    # Budget detection (supports "5k per person", "5k /pax", "under 20000", "Rs 10,000")
    is_per_person = bool(
        re.search(r"(?:per\s*(?:person|head|pax|traveler|traveller)|/\s*(?:pax|person|head)|\beach\b|\bpp\b)", lower)
    )
    k_match = re.search(r"(?:rs\.?|inr|budget|under|within|around|below|max|for)?\s*(\d+(?:\.\d+)?)\s*k\b", lower)
    prefixed_num = re.search(r"(?:rs\.?|inr|budget|under|within|around|below|max)\s*[:\-]?\s*(\d[\d,]{2,6})", lower)
    suffixed_num = re.search(
        r"\b(\d[\d,]{3,6})\s*(?:rs\.?|inr|rupees|per\s*person|per\s*pax|per\s*head|/\s*pax|/\s*person|\beach\b|\bpp\b)",
        lower,
    )

    if k_match:
        val = int(round(float(k_match.group(1)) * 1000))
        parsed["budget_inr"] = val * parsed["travelers"] if is_per_person else val
    elif prefixed_num:
        val = int(prefixed_num.group(1).replace(",", ""))
        parsed["budget_inr"] = val * parsed["travelers"] if is_per_person else val
    elif suffixed_num:
        val = int(suffixed_num.group(1).replace(",", ""))
        parsed["budget_inr"] = val * parsed["travelers"] if is_per_person else val
    elif explicit_budget is None:
        parsed["budget_inr"] = max(3500, parsed["days"] * parsed["travelers"] * 2200)

    # Age group detection
    if any(w in lower for w in ("senior", "elder", "grandparent", "old age", "parents")):
        parsed["age_group"] = "Seniors" if any(w in lower for w in ("senior", "elder", "grandparent")) else "Family"
    elif any(w in lower for w in ("family", "kids", "children", "mom", "dad")):
        parsed["age_group"] = "Family"
    elif any(w in lower for w in ("college", "student", "friends", "bros", "youth", "boys", "girls")):
        parsed["age_group"] = "Youth"

    # Food preference detection
    if any(w in lower for w in ("non-veg", "non veg", "nonveg")):
        parsed["food_pref"] = "Non-Veg"
    elif "veg" in lower or "vegetarian" in lower:
        parsed["food_pref"] = "Veg"
    elif any(w in lower for w in ("local", "momo", "thukpa", "authentic", "bengali", "tibetan")):
        parsed["food_pref"] = "Local"

    # Origin extraction (supports any real town after "from ...", else explicit origin or live coords)
    origin_match = re.search(
        r"(?:starting\s+from|departing\s+from|departing|from)\s+([a-zA-Z][a-zA-Z\s]{1,28}?)(?=\s+(?:to|for|with|under|within|in|on|over|by|this|next|and|,|\.|;|$)|,|\.|;|\s+\d|$)",
        text,
        re.IGNORECASE,
    )
    if origin_match:
        cand_origin = _clean_place_phrase(origin_match.group(1))
        if cand_origin.lower() not in GENERIC_TARGET_STOPWORDS:
            parsed["origin"] = cand_origin
    elif not explicit_origin:
        matched_near = False
        for city in ORIGIN_KEYWORDS:
            if f"near {city}" in lower:
                parsed["origin"] = _clean_place_phrase(city)
                matched_near = True
                break
        if not matched_near and is_valid_coord(defaults.get("origin_lat"), defaults.get("origin_lng")):
            try:
                rev = reverse_geocode(float(defaults["origin_lat"]), float(defaults["origin_lng"]))
                if rev.get("label"):
                    parsed["origin"] = str(rev["label"])
            except Exception:
                pass

    # Explicit target destination extraction (if user named a town like Lachung, Zuluk, Mirik, Shillong)
    dest_match = re.search(
        r"\b(?:to|visit|explore|in|around)\s+([a-zA-Z][a-zA-Z\s/]{1,28}?)(?=\s+(?:from|for|with|under|within|on|over|by|this|next|and|,|\.|;|$)|,|\.|;|\s+\d|$)",
        text,
        re.IGNORECASE,
    )
    if dest_match:
        cand_dest = _clean_place_phrase(dest_match.group(1))
        if (
            cand_dest
            and cand_dest.lower() not in GENERIC_TARGET_STOPWORDS
            and cand_dest.lower() != parsed["origin"].lower()
        ):
            parsed["target_destination"] = cand_dest

    # Vibe & cue extraction
    cues: List[str] = []
    if any(w in lower for w in ("calm", "quiet", "peace", "peaceful", "serene", "chill", "relax")):
        cues.append("calm")
    if any(w in lower for w in ("tea", "garden", "estate", "orchard")):
        cues.append("tea")
    if any(w in lower for w in ("wildlife", "forest", "tiger", "rhino", "safari", "jungle", "dooars")):
        cues.append("wildlife")
    if any(w in lower for w in ("snow", "sunrise", "kanchenjunga", "panoramic", "view")):
        cues.append("sunrise")
    if any(w in lower for w in ("budget", "cheap", "affordable", "pocket")):
        cues.append("budget")
    if any(w in lower for w in ("adventure", "trek", "hike", "high altitude")):
        cues.append("adventure")
    if any(w in lower for w in ("offbeat", "hidden", "less crowd", "unexplored")):
        cues.append("offbeat")
    parsed["vibe_cues"] = cues

    if "offbeat" in cues:
        parsed["vibe"] = "Offbeat"
    elif "wildlife" in cues:
        parsed["vibe"] = "Nature & Wildlife"
    elif "adventure" in cues:
        parsed["vibe"] = "Adventure"
    elif "sunrise" in cues:
        parsed["vibe"] = "Scenic"
    elif "calm" in cues or "tea" in cues or "short" in lower or "nearby" in lower:
        parsed["vibe"] = "Relaxed Local"

    return parsed


def parse_vibe_prompt(prompt_text: str, defaults: Dict[str, Any] | None = None) -> Dict[str, Any]:
    base_defaults = defaults or {}
    fallback = _deterministic_parse_vibe(prompt_text, base_defaults)

    if not GEMINI_API_KEY or not (prompt_text or "").strip():
        return fallback

    system_prompt = (
        "Extract structured travel parameters for a North Bengal / Dooars / Sikkim / Northeast trip planner. "
        "Return ONLY valid JSON with keys: origin (string), target_destination (string or null), days (int 1-14), travelers (int 1-20), "
        "budget_inr (int total group budget in INR), age_group (one of Youth, Family, Seniors, Mixed), "
        "food_pref (one of All, Veg, Non-Veg, Local), vibe (one of Balanced, Relaxed Local, Scenic, Adventure, Nature & Wildlife, Offbeat), "
        "ai_note (1 crisp sentence, no emojis). "
        "Note: 'with 2 friends' means travelers=3. If budget is per person, multiply by travelers."
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    payload = {
        "contents": [{"parts": [{"text": f"{system_prompt}\n\nUser request: {prompt_text}"}]}],
        "generationConfig": {"temperature": 0.2},
    }

    try:
        with httpx.Client(timeout=4.5) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            body = resp.json()
            raw_text = body["candidates"][0]["content"]["parts"][0]["text"].strip()
            cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text, flags=re.IGNORECASE | re.DOTALL).strip()
            ai_data = json.loads(cleaned)

        merged = dict(fallback)
        if not base_defaults.get("origin") and isinstance(ai_data.get("origin"), str) and ai_data["origin"].strip():
            merged["origin"] = ai_data["origin"].strip()
        if isinstance(ai_data.get("target_destination"), str) and ai_data["target_destination"].strip():
            cand = ai_data["target_destination"].strip()
            if cand.lower() not in GENERIC_TARGET_STOPWORDS:
                merged["target_destination"] = cand
        if base_defaults.get("days") is None and isinstance(ai_data.get("days"), (int, float)):
            merged["days"] = max(1, min(14, int(ai_data["days"])))
        if base_defaults.get("travelers") is None and isinstance(ai_data.get("travelers"), (int, float)):
            merged["travelers"] = max(1, min(20, int(ai_data["travelers"])))
        if base_defaults.get("budget_inr") is None and isinstance(ai_data.get("budget_inr"), (int, float)) and ai_data["budget_inr"] >= 500:
            merged["budget_inr"] = int(ai_data["budget_inr"])
        if ai_data.get("age_group") in {"Youth", "Family", "Seniors", "Mixed"}:
            merged["age_group"] = ai_data["age_group"]
        if ai_data.get("food_pref") in {"All", "Veg", "Non-Veg", "Local"}:
            merged["food_pref"] = ai_data["food_pref"]
        if ai_data.get("vibe") in {"Balanced", "Relaxed Local", "Scenic", "Adventure", "Nature & Wildlife", "Offbeat"}:
            merged["vibe"] = ai_data["vibe"]
        if isinstance(ai_data.get("ai_note"), str) and ai_data["ai_note"].strip():
            merged["ai_note"] = ai_data["ai_note"].strip()
        merged["parser_source"] = "gemini"
        return merged
    except Exception:
        return fallback


def _find_corridor(dest_name: str, dest_id: str, corridors: List[Dict[str, Any]]) -> Dict[str, Any] | None:
    target_name = (dest_name or "").lower()
    target_id = (dest_id or "").lower()
    for c in corridors:
        c_dest = str(c.get("destination", "")).lower()
        c_id = str(c.get("id", "")).lower()
        if target_name and (target_name in c_dest or c_dest in target_name):
            return c
        if target_id and target_id in c_id:
            return c
    return None


def _pick_stays_and_dining(
    dest_id: str, dest_name: str, food_pref: str, stays_and_dining: List[Dict[str, Any]]
) -> tuple[Dict[str, Any] | None, Dict[str, Any] | None]:
    matches = []
    for item in stays_and_dining:
        d_ref = str(item.get("destination_id", "")).lower()
        if d_ref == dest_id.lower() or dest_name.lower() in d_ref or d_ref in dest_name.lower():
            matches.append(item)

    stay_pick = None
    dine_pick = None

    for item in matches:
        if item.get("has_stay_and_dine") or item.get("category") in {"stay", "both"}:
            if stay_pick is None or item.get("has_stay_and_dine"):
                stay_pick = item

    for item in matches:
        tags = [str(t).lower() for t in item.get("diet_tags", [])]
        is_food = item.get("category") in {"restaurant", "both"} or item.get("has_stay_and_dine")
        if is_food:
            if food_pref == "All" or food_pref.lower() in tags:
                dine_pick = item
                break
    if dine_pick is None and matches:
        dine_pick = matches[0]

    return stay_pick, dine_pick


def _build_option_dict(
    dest: Dict[str, Any],
    orig: Dict[str, Any],
    road_km: float,
    travel_time_hr: float,
    pricing: Dict[str, Any],
    days: int,
    travelers: int,
    budget_inr: int,
    age_group: str,
    food_pref: str,
    stay_pick: Dict[str, Any] | None,
    dine_pick: Dict[str, Any] | None,
    corridor: Dict[str, Any] | None,
) -> Dict[str, Any]:
    d_id = str(dest.get("id", dest.get("name", "dest"))).lower()
    d_name = str(dest.get("name", "Destination"))
    elevation = int(dest.get("elevation_m", 500))
    est_total = pricing["total_inr"]
    est_pp = pricing["per_person_inr"]

    budget_status = (
        "Within Budget"
        if est_total <= budget_inr
        else ("Tight Fit" if est_total <= int(budget_inr * 1.15) else "Stretch Option")
    )

    age_fit_note = {
        "Youth": "Fast-paced sightseeing with scenic viewpoints and cafe stops.",
        "Family": "Balanced daily drive hours with clean dining and easy viewpoints.",
        "Seniors": "Gentle elevation gain, lower walking strain, and buffer-safe roads.",
        "Mixed": "Flexible pacing pairing relaxed stays with optional scenic detours.",
    }.get(age_group, "Balanced pacing tailored to group comfort.")

    en_route_preview = [
        s.get("name") for s in (corridor or {}).get("en_route_stops", [])[:3] if s.get("name")
    ]

    daily_transport_est = max(600, int(round(pricing["transport_inr"] / max(1, days))))

    return {
        "option_id": f"opt-{d_id}",
        "tier_label": "",
        "destination_id": d_id,
        "destination_name": d_name,
        "region": dest.get("region", "North Bengal"),
        "lat": float(dest.get("lat", 26.85)),
        "lng": float(dest.get("lng", 88.35)),
        "elevation_m": elevation,
        "days": days,
        "travelers": travelers,
        "distance_km": road_km,
        "travel_time_hr": travel_time_hr,
        "estimated_total_inr": est_total,
        "estimated_per_person_inr": est_pp,
        "per_person_inr": est_pp,
        "within_budget": est_total <= budget_inr,
        "budget_status": budget_status,
        "recommended_vehicle": pricing["vehicle_recommendation"],
        "best_months": dest.get("best_months", "Oct - May"),
        "rush_summary": f"Weekday: {dest.get('weekday_rush', 'Low')} | Weekend: {dest.get('weekend_rush', 'Moderate')}",
        "age_fit_note": age_fit_note,
        "permit_required": bool(dest.get("permit_required", False)),
        "permit_notes": dest.get("permit_notes", "Standard government ID sufficient."),
        "wb_sk_border_note": dest.get("wb_sk_border_note", "No interstate taxi handoff required."),
        "stay_highlight": {
            "name": (stay_pick or {}).get("name", f"Local Homestay in {d_name}"),
            "avg_stay_inr": pricing["room_rate_inr"],
            "has_stay_and_dine": bool((stay_pick or {}).get("has_stay_and_dine", False)),
        },
        "dining_highlight": {
            "name": (dine_pick or {}).get("name", f"Local Kitchen in {d_name}"),
            "avg_meal_inr": int((dine_pick or {}).get("avg_meal_inr") or 300),
            "diet_tags": (dine_pick or {}).get("diet_tags", [food_pref]),
        },
        "en_route_preview": en_route_preview,
        "corridor_id": (corridor or {}).get("id"),
        "why_chosen": (
            f"{road_km} km road run (~{travel_time_hr} hrs from {orig['name']}) for {travelers} traveler(s) "
            f"over {days} day(s) at roughly INR {est_pp}/person ({budget_status.lower()})."
        ),
        "pricing_breakdown": pricing,
        "cost_inputs": {
            "base_daily_stay_inr": pricing["room_rate_inr"],
            "base_daily_food_per_person_inr": 750,
            "base_daily_transport_inr": daily_transport_est,
            "base_activities_per_person_inr": 300,
        },
    }


def generate_trip_options(
    budget_inr: int,
    travelers: int,
    days: int,
    age_group: str,
    origin: str,
    food_pref: str,
    vibe: str,
    seed: Dict[str, Any],
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    target_destination: Optional[str] = None,
    vibe_cues: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    destinations = list(seed.get("destinations", []))
    corridors = seed.get("corridors", [])
    stays_and_dining = seed.get("stays_and_dining", [])

    travelers = max(1, int(travelers))
    days = max(1, int(days))
    budget_inr = max(1000, int(budget_inr))
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    origin_lower = clean_origin.lower()

    orig = resolve_location(clean_origin, origin_lat, origin_lng)

    clean_target = (target_destination or "").strip()
    target_lower = clean_target.lower()
    matched_seed_target = False
    if clean_target:
        for d in destinations:
            d_name_low = str(d.get("name", "")).lower()
            if target_lower == d_name_low or target_lower in d_name_low or d_name_low in target_lower:
                matched_seed_target = True
                break
        if not matched_seed_target:
            custom_loc = resolve_location(clean_target)
            if custom_loc.get("source") != "fallback" and is_valid_coord(custom_loc.get("lat"), custom_loc.get("lng")):
                c_name = str(custom_loc.get("name") or clean_target)
                is_sikkim = any(
                    tok in f"{c_name} {custom_loc.get('region', '')}".lower()
                    for tok in ("sikkim", "gangtok", "lachung", "lachen", "zuluk", "pelling", "tsomgo", "nathula")
                )
                destinations.insert(0, {
                    "id": re.sub(r"[^a-z0-9]+", "_", c_name.lower()).strip("_") or "custom_dest",
                    "name": c_name,
                    "region": custom_loc.get("region") or ("Sikkim" if is_sikkim else "Regional"),
                    "lat": float(custom_loc["lat"]),
                    "lng": float(custom_loc["lng"]),
                    "elevation_m": int(custom_loc.get("elevation_m") or 1400),
                    "best_months": "Mar-Jun, Oct-Dec",
                    "weekday_rush": "Low",
                    "weekend_rush": "Moderate",
                    "age_groups": ["Youth", "Family", "Seniors", "Mixed"],
                    "permit_required": is_sikkim,
                    "permit_notes": (
                        "Carry Voter ID / Passport / DL and photos for Sikkim permits."
                        if is_sikkim
                        else "Standard government photo ID sufficient."
                    ),
                    "wb_sk_border_note": (
                        "Switch to SK-plated local vehicle at Rangpo/Melli for Sikkim circuits."
                        if is_sikkim
                        else "No interstate taxi border change required."
                    ),
                    "summary": f"Live-geocoded destination in {custom_loc.get('region') or 'the region'}.",
                    "_explicit_target": True,
                })

    cues_set = set(vibe_cues or [])
    scored: List[tuple[float, Dict[str, Any], Dict[str, Any]]] = []

    for dest in destinations:
        d_id = str(dest.get("id", dest.get("name", "dest"))).lower()
        d_name = str(dest.get("name", "Destination"))
        d_lat = float(dest.get("lat", 26.85))
        d_lng = float(dest.get("lng", 88.35))
        is_explicit = bool(dest.get("_explicit_target")) or (
            bool(target_lower) and (target_lower == d_name.lower() or target_lower in d_name.lower())
        )

        # Skip exact starting town unless explicitly requested or very few choices exist
        if not is_explicit and len(destinations) > 4:
            if d_name.lower() == origin_lower or haversine_km(orig["lat"], orig["lng"], d_lat, d_lng) < 2.0:
                continue

        elevation = int(dest.get("elevation_m", 500))
        age_tags = [str(a).lower() for a in dest.get("age_groups", ["Youth", "Family", "Mixed"])]
        summary_lower = str(dest.get("summary", "")).lower()

        straight_km = haversine_km(orig["lat"], orig["lng"], d_lat, d_lng)
        road_km = round(max(4.0, straight_km * 1.42), 1)
        speed_kmh = 28.0 if max(orig["lat"], d_lat) > 26.82 else 38.0
        travel_time_hr = round(max(0.4, road_km / speed_kmh), 1)

        pricing = estimate_trip_pricing(
            distance_km=road_km,
            days=days,
            travelers=travelers,
            destination=d_name,
        )
        est_total = pricing["total_inr"]

        stay_pick, dine_pick = _pick_stays_and_dining(d_id, d_name, food_pref, stays_and_dining)
        corridor = _find_corridor(d_name, d_id, corridors)

        score = 50.0
        if is_explicit:
            score += 75.0
        if est_total <= budget_inr:
            score += 30.0 - abs(budget_inr - est_total) / max(budget_inr, 1) * 15.0
        else:
            over_ratio = (est_total - budget_inr) / max(budget_inr, 1)
            score -= min(40.0, over_ratio * 45.0)

        if any(age_group.lower() in tag for tag in age_tags) or "mixed" in age_tags or "all" in age_tags:
            score += 12.0
        if age_group == "Seniors" and elevation > 1900:
            score -= 8.0
        if days == 1 and travel_time_hr <= 3.0:
            score += 18.0
        elif days == 1 and travel_time_hr > 5.0:
            score -= 15.0
        if days >= 3 and d_name.lower() in {"darjeeling", "gangtok", "pelling", "kalimpong", "lava / rishyap", "lava/rishyap"}:
            score += 14.0

        vibe_lower = (vibe or "").lower()
        vibe_tokens = {
            "nature & wildlife": ("wildlife", "safari", "forest", "sanctuar", "dooars"),
            "offbeat": ("quiet", "misty", "pine", "relaxed", "hamlet", "offbeat"),
            "relaxed local": ("calm", "lake", "relaxed", "tea", "gentle", "quiet"),
            "scenic": ("panoramic", "view", "ridge", "kanchenjunga", "waterfall", "sunrise"),
            "adventure": ("trek", "excursion", "trail", "ridge", "kanchenjunga"),
        }.get(vibe_lower, (vibe_lower,))
        if vibe_lower and any(tok and tok in summary_lower for tok in vibe_tokens):
            score += 10.0
        if "tea" in cues_set and "tea" in summary_lower:
            score += 8.0
        if "calm" in cues_set and ("low" in str(dest.get("weekday_rush", "")).lower() or "calm" in summary_lower):
            score += 8.0
        if "wildlife" in cues_set and any(k in summary_lower for k in ("wildlife", "safari", "sanctuar")):
            score += 10.0
        if "sunrise" in cues_set and any(k in summary_lower for k in ("sunrise", "kanchenjunga", "tiger hill")):
            score += 8.0

        opt = _build_option_dict(
            dest=dest,
            orig=orig,
            road_km=road_km,
            travel_time_hr=travel_time_hr,
            pricing=pricing,
            days=days,
            travelers=travelers,
            budget_inr=budget_inr,
            age_group=age_group,
            food_pref=food_pref,
            stay_pick=stay_pick,
            dine_pick=dine_pick,
            corridor=corridor,
        )
        opt["_is_explicit"] = is_explicit
        scored.append((score, opt, dest))

    scored.sort(key=lambda x: x[0], reverse=True)
    if not scored:
        return []

    chosen: List[Dict[str, Any]] = []
    used_ids: set[str] = set()

    # If user explicitly named a destination, pin it as Option 1
    explicit_first = next((item for item in scored if item[1].get("_is_explicit")), None)
    if explicit_first:
        first_opt = dict(explicit_first[1])
        first_opt["tier_label"] = "Option 1: Requested Destination"
        chosen.append(first_opt)
        used_ids.add(first_opt["destination_id"])
    else:
        by_cost = sorted(scored, key=lambda x: x[1]["estimated_total_inr"])
        budget_pick = dict(by_cost[0][1])
        budget_pick["tier_label"] = "Option 1: Pocket-Friendly Local"
        chosen.append(budget_pick)
        used_ids.add(budget_pick["destination_id"])

    tier_names = ["Option 2: Balanced Escape", "Option 3: Scenic Highlight"]
    for _, opt, _ in scored:
        if opt["destination_id"] in used_ids:
            continue
        copy_opt = dict(opt)
        copy_opt["tier_label"] = tier_names[min(len(chosen) - 1, len(tier_names) - 1)]
        chosen.append(copy_opt)
        used_ids.add(copy_opt["destination_id"])
        if len(chosen) >= 3:
            break

    # Refine the top 3 picks with live OSRM road distances and travel times
    def _fetch_osrm_for_opt(opt: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        res = fetch_osrm_routes(orig["lat"], orig["lng"], opt["lat"], opt["lng"])
        return res[0] if res else None

    with ThreadPoolExecutor(max_workers=min(3, max(1, len(chosen)))) as pool:
        osrm_list = list(pool.map(_fetch_osrm_for_opt, chosen))

    for opt, snapped in zip(chosen, osrm_list):
        opt.pop("_is_explicit", None)
        if not snapped:
            continue
        live_km = snapped["distance_km"]
        live_hr = round(max(0.2, float(snapped["duration_min"]) / 60.0), 1)
        new_pricing = estimate_trip_pricing(
            distance_km=live_km,
            days=days,
            travelers=travelers,
            destination=opt["destination_name"],
        )
        est_total = new_pricing["total_inr"]
        est_pp = new_pricing["per_person_inr"]
        budget_status = (
            "Within Budget"
            if est_total <= budget_inr
            else ("Tight Fit" if est_total <= int(budget_inr * 1.15) else "Stretch Option")
        )
        opt["distance_km"] = live_km
        opt["travel_time_hr"] = live_hr
        opt["estimated_total_inr"] = est_total
        opt["estimated_per_person_inr"] = est_pp
        opt["per_person_inr"] = est_pp
        opt["within_budget"] = est_total <= budget_inr
        opt["budget_status"] = budget_status
        opt["recommended_vehicle"] = new_pricing["vehicle_recommendation"]
        opt["pricing_breakdown"] = new_pricing
        opt["cost_inputs"] = {
            "base_daily_stay_inr": new_pricing["room_rate_inr"],
            "base_daily_food_per_person_inr": 750,
            "base_daily_transport_inr": max(600, int(round(new_pricing["transport_inr"] / max(1, days)))),
            "base_activities_per_person_inr": 300,
        }
        opt["why_chosen"] = (
            f"{live_km} km road run (~{live_hr} hrs from {orig['name']}) for {travelers} traveler(s) "
            f"over {days} day(s) at roughly INR {est_pp}/person ({budget_status.lower()})."
        )

    return chosen
