from __future__ import annotations
import json
import os
import re
from typing import Any, Dict, List
import httpx
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

ORIGIN_KEYWORDS = [
    "siliguri", "bagdogra", "njp", "jalpaiguri", "matigara",
    "kurseong", "darjeeling", "kalimpong", "mirik", "gangtok", "cooch behar", "alipurduar"
]


def _deterministic_parse_vibe(prompt_text: str, defaults: Dict[str, Any]) -> Dict[str, Any]:
    text = (prompt_text or "").strip()
    lower = text.lower()

    parsed = {
        "origin": defaults.get("origin", "Siliguri"),
        "days": int(defaults.get("days", 2)),
        "travelers": int(defaults.get("travelers", 2)),
        "budget_inr": int(defaults.get("budget_inr", 8000)),
        "age_group": defaults.get("age_group", "Youth"),
        "food_pref": defaults.get("food_pref", "All"),
        "vibe": "Balanced",
        "parser_source": "deterministic",
        "ai_note": "Parsed from natural-language intent using regional heuristics.",
    }

    # Days detection
    day_match = re.search(r"(\d+)\s*(?:day|days|d\b)", lower)
    if day_match:
        parsed["days"] = max(1, min(14, int(day_match.group(1))))
    elif "weekend" in lower:
        parsed["days"] = 2
    elif "single day" in lower or "one day" in lower or "day trip" in lower:
        parsed["days"] = 1

    # Travelers detection ("with 2 friends" means user + 2 = 3)
    with_friends = re.search(r"with\s+(?:my\s+)?(\d+)\s+(?:friend|friends|buddy|buddies|people|others)", lower)
    explicit_group = re.search(r"(\d+)\s*(?:people|persons|travelers|travellers|members|friends|pax)", lower)
    if "solo" in lower or "alone" in lower or "by myself" in lower:
        parsed["travelers"] = 1
    elif "couple" in lower or "partner" in lower:
        parsed["travelers"] = 2
    elif with_friends:
        parsed["travelers"] = max(1, min(20, int(with_friends.group(1)) + 1))
    elif explicit_group:
        parsed["travelers"] = max(1, min(20, int(explicit_group.group(1))))

    # Budget detection (supports 6k, 6000, Rs 10,000, 1500 per person)
    k_match = re.search(r"(?:rs\.?|inr|budget|under|within)?\s*(\d+(?:\.\d+)?)\s*k\b", lower)
    num_match = re.search(r"(?:rs\.?|inr|budget|under|within)\s*[:\-]?\s*(\d[\d,]{2,6})", lower)
    if k_match:
        val = int(float(k_match.group(1)) * 1000)
        parsed["budget_inr"] = val * parsed["travelers"] if "per person" in lower or "each" in lower else val
    elif num_match:
        val = int(num_match.group(1).replace(",", ""))
        parsed["budget_inr"] = val * parsed["travelers"] if "per person" in lower or "each" in lower else val
    else:
        # Sensible default scaling if user gave no budget
        parsed["budget_inr"] = max(2500, parsed["days"] * parsed["travelers"] * 1800)

    # Age group detection
    if any(w in lower for w in ["senior", "elder", "grandparent", "old age", "parents"]):
        parsed["age_group"] = "Seniors" if "senior" in lower or "elder" in lower or "grandparent" in lower else "Family"
    elif any(w in lower for w in ["family", "kids", "children", "mom", "dad"]):
        parsed["age_group"] = "Family"
    elif any(w in lower for w in ["college", "student", "friends", "bros", "youth", "boys", "girls"]):
        parsed["age_group"] = "Youth"

    # Food preference detection
    if "non-veg" in lower or "non veg" in lower or "nonveg" in lower:
        parsed["food_pref"] = "Non-Veg"
    elif "veg" in lower or "vegetarian" in lower:
        parsed["food_pref"] = "Veg"
    elif any(w in lower for w in ["local", "momo", "thukpa", "authentic", "bengali", "tibetan"]):
        parsed["food_pref"] = "Local"

    # Origin detection
    for city in ORIGIN_KEYWORDS:
        if f"from {city}" in lower or f"near {city}" in lower:
            parsed["origin"] = "NJP" if city == "njp" else city.title()
            break

    # Vibe detection
    if any(w in lower for w in ["offbeat", "quiet", "peace", "hidden", "less crowd"]):
        parsed["vibe"] = "Offbeat"
    elif any(w in lower for w in ["forest", "safari", "wildlife", "dooars", "jungle"]):
        parsed["vibe"] = "Nature & Wildlife"
    elif any(w in lower for w in ["chill", "relax", "lake", "tea", "nearby", "short"]):
        parsed["vibe"] = "Relaxed Local"
    elif any(w in lower for w in ["adventure", "trek", "snow", "high altitude"]):
        parsed["vibe"] = "Adventure"

    return parsed


def parse_vibe_prompt(prompt_text: str, defaults: Dict[str, Any] | None = None) -> Dict[str, Any]:
    base_defaults = defaults or {}
    fallback = _deterministic_parse_vibe(prompt_text, base_defaults)

    if not GEMINI_API_KEY or not (prompt_text or "").strip():
        return fallback

    system_prompt = (
        "Extract structured travel parameters for a North Bengal / Dooars / Sikkim trip planner. "
        "Return ONLY valid JSON with keys: origin (string), days (int 1-14), travelers (int 1-20), "
        "budget_inr (int total group budget in INR), age_group (one of Youth, Family, Seniors, Mixed), "
        "food_pref (one of All, Veg, Non-Veg, Local), vibe (short 1-3 word label), ai_note (1 crisp sentence, no emojis). "
        "Note: 'with 2 friends' means travelers=3. If budget is not mentioned, estimate a realistic local INR total."
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": f"{system_prompt}\n\nUser request: {prompt_text}"}
                ]
            }
        ],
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
        if isinstance(ai_data.get("origin"), str) and ai_data["origin"].strip():
            merged["origin"] = ai_data["origin"].strip()
        if isinstance(ai_data.get("days"), (int, float)):
            merged["days"] = max(1, min(14, int(ai_data["days"])))
        if isinstance(ai_data.get("travelers"), (int, float)):
            merged["travelers"] = max(1, min(20, int(ai_data["travelers"])))
        if isinstance(ai_data.get("budget_inr"), (int, float)) and ai_data["budget_inr"] >= 500:
            merged["budget_inr"] = int(ai_data["budget_inr"])
        if ai_data.get("age_group") in {"Youth", "Family", "Seniors", "Mixed"}:
            merged["age_group"] = ai_data["age_group"]
        if ai_data.get("food_pref") in {"All", "Veg", "Non-Veg", "Local"}:
            merged["food_pref"] = ai_data["food_pref"]
        if isinstance(ai_data.get("vibe"), str) and ai_data["vibe"].strip():
            merged["vibe"] = ai_data["vibe"].strip()
        if isinstance(ai_data.get("ai_note"), str) and ai_data["ai_note"].strip():
            merged["ai_note"] = ai_data["ai_note"].strip()
        merged["parser_source"] = "gemini"
        return merged
    except Exception:
        return fallback


def _vehicle_for_count(travelers: int) -> str:
    if travelers <= 1:
        return "Shared Sumo / Scheduled Shared Cab (1 seat)"
    if travelers <= 4:
        return "Reserved Hatchback/Sedan or Shared Luxury Cab"
    if travelers <= 7:
        return "High-Clearance Hill SUV (Bolero / Innova)"
    return "Tempo Traveller or 2 Hill SUVs"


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


def generate_trip_options(
    budget_inr: int,
    travelers: int,
    days: int,
    age_group: str,
    origin: str,
    food_pref: str,
    vibe: str,
    seed: Dict[str, Any],
) -> List[Dict[str, Any]]:
    destinations = seed.get("destinations", [])
    corridors = seed.get("corridors", [])
    stays_and_dining = seed.get("stays_and_dining", [])

    travelers = max(1, int(travelers))
    days = max(1, int(days))
    budget_inr = max(1000, int(budget_inr))
    origin_lower = (origin or "Siliguri").lower()

    scored: List[tuple[float, Dict[str, Any], Dict[str, Any]]] = []

    for dest in destinations:
        d_id = str(dest.get("id", dest.get("name", "dest"))).lower()
        d_name = str(dest.get("name", "Destination"))

        # Avoid recommending the exact origin city as the primary getaway unless very few destinations exist
        if d_name.lower() == origin_lower and len(destinations) > 4:
            continue

        base_daily = int(dest.get("min_budget_per_day_inr", 1500))
        elevation = int(dest.get("elevation_m", 500))
        age_tags = [str(a).lower() for a in dest.get("age_groups", ["Youth", "Family", "Mixed"])]
        summary_lower = str(dest.get("summary", "")).lower()

        stay_pick, dine_pick = _pick_stays_and_dining(d_id, d_name, food_pref, stays_and_dining)
        corridor = _find_corridor(d_name, d_id, corridors)

        daily_stay = int((stay_pick or {}).get("avg_stay_inr") or max(1200, int(base_daily * 0.9)))
        daily_food_pp = int((dine_pick or {}).get("avg_meal_inr") or 300) * 2
        daily_activities_pp = max(200, int(base_daily * 0.2))
        daily_transport_group = 900 if travelers == 1 else (2400 if travelers <= 4 else (3200 if travelers <= 7 else 5200))

        rooms = (travelers + 1) // 2
        nights = max(0, days - 1)
        stay_total = daily_stay * rooms * nights
        transport_total = daily_transport_group * days
        variable_total = (daily_food_pp + daily_activities_pp) * travelers * days
        est_total = int(stay_total + transport_total + variable_total)
        est_pp = int(round(est_total / travelers))

        # Score fit
        score = 50.0
        if est_total <= budget_inr:
            score += 30.0 - abs(budget_inr - est_total) / max(budget_inr, 1) * 15.0
        else:
            over_ratio = (est_total - budget_inr) / max(budget_inr, 1)
            score -= min(40.0, over_ratio * 45.0)

        if any(age_group.lower() in tag for tag in age_tags) or "mixed" in age_tags or "all" in age_tags:
            score += 12.0
        if age_group == "Seniors" and elevation > 1900:
            score -= 8.0
        if days == 1 and d_name.lower() in {"mirik", "kurseong", "lataguri", "lataguri (dooars)", "bagdogra"}:
            score += 18.0
        if days >= 3 and d_name.lower() in {"darjeeling", "gangtok", "pelling", "kalimpong", "lava / rishyap", "lava/rishyap"}:
            score += 14.0
        vibe_lower = (vibe or "").lower()
        vibe_tokens = {
            "nature & wildlife": ("wildlife", "safari", "forest", "sanctuar"),
            "offbeat": ("quiet", "misty", "pine", "relaxed", "hamlet"),
            "relaxed local": ("calm", "lake", "relaxed", "tea", "gentle"),
            "scenic": ("panoramic", "view", "ridge", "kanchenjunga", "waterfall"),
            "adventure": ("trek", "excursion", "trail", "ridge", "kanchenjunga"),
        }.get(vibe_lower, (vibe_lower,))
        if vibe_lower and any(tok and tok in summary_lower for tok in vibe_tokens):
            score += 8.0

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

        option = {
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
            "estimated_total_inr": est_total,
            "estimated_per_person_inr": est_pp,
            "within_budget": est_total <= budget_inr,
            "budget_status": budget_status,
            "recommended_vehicle": _vehicle_for_count(travelers),
            "best_months": dest.get("best_months", "Oct - May"),
            "rush_summary": f"Weekday: {dest.get('weekday_rush', 'Low')} | Weekend: {dest.get('weekend_rush', 'Moderate')}",
            "age_fit_note": age_fit_note,
            "permit_required": bool(dest.get("permit_required", False)),
            "permit_notes": dest.get("permit_notes", "Standard government ID sufficient."),
            "wb_sk_border_note": dest.get("wb_sk_border_note", "No interstate taxi handoff required."),
            "stay_highlight": {
                "name": (stay_pick or {}).get("name", f"Local Homestay in {d_name}"),
                "avg_stay_inr": daily_stay,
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
                f"Matched for {travelers} traveler(s) over {days} day(s) ({age_group} profile) "
                f"at approx INR {est_pp}/person with {budget_status.lower()} economics."
            ),
            "cost_inputs": {
                "base_daily_stay_inr": daily_stay,
                "base_daily_food_per_person_inr": daily_food_pp,
                "base_daily_transport_inr": daily_transport_group,
                "base_activities_per_person_inr": daily_activities_pp,
            },
        }
        scored.append((score, option, dest))

    scored.sort(key=lambda x: x[0], reverse=True)
    if not scored:
        return []

    # Pick 3 distinct options: 1 lowest-cost local pick + 2 top-scoring distinct picks
    by_cost = sorted(scored, key=lambda x: x[1]["estimated_total_inr"])
    chosen: List[Dict[str, Any]] = []
    used_ids = set()

    budget_pick = dict(by_cost[0][1])
    budget_pick["tier_label"] = "Option 1: Pocket-Friendly Local"
    chosen.append(budget_pick)
    used_ids.add(budget_pick["destination_id"])

    tier_names = ["Option 2: Balanced Escape", "Option 3: Scenic Highlight"]
    for _, opt, _ in scored:
        if opt["destination_id"] in used_ids:
            continue
        copy_opt = dict(opt)
        copy_opt["tier_label"] = tier_names[len(chosen) - 1]
        chosen.append(copy_opt)
        used_ids.add(copy_opt["destination_id"])
        if len(chosen) >= 3:
            break

    return chosen
