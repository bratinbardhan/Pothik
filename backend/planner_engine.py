from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import re
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
import httpx

from budget_engine import fit_trip_to_budget
from constraint_validator import summarize_constraint_badges, validate_trip_constraints
from geo_live_engine import fetch_osrm_routes, haversine_km, is_valid_coord, resolve_location, reverse_geocode

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
SEED_PATH = Path(__file__).resolve().parent / "data" / "north_bengal_seed.json"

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

KNOWN_PROMPT_DESTINATIONS = (
    "gangtok",
    "darjeeling",
    "mirik",
    "kurseong",
    "kalimpong",
    "lataguri",
    "dooars",
    "gorumara",
    "pelling",
    "lava",
    "rishyap",
    "rishop",
    "lachung",
    "lachen",
    "zuluk",
    "pedong",
    "namchi",
    "ravangla",
    "shillong",
    "jaldapara",
    "chalsa",
    "murti",
)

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


def _load_seed() -> Dict[str, Any]:
    if not SEED_PATH.exists():
        return {"destinations": [], "corridors": [], "stays_and_dining": []}
    try:
        data = json.loads(SEED_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {"destinations": [], "corridors": [], "stays_and_dining": []}
    except Exception:
        return {"destinations": [], "corridors": [], "stays_and_dining": []}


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
    explicit_total_budget = defaults.get("total_budget_inr")
    explicit_pp_budget = defaults.get("budget_per_person_inr")
    explicit_budget = defaults.get("budget_inr")

    parsed: Dict[str, Any] = {
        "origin": explicit_origin or "Siliguri",
        "days": max(1, min(14, int(explicit_days))) if explicit_days is not None else 2,
        "travelers": max(1, min(20, int(explicit_travelers))) if explicit_travelers is not None else 2,
        "budget_inr": 8000,
        "total_budget_inr": 8000,
        "budget_per_person_inr": 4000,
        "budget_explicit": False,
        "age_group": defaults.get("age_group") or "Youth",
        "food_pref": defaults.get("food_pref") or "All",
        "vibe": "Balanced",
        "vibe_cues": [],
        "target_destination": None,
        "parser_source": "deterministic",
        "ai_note": "Matched from your trip notes using regional road and fare profiles.",
    }

    # Days detection (supports "4 days", "4-day", "3 nights" -> 4 days, "long weekend", "weekend", "day trip")
    if explicit_days is None:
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
    if explicit_travelers is None:
        with_friends = re.search(
            r"with\s+(?:my\s+)?(\d+)[\s-]*(?:friend|friends|buddy|buddies|people|others|colleagues)",
            lower,
        )
        family_of = re.search(r"(?:family|group|team|crew|batch)\s+of\s+(\d+)", lower)
        explicit_group = re.search(
            r"(\d+)[\s-]*(?:people|persons|person|travelers|travellers|members|friends|pax|adults|guests)",
            lower,
        )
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

    # Budget detection: honor explicit numeric caps first, then parse natural prompt phrases
    safe_pax = parsed["travelers"]
    if explicit_total_budget is not None and int(explicit_total_budget) > 0:
        tot = int(explicit_total_budget)
        parsed["budget_inr"] = tot
        parsed["total_budget_inr"] = tot
        parsed["budget_per_person_inr"] = max(1, tot // safe_pax)
        parsed["budget_explicit"] = True
    elif explicit_pp_budget is not None and int(explicit_pp_budget) > 0:
        pp = int(explicit_pp_budget)
        parsed["budget_per_person_inr"] = pp
        parsed["budget_inr"] = pp * safe_pax
        parsed["total_budget_inr"] = pp * safe_pax
        parsed["budget_explicit"] = True
    elif explicit_budget is not None and int(explicit_budget) > 0:
        tot = int(explicit_budget)
        parsed["budget_inr"] = tot
        parsed["total_budget_inr"] = tot
        parsed["budget_per_person_inr"] = max(1, tot // safe_pax)
        parsed["budget_explicit"] = True
    else:
        is_per_person = bool(
            re.search(
                r"(?:per\s*(?:person|head|pax|traveler|traveller)|/\s*(?:pax|person|head|pp)|\beach\b|\bpp\b)",
                lower,
            )
        )
        k_match = re.search(
            r"(?:rs\.?|inr|\u20b9|budget|under|within|around|below|max|upto|up\s+to|for)?\s*(\d+(?:\.\d+)?)\s*k\b",
            lower,
        )
        prefixed_num = re.search(
            r"(?:rs\.?|inr|\u20b9|budget|under|within|around|below|max|upto|up\s+to)\s*[:\-]?\s*(\d[\d,]{2,6})",
            lower,
        )
        suffixed_num = re.search(
            r"\b(\d[\d,]{2,6})\s*(?:rs\.?|inr|\u20b9|rupees|budget|total|per\s*(?:person|pax|head|traveler|traveller)|/\s*(?:pax|person|head|pp)|\beach\b|\bpp\b)",
            lower,
        )
        for_amount = re.search(r"\bfor\s+(?:around\s+|about\s+)?(\d[\d,]{3,6})\b(?!\s*(?:day|days|night|nights|people|persons|person|travelers|travellers|members|friends|pax|adults|guests))", lower)

        parsed_val: Optional[int] = None
        if k_match:
            parsed_val = int(round(float(k_match.group(1)) * 1000))
        elif prefixed_num:
            cand = int(prefixed_num.group(1).replace(",", ""))
            if cand >= 300:
                parsed_val = cand
        elif suffixed_num:
            cand = int(suffixed_num.group(1).replace(",", ""))
            if cand >= 300:
                parsed_val = cand
        elif for_amount:
            cand = int(for_amount.group(1).replace(",", ""))
            if cand >= 500:
                parsed_val = cand

        if parsed_val is not None and parsed_val > 0:
            parsed["budget_explicit"] = True
            if is_per_person:
                parsed["budget_per_person_inr"] = parsed_val
                parsed["budget_inr"] = parsed_val * safe_pax
                parsed["total_budget_inr"] = parsed_val * safe_pax
            else:
                parsed["budget_inr"] = parsed_val
                parsed["total_budget_inr"] = parsed_val
                parsed["budget_per_person_inr"] = max(1, parsed_val // safe_pax)
        else:
            default_tot = max(4500, parsed["days"] * safe_pax * 2500)
            parsed["budget_explicit"] = False
            parsed["budget_inr"] = default_tot
            parsed["total_budget_inr"] = default_tot
            parsed["budget_per_person_inr"] = max(1, default_tot // safe_pax)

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

    # Explicit target destination extraction via prepositions first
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

    # Known regional destination fallback scan if no preposition destination matched
    if not parsed["target_destination"]:
        for dest_kw in KNOWN_PROMPT_DESTINATIONS:
            if dest_kw == parsed["origin"].lower():
                continue
            m = re.search(rf"\b{re.escape(dest_kw)}\b", lower)
            if m:
                prefix_slice = lower[max(0, m.start() - 16):m.start()]
                if re.search(r"\bfrom\s+$", prefix_slice):
                    continue
                parsed["target_destination"] = _clean_place_phrase(dest_kw)
                break

    # Vibe and cue extraction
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

        has_caller_budget = any(
            base_defaults.get(k) is not None and int(base_defaults.get(k) or 0) > 0
            for k in ("total_budget_inr", "budget_per_person_inr", "budget_inr")
        )
        if (
            not has_caller_budget
            and not fallback.get("budget_explicit")
            and isinstance(ai_data.get("budget_inr"), (int, float))
            and ai_data["budget_inr"] >= 500
        ):
            merged["budget_inr"] = int(ai_data["budget_inr"])
            merged["total_budget_inr"] = int(ai_data["budget_inr"])
            merged["budget_explicit"] = True
        merged["budget_per_person_inr"] = max(1, int(merged["budget_inr"]) // max(1, int(merged["travelers"])))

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
) -> tuple[Dict[str, Any] | None, Dict[str, Any] | None, List[str]]:
    matches = []
    for item in stays_and_dining:
        d_ref = str(item.get("destination_id", "")).lower()
        if d_ref == dest_id.lower() or dest_name.lower() in d_ref or d_ref in dest_name.lower():
            matches.append(item)

    stay_pick = None
    dine_pick = None
    food_options: List[str] = []

    for item in matches:
        for t in item.get("diet_tags", []):
            tag_s = str(t).strip()
            if tag_s and tag_s not in food_options:
                food_options.append(tag_s)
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

    if not food_options:
        food_options = ["Veg", "Non-Veg", "Local"]

    return stay_pick, dine_pick, food_options


def _derive_vibes(dest: Dict[str, Any]) -> List[str]:
    summary_lower = str(dest.get("summary", "")).lower()
    vibes: List[str] = []
    if any(k in summary_lower for k in ("wildlife", "safari", "forest", "sanctuar", "dooars")):
        vibes.append("Nature & Wildlife")
    if any(k in summary_lower for k in ("calm", "lake", "relaxed", "tea", "gentle", "quiet")):
        vibes.append("Relaxed Local")
    if any(k in summary_lower for k in ("panoramic", "view", "ridge", "kanchenjunga", "waterfall", "sunrise")):
        vibes.append("Scenic")
    if any(k in summary_lower for k in ("trek", "trail", "pine", "misty", "hamlet", "offbeat")):
        vibes.append("Offbeat")
    if not vibes:
        vibes.append("Balanced")
    return vibes


def _format_why_chosen(
    orig_name: str,
    road_km: float,
    travel_time_hr: float,
    pricing: Dict[str, Any],
) -> str:
    tier_label = pricing["matched_tier_label"]
    vehicle = pricing["vehicle_recommendation"]
    if pricing.get("budget_cap_applied"):
        cap_pp = int(pricing["cap_per_person_inr"] or 0)
        if pricing.get("fits"):
            return (
                f"Fits your INR {cap_pp:,}/person cap on {tier_label} "
                f"({vehicle}, {road_km} km from {orig_name})."
            )
        min_pp = int(pricing["min_viable_per_person_inr"])
        sf_pp = int(pricing["shortfall_per_person_inr"])
        return (
            f"Starts at INR {min_pp:,}/person on {tier_label} "
            f"(INR {sf_pp:,}/person above your INR {cap_pp:,} cap, {road_km} km from {orig_name})."
        )
    return (
        f"{road_km} km road run (~{travel_time_hr} hrs from {orig_name}) on {tier_label} "
        f"({vehicle}) at roughly INR {pricing['per_person_inr']:,}/person."
    )


def _build_option_dict(
    dest: Dict[str, Any],
    orig: Dict[str, Any],
    road_km: float,
    travel_time_hr: float,
    pricing: Dict[str, Any],
    days: int,
    travelers: int,
    age_group: str,
    food_pref: str,
    stay_pick: Dict[str, Any] | None,
    dine_pick: Dict[str, Any] | None,
    food_options: List[str],
    corridor: Dict[str, Any] | None,
) -> Dict[str, Any]:
    d_id = str(dest.get("id", dest.get("name", "dest"))).lower()
    d_name = str(dest.get("name", "Destination"))
    elevation = int(dest.get("elevation_m", 500))
    est_total = int(pricing["total_inr"])
    est_pp = int(pricing["per_person_inr"])
    fits_budget = bool(pricing.get("fits", True))

    if pricing.get("budget_cap_applied"):
        budget_status = "Within Budget" if fits_budget else "Above Budget"
    else:
        budget_status = "Estimated Plan"

    age_fit_note = {
        "Youth": "Fast-paced sightseeing with scenic viewpoints and cafe stops.",
        "Family": "Balanced daily drive hours with clean dining and easy viewpoints.",
        "Seniors": "Gentle elevation gain, lower walking strain, and buffer-safe roads.",
        "Mixed": "Flexible pacing pairing relaxed stays with optional scenic detours.",
    }.get(age_group, "Balanced pacing tailored to group comfort.")

    en_route_preview = [
        s.get("name") for s in (corridor or {}).get("en_route_stops", [])[:3] if s.get("name")
    ]
    vibes = _derive_vibes(dest)
    tags = list(dict.fromkeys([str(dest.get("region", "North Bengal")), pricing["matched_tier_label"], *vibes[:2]]))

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
        "transport_inr": int(pricing["transport_inr"]),
        "stay_inr": int(pricing["stay_inr"]),
        "food_inr": int(pricing["food_inr"]),
        "activities_inr": int(pricing["activities_inr"]),
        "buffer_inr": int(pricing["buffer_inr"]),
        "rooms_needed": int(pricing["rooms_needed"]),
        "nights": int(pricing["nights"]),
        "vehicle_recommendation": pricing["vehicle_recommendation"],
        "stay_style": pricing["stay_style"],
        "matched_tier": pricing["matched_tier"],
        "matched_tier_label": pricing["matched_tier_label"],
        "fits_budget": fits_budget,
        "within_budget": fits_budget,
        "budget_status": budget_status,
        "remaining_budget_inr": int(pricing["remaining_budget_inr"]),
        "remaining_per_person_inr": int(pricing["remaining_per_person_inr"]),
        "shortfall_total_inr": int(pricing["shortfall_total_inr"]),
        "shortfall_per_person_inr": int(pricing["shortfall_per_person_inr"]),
        "min_viable_total_inr": int(pricing["min_viable_total_inr"]),
        "min_viable_per_person_inr": int(pricing["min_viable_per_person_inr"]),
        "suggested_days": pricing["suggested_days"],
        "all_tiers": pricing["all_tiers"],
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
        "why_chosen": _format_why_chosen(orig["name"], road_km, travel_time_hr, pricing),
        "vibes": vibes,
        "tags": tags,
        "food_options": food_options,
        "image_url": str(dest.get("image_url") or ""),
        "pricing_breakdown": pricing,
        "cost_inputs": {
            "base_daily_stay_inr": int(pricing["room_rate_inr"]),
            "base_daily_food_per_person_inr": int(pricing["food_daily_per_person_inr"]),
            "base_daily_transport_inr": int(pricing["daily_transport_inr"]),
            "base_activities_per_person_inr": int(pricing["activities_daily_per_person_inr"]),
        },
    }


def _strip_internal_fields(opt: Dict[str, Any]) -> Dict[str, Any]:
    return {k: v for k, v in opt.items() if not k.startswith("_")}


def _attach_constraint_report(
    option: Dict[str, Any],
    origin: str,
    age_group: str,
    departure_hour: Optional[float] = None,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    lead_time_hours: Optional[float] = None,
    include_return_transit: Optional[bool] = None,
    excursions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Attach a deterministic regional constraint report to a generated trip option."""
    travel_time_hr = option.get("travel_time_hr")
    route_eta_mins = float(travel_time_hr) * 60.0 if travel_time_hr is not None else None
    report = validate_trip_constraints(
        origin=origin,
        destination=str(option.get("destination_name") or option.get("destination_id") or ""),
        days=int(option.get("days") or 2),
        travelers=int(option.get("travelers") or 2),
        age_group=age_group,
        route_eta_mins=route_eta_mins,
        departure_hour=departure_hour,
        elevation_m=int(option["elevation_m"]) if option.get("elevation_m") is not None else None,
        corridor_id=option.get("corridor_id"),
        travel_month=travel_month,
        travel_weekday=travel_weekday,
        lead_time_hours=lead_time_hours,
        include_return_transit=bool(include_return_transit) if include_return_transit is not None else False,
        excursions=excursions,
    )
    report["badges"] = summarize_constraint_badges(report)
    option["constraint_report"] = report
    return option


def _matches_target_destination(target_lower: str, dest: Dict[str, Any]) -> bool:
    if not target_lower:
        return False
    d_name_low = str(dest.get("name", "")).lower()
    d_id_low = str(dest.get("id", "")).lower()
    if target_lower == d_name_low or target_lower == d_id_low:
        return True
    if target_lower in d_name_low or (len(d_name_low) >= 4 and d_name_low in target_lower):
        return True
    if target_lower in {"rishop", "rishyap"} and "rishyap" in d_name_low:
        return True
    if target_lower in {"dooars", "gorumara"} and "lataguri" in d_name_low:
        return True
    return False


def _evaluate_candidates_under_budget(
    origin: str = "Siliguri",
    days: int = 2,
    travelers: int = 2,
    budget_per_person_inr: Optional[int] = None,
    total_budget_inr: Optional[int] = None,
    age_group: str = "Youth",
    food_pref: str = "All",
    vibe: str = "Balanced",
    preferred_destination: Optional[str] = None,
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    dest_lat: Optional[float] = None,
    dest_lng: Optional[float] = None,
    vibe_cues: Optional[List[str]] = None,
    strict_budget: bool = True,
    seed: Optional[Dict[str, Any]] = None,
    departure_hour: Optional[float] = None,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    lead_time_hours: Optional[float] = None,
    include_return_transit: Optional[bool] = None,
    excursions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    seed_data = seed if seed is not None else _load_seed()
    destinations = [dict(d) for d in seed_data.get("destinations", []) if isinstance(d, dict)]
    corridors = seed_data.get("corridors", [])
    stays_and_dining = seed_data.get("stays_and_dining", [])

    safe_pax = max(1, min(24, int(travelers or 2)))
    safe_days = max(1, min(14, int(days or 2)))
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    origin_lower = clean_origin.lower()
    orig = resolve_location(clean_origin, origin_lat, origin_lng)

    cap_total: Optional[int] = None
    cap_pp: Optional[int] = None
    if total_budget_inr is not None and int(total_budget_inr) > 0:
        cap_total = int(total_budget_inr)
        cap_pp = int(cap_total // safe_pax)
    elif budget_per_person_inr is not None and int(budget_per_person_inr) > 0:
        cap_pp = int(budget_per_person_inr)
        cap_total = int(cap_pp * safe_pax)
    cap_applied = cap_total is not None and cap_pp is not None

    clean_target = (preferred_destination or "").strip()
    target_lower = clean_target.lower()
    matched_seed_target = False

    if clean_target:
        for d in destinations:
            if _matches_target_destination(target_lower, d):
                matched_seed_target = True
                d["_explicit_target"] = True
                if is_valid_coord(dest_lat, dest_lng):
                    d["lat"] = float(dest_lat)
                    d["lng"] = float(dest_lng)
                break
        if not matched_seed_target:
            custom_loc = resolve_location(clean_target, dest_lat, dest_lng)
            has_valid = is_valid_coord(custom_loc.get("lat"), custom_loc.get("lng"))
            if has_valid and (custom_loc.get("source") != "fallback" or is_valid_coord(dest_lat, dest_lng)):
                c_name = str(custom_loc.get("name") or clean_target)
                is_sikkim = any(
                    tok in f"{c_name} {custom_loc.get('region', '')}".lower()
                    for tok in ("sikkim", "gangtok", "lachung", "lachen", "zuluk", "pelling", "tsomgo", "nathula", "namchi", "ravangla")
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
    vibe_lower = (vibe or "").lower()
    food_lower = (food_pref or "All").strip().lower()
    evaluated: List[Dict[str, Any]] = []

    for dest in destinations:
        d_id = str(dest.get("id", dest.get("name", "dest"))).lower()
        d_name = str(dest.get("name", "Destination"))
        d_lat = float(dest.get("lat", 26.85))
        d_lng = float(dest.get("lng", 88.35))
        is_explicit = bool(dest.get("_explicit_target")) or _matches_target_destination(target_lower, dest)

        if not is_explicit and len(destinations) > 4:
            if d_name.lower() == origin_lower or haversine_km(orig["lat"], orig["lng"], d_lat, d_lng) < 2.0:
                continue

        elevation = int(dest.get("elevation_m", 500))
        age_tags = [str(a).lower() for a in dest.get("age_groups", ["Youth", "Family", "Mixed"])]
        summary_lower = str(dest.get("summary", "")).lower()

        straight_km = haversine_km(orig["lat"], orig["lng"], d_lat, d_lng)
        road_km = round(max(8.0, straight_km * 1.42), 1)
        osrm_done = False

        if is_explicit:
            osrm_res = fetch_osrm_routes(orig["lat"], orig["lng"], d_lat, d_lng)
            if osrm_res:
                road_km = float(osrm_res[0]["distance_km"])
                travel_time_hr = round(max(0.4, float(osrm_res[0]["duration_min"]) / 60.0), 1)
                osrm_done = True
            else:
                travel_time_hr = round(max(0.4, road_km / (28.0 if elevation > 600 else 42.0)), 1)
        else:
            travel_time_hr = round(max(0.4, road_km / (28.0 if elevation > 600 else 42.0)), 1)

        pricing = fit_trip_to_budget(
            distance_km=road_km,
            days=safe_days,
            travelers=safe_pax,
            destination=d_name,
            budget_per_person_inr=cap_pp,
            total_budget_inr=cap_total,
        )

        stay_pick, dine_pick, food_options = _pick_stays_and_dining(d_id, d_name, food_pref, stays_and_dining)
        corridor = _find_corridor(d_name, d_id, corridors)

        score = 50.0
        if is_explicit:
            score += 120.0
        if d_id not in {"siliguri", "bagdogra"}:
            score += 8.0

        tier_bonus = {"boutique": 20.0, "comfort": 14.0, "backpacker": 8.0}.get(pricing["matched_tier"], 10.0)
        score += tier_bonus
        if cap_applied and cap_total and pricing["fits"]:
            utilization = min(1.0, pricing["total_inr"] / max(1, cap_total))
            score += utilization * 12.0

        if any(age_group.lower() in tag for tag in age_tags) or "mixed" in age_tags or "all" in age_tags:
            score += 10.0
        if age_group == "Seniors" and elevation > 1900:
            score -= 8.0

        if safe_days == 1:
            if travel_time_hr <= 3.0:
                score += 18.0
            elif travel_time_hr > 5.0:
                score -= 26.0
        elif safe_days == 2 and travel_time_hr > 6.0:
            score -= 12.0
        if safe_days >= 3 and d_name.lower() in {"darjeeling", "gangtok", "pelling", "kalimpong", "lava / rishyap", "lava/rishyap"}:
            score += 10.0

        vibe_tokens = {
            "nature & wildlife": ("wildlife", "safari", "forest", "sanctuar", "dooars"),
            "offbeat": ("quiet", "misty", "pine", "relaxed", "hamlet", "offbeat"),
            "relaxed local": ("calm", "lake", "relaxed", "tea", "gentle", "quiet"),
            "scenic": ("panoramic", "view", "ridge", "kanchenjunga", "waterfall", "sunrise"),
            "adventure": ("trek", "excursion", "trail", "ridge", "kanchenjunga"),
        }.get(vibe_lower, (vibe_lower,))
        if vibe_lower and any(tok and tok in summary_lower for tok in vibe_tokens):
            score += 12.0
        if "tea" in cues_set and "tea" in summary_lower:
            score += 8.0
        if "calm" in cues_set and ("low" in str(dest.get("weekday_rush", "")).lower() or "calm" in summary_lower):
            score += 8.0
        if "wildlife" in cues_set and any(k in summary_lower for k in ("wildlife", "safari", "sanctuar")):
            score += 10.0
        if "sunrise" in cues_set and any(k in summary_lower for k in ("sunrise", "kanchenjunga", "tiger hill")):
            score += 8.0
        if food_lower not in {"all", ""} and any(food_lower in f.lower() for f in food_options):
            score += 6.0

        opt = _build_option_dict(
            dest=dest,
            orig=orig,
            road_km=road_km,
            travel_time_hr=travel_time_hr,
            pricing=pricing,
            days=safe_days,
            travelers=safe_pax,
            age_group=age_group,
            food_pref=food_pref,
            stay_pick=stay_pick,
            dine_pick=dine_pick,
            food_options=food_options,
            corridor=corridor,
        )
        opt["_rank_score"] = score
        opt["_is_explicit"] = is_explicit
        opt["_osrm_done"] = osrm_done
        opt["_orig_name"] = orig["name"]
        evaluated.append(opt)

    fitting_options = sorted(
        [opt for opt in evaluated if opt["fits_budget"]],
        key=lambda x: x["_rank_score"],
        reverse=True,
    )
    non_fitting_options = sorted(
        [opt for opt in evaluated if not opt["fits_budget"]],
        key=lambda x: x["min_viable_per_person_inr"],
    )

    if strict_budget and cap_applied:
        pool_candidates = list(fitting_options)
    else:
        non_fit_by_score = sorted(non_fitting_options, key=lambda x: x["_rank_score"], reverse=True)
        pool_candidates = list(fitting_options) + non_fit_by_score

    # Refine top candidates with live OSRM road distance while preserving the strict budget ceiling
    def _fetch_osrm_for_opt(opt: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if opt.get("_osrm_done"):
            return None
        res = fetch_osrm_routes(orig["lat"], orig["lng"], opt["lat"], opt["lng"])
        return res[0] if res else None

    refine_batch = pool_candidates[:5]
    if refine_batch:
        with ThreadPoolExecutor(max_workers=min(3, len(refine_batch))) as pool:
            osrm_list = list(pool.map(_fetch_osrm_for_opt, refine_batch))

        for opt, snapped in zip(refine_batch, osrm_list):
            if not snapped:
                continue
            live_km = float(snapped["distance_km"])
            live_hr = round(max(0.4, float(snapped["duration_min"]) / 60.0), 1)
            new_pricing = fit_trip_to_budget(
                distance_km=live_km,
                days=safe_days,
                travelers=safe_pax,
                destination=opt["destination_name"],
                budget_per_person_inr=cap_pp,
                total_budget_inr=cap_total,
            )
            opt["distance_km"] = live_km
            opt["travel_time_hr"] = live_hr
            opt["estimated_total_inr"] = int(new_pricing["total_inr"])
            opt["estimated_per_person_inr"] = int(new_pricing["per_person_inr"])
            opt["per_person_inr"] = int(new_pricing["per_person_inr"])
            opt["transport_inr"] = int(new_pricing["transport_inr"])
            opt["stay_inr"] = int(new_pricing["stay_inr"])
            opt["food_inr"] = int(new_pricing["food_inr"])
            opt["activities_inr"] = int(new_pricing["activities_inr"])
            opt["buffer_inr"] = int(new_pricing["buffer_inr"])
            opt["rooms_needed"] = int(new_pricing["rooms_needed"])
            opt["nights"] = int(new_pricing["nights"])
            opt["vehicle_recommendation"] = new_pricing["vehicle_recommendation"]
            opt["recommended_vehicle"] = new_pricing["vehicle_recommendation"]
            opt["stay_style"] = new_pricing["stay_style"]
            opt["matched_tier"] = new_pricing["matched_tier"]
            opt["matched_tier_label"] = new_pricing["matched_tier_label"]
            opt["fits_budget"] = bool(new_pricing["fits"])
            opt["within_budget"] = bool(new_pricing["fits"])
            opt["budget_status"] = (
                "Within Budget" if new_pricing["fits"] else "Above Budget"
            ) if new_pricing.get("budget_cap_applied") else "Estimated Plan"
            opt["remaining_budget_inr"] = int(new_pricing["remaining_budget_inr"])
            opt["remaining_per_person_inr"] = int(new_pricing["remaining_per_person_inr"])
            opt["shortfall_total_inr"] = int(new_pricing["shortfall_total_inr"])
            opt["shortfall_per_person_inr"] = int(new_pricing["shortfall_per_person_inr"])
            opt["min_viable_total_inr"] = int(new_pricing["min_viable_total_inr"])
            opt["min_viable_per_person_inr"] = int(new_pricing["min_viable_per_person_inr"])
            opt["suggested_days"] = new_pricing["suggested_days"]
            opt["all_tiers"] = new_pricing["all_tiers"]
            opt["pricing_breakdown"] = new_pricing
            opt["stay_highlight"] = {
                **opt["stay_highlight"],
                "avg_stay_inr": int(new_pricing["room_rate_inr"]),
            }
            opt["cost_inputs"] = {
                "base_daily_stay_inr": int(new_pricing["room_rate_inr"]),
                "base_daily_food_per_person_inr": int(new_pricing["food_daily_per_person_inr"]),
                "base_daily_transport_inr": int(new_pricing["daily_transport_inr"]),
                "base_activities_per_person_inr": int(new_pricing["activities_daily_per_person_inr"]),
            }
            opt["why_chosen"] = _format_why_chosen(orig["name"], live_km, live_hr, new_pricing)

    # Re-partition after live OSRM updates so zero unaffordable destinations leak into options
    fitting_options = sorted(
        [opt for opt in evaluated if opt["fits_budget"]],
        key=lambda x: x["_rank_score"],
        reverse=True,
    )
    non_fitting_options = sorted(
        [opt for opt in evaluated if not opt["fits_budget"]],
        key=lambda x: x["min_viable_per_person_inr"],
    )

    if strict_budget and cap_applied:
        selected_raw = fitting_options[:3]
    else:
        non_fit_by_score = sorted(non_fitting_options, key=lambda x: x["_rank_score"], reverse=True)
        selected_raw = (fitting_options + non_fit_by_score)[:3]

    chosen: List[Dict[str, Any]] = []
    for idx, raw_opt in enumerate(selected_raw):
        clean_opt = _strip_internal_fields(raw_opt)
        if idx == 0:
            clean_opt["tier_label"] = (
                "Option 1: Requested Destination"
                if raw_opt.get("_is_explicit")
                else f"Option 1: {clean_opt['matched_tier_label']}"
            )
        elif idx == 1:
            clean_opt["tier_label"] = f"Option 2: {clean_opt['matched_tier_label']}"
        else:
            clean_opt["tier_label"] = f"Option 3: {clean_opt['matched_tier_label']}"
        _attach_constraint_report(
            clean_opt,
            origin=orig["name"],
            age_group=age_group,
            departure_hour=departure_hour,
            travel_month=travel_month,
            travel_weekday=travel_weekday,
            lead_time_hours=lead_time_hours,
            include_return_transit=include_return_transit,
            excursions=excursions,
        )
        chosen.append(clean_opt)

    requested_destination_fit: Optional[Dict[str, Any]] = None
    if clean_target:
        explicit_opt = next((opt for opt in evaluated if opt.get("_is_explicit")), None)
        if explicit_opt is not None:
            if explicit_opt["fits_budget"]:
                requested_destination_fit = {
                    "destination_name": explicit_opt["destination_name"],
                    "fits": True,
                    "matched_tier": explicit_opt["matched_tier"],
                    "matched_tier_label": explicit_opt["matched_tier_label"],
                    "per_person_inr": explicit_opt["per_person_inr"],
                    "total_inr": explicit_opt["estimated_total_inr"],
                    "remaining_per_person_inr": explicit_opt["remaining_per_person_inr"],
                    "remaining_budget_inr": explicit_opt["remaining_budget_inr"],
                    "shortfall_inr": 0,
                    "shortfall_per_person_inr": 0,
                    "shortfall_total_inr": 0,
                }
            else:
                eff_cap_pp = int(cap_pp or 0)
                min_pp = int(explicit_opt["min_viable_per_person_inr"])
                sf_pp = int(explicit_opt["shortfall_per_person_inr"])
                sf_tot = int(explicit_opt["shortfall_total_inr"])
                requested_destination_fit = {
                    "destination_name": explicit_opt["destination_name"],
                    "fits": False,
                    "entered_budget_per_person_inr": eff_cap_pp,
                    "entered_total_budget_inr": cap_total,
                    "min_viable_per_person_inr": min_pp,
                    "min_viable_total_inr": int(explicit_opt["min_viable_total_inr"]),
                    "shortfall_per_person_inr": sf_pp,
                    "shortfall_total_inr": sf_tot,
                    "shortfall_inr": sf_tot,
                    "suggested_days": explicit_opt["suggested_days"],
                    "reason": (
                        f"{explicit_opt['destination_name']} for {safe_days} days starts around "
                        f"INR {min_pp:,}/person (INR {sf_pp:,}/person above your INR {eff_cap_pp:,} budget)."
                    ),
                }

    min_reg_pp = min((int(o["min_viable_per_person_inr"]) for o in evaluated), default=0)
    closest_clean = [
        _attach_constraint_report(
            _strip_internal_fields(o),
            origin=orig["name"],
            age_group=age_group,
            departure_hour=departure_hour,
            travel_month=travel_month,
            travel_weekday=travel_weekday,
            lead_time_hours=lead_time_hours,
            include_return_transit=include_return_transit,
            excursions=excursions,
        )
        for o in non_fitting_options[:3]
    ] if len(fitting_options) == 0 else []

    advisory = ""
    if cap_applied and len(fitting_options) == 0:
        advisory = (
            f"No regional destinations fit INR {cap_pp:,}/person for {safe_days} days; "
            f"trips in this region start around INR {min_reg_pp:,}/person."
        )
    elif requested_destination_fit and not requested_destination_fit.get("fits"):
        advisory = requested_destination_fit["reason"]

    budget_fit: Dict[str, Any] = {
        "fits_any": len(fitting_options) > 0,
        "fits": (
            bool(requested_destination_fit["fits"])
            if requested_destination_fit is not None
            else (len(fitting_options) > 0)
        ),
        "strict_budget": bool(strict_budget and cap_applied),
        "budget_cap_applied": bool(cap_applied),
        "entered_budget_per_person_inr": cap_pp,
        "entered_total_budget_inr": cap_total,
        "travelers": safe_pax,
        "days": safe_days,
        "matched_count": len(fitting_options),
        "min_regional_per_person_inr": min_reg_pp,
        "closest_options": closest_clean,
        "within_budget_alternatives": (
            chosen if (requested_destination_fit and not requested_destination_fit.get("fits")) else []
        ),
        "advisory": advisory,
    }
    if requested_destination_fit and not requested_destination_fit.get("fits"):
        budget_fit["shortfall_inr"] = requested_destination_fit["shortfall_total_inr"]
        budget_fit["shortfall_total_inr"] = requested_destination_fit["shortfall_total_inr"]
        budget_fit["shortfall_per_person_inr"] = requested_destination_fit["shortfall_per_person_inr"]
        budget_fit["min_viable_per_person_inr"] = requested_destination_fit["min_viable_per_person_inr"]
        budget_fit["suggested_days"] = requested_destination_fit["suggested_days"]
    elif len(fitting_options) == 0 and closest_clean:
        budget_fit["shortfall_inr"] = closest_clean[0]["shortfall_total_inr"]
        budget_fit["shortfall_total_inr"] = closest_clean[0]["shortfall_total_inr"]
        budget_fit["shortfall_per_person_inr"] = closest_clean[0]["shortfall_per_person_inr"]
        budget_fit["min_viable_per_person_inr"] = min_reg_pp
        budget_fit["suggested_days"] = closest_clean[0]["suggested_days"]

    return {
        "options": chosen,
        "budget_fit": budget_fit,
        "requested_destination_fit": requested_destination_fit,
    }


def plan_by_budget(
    budget_inr: Optional[int] = 8000,
    travelers: int = 2,
    days: int = 2,
    age_group: str = "Youth",
    origin: str = "Siliguri",
    food_pref: str = "All",
    vibe: str = "Balanced",
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    preferred_destination: Optional[str] = None,
    destination: Optional[str] = None,
    dest_lat: Optional[float] = None,
    dest_lng: Optional[float] = None,
    strict_budget: bool = True,
    budget_per_person_inr: Optional[int] = None,
    total_budget_inr: Optional[int] = None,
    seed: Optional[Dict[str, Any]] = None,
    departure_hour: Optional[float] = None,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    lead_time_hours: Optional[float] = None,
    include_return_transit: Optional[bool] = None,
    excursions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Plan regional trips strictly bounded by the user's entered total or per-person INR budget."""
    safe_pax = max(1, min(24, int(travelers or 2)))
    eff_total: Optional[int] = None
    eff_pp: Optional[int] = None
    if total_budget_inr is not None and int(total_budget_inr) > 0:
        eff_total = int(total_budget_inr)
    elif budget_per_person_inr is not None and int(budget_per_person_inr) > 0:
        eff_pp = int(budget_per_person_inr)
    elif budget_inr is not None and int(budget_inr) > 0:
        eff_total = int(budget_inr)
    else:
        eff_total = 8000

    effective_dest = (preferred_destination or destination or "").strip() or None
    result = _evaluate_candidates_under_budget(
        origin=origin,
        days=days,
        travelers=safe_pax,
        budget_per_person_inr=eff_pp,
        total_budget_inr=eff_total,
        age_group=age_group,
        food_pref=food_pref,
        vibe=vibe,
        preferred_destination=effective_dest,
        origin_lat=origin_lat,
        origin_lng=origin_lng,
        dest_lat=dest_lat,
        dest_lng=dest_lng,
        strict_budget=strict_budget,
        seed=seed,
        departure_hour=departure_hour,
        travel_month=travel_month,
        travel_weekday=travel_weekday,
        lead_time_hours=lead_time_hours,
        include_return_transit=include_return_transit,
        excursions=excursions,
    )
    return {
        "options": result["options"],
        "budget_fit": result["budget_fit"],
        "requested_destination_fit": result["requested_destination_fit"],
        "within_budget_alternatives": result["options"],
    }


def plan_by_vibe(
    prompt: str,
    origin: Optional[str] = None,
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    days: Optional[int] = None,
    travelers: Optional[int] = None,
    budget_inr: Optional[int] = None,
    age_group: Optional[str] = "Youth",
    food_pref: Optional[str] = "All",
    budget_per_person_inr: Optional[int] = None,
    total_budget_inr: Optional[int] = None,
    strict_budget: bool = True,
    seed: Optional[Dict[str, Any]] = None,
    departure_hour: Optional[float] = None,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    lead_time_hours: Optional[float] = None,
    include_return_transit: Optional[bool] = None,
    excursions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Parse natural-language vibe request and return strictly budget-fitting regional trips."""
    parsed = parse_vibe_prompt(
        prompt,
        {
            "origin": origin,
            "origin_lat": origin_lat,
            "origin_lng": origin_lng,
            "days": days,
            "travelers": travelers,
            "budget_inr": budget_inr,
            "budget_per_person_inr": budget_per_person_inr,
            "total_budget_inr": total_budget_inr,
            "age_group": age_group,
            "food_pref": food_pref,
        },
    )

    cap_active = bool(parsed.get("budget_explicit")) or any(
        val is not None and int(val or 0) > 0
        for val in (total_budget_inr, budget_per_person_inr, budget_inr)
    )
    eff_total = int(parsed["budget_inr"]) if cap_active else None
    eff_strict = bool(strict_budget) if cap_active else False

    result = _evaluate_candidates_under_budget(
        origin=parsed["origin"],
        days=parsed["days"],
        travelers=parsed["travelers"],
        budget_per_person_inr=None,
        total_budget_inr=eff_total,
        age_group=parsed["age_group"],
        food_pref=parsed["food_pref"],
        vibe=parsed["vibe"],
        preferred_destination=parsed.get("target_destination"),
        origin_lat=origin_lat,
        origin_lng=origin_lng,
        vibe_cues=parsed.get("vibe_cues"),
        strict_budget=eff_strict,
        seed=seed,
        departure_hour=departure_hour,
        travel_month=travel_month,
        travel_weekday=travel_weekday,
        lead_time_hours=lead_time_hours,
        include_return_transit=include_return_transit,
        excursions=excursions,
    )
    return {
        "parsed_intent": parsed,
        "parsed": parsed,
        "options": result["options"],
        "budget_fit": result["budget_fit"],
        "requested_destination_fit": result["requested_destination_fit"],
        "within_budget_alternatives": result["options"],
    }


def generate_trip_options(
    budget_inr: int,
    travelers: int,
    days: int,
    age_group: str,
    origin: str,
    food_pref: str,
    vibe: str,
    seed: Optional[Dict[str, Any]] = None,
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    target_destination: Optional[str] = None,
    vibe_cues: Optional[List[str]] = None,
    strict_budget: bool = True,
) -> List[Dict[str, Any]]:
    """Backwards-compatible list-returning wrapper powered by strict budget evaluation."""
    res = _evaluate_candidates_under_budget(
        origin=origin,
        days=days,
        travelers=travelers,
        total_budget_inr=max(1000, int(budget_inr)),
        age_group=age_group,
        food_pref=food_pref,
        vibe=vibe,
        preferred_destination=target_destination,
        origin_lat=origin_lat,
        origin_lng=origin_lng,
        vibe_cues=vibe_cues,
        strict_budget=strict_budget,
        seed=seed,
    )
    return res["options"]
