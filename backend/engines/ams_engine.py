"""Deterministic F30 Elevation and AMS Acclimatization Guard engine (100% offline)."""

from __future__ import annotations

from functools import lru_cache
import json
import math
from pathlib import Path
import re
from typing import Any

from engines.intelligence_models import (
    AmsAssessmentRequest,
    AmsAssessmentResponse,
    AmsRiskLevel,
    AmsWarningFlag,
    ElevationProfilePoint,
)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
WAYPOINTS_PATH = DATA_DIR / "corridor_waypoints.json"
SEED_PATH = DATA_DIR / "north_bengal_seed.json"

_SLEEP_WATCH_THRESHOLD_M = 2500
_MAX_SAFE_SLEEP_GAIN_M = 800
_EXTREME_ALTITUDE_M = 3500
_HIGH_ALERT_EXCURSION_M = 4200
_COLD_NIGHT_THRESHOLD_C = 2
_PLAINS_BASELINE_M = 122
_LAPSE_RATE_C_PER_KM = 6.5
_DEFAULT_FALLBACK_ELEVATION_M = 1600

# Additional verified regional anchors absent from corridor_waypoints/seed files.
_EXTRA_ELEVATION_ANCHORS_M: dict[str, int] = {
    "njp": 116,
    "new jalpaiguri": 116,
    "jaldapara": 100,
    "madarihat": 100,
    "gorumara": 105,
    "namchi": 1675,
    "lava": 2100,
    "rishyap": 2591,
    "rishop": 2591,
    "manebhanjan tumling": 2970,
    "tumling": 2970,
    "zuluk": 2865,
    "silk route": 2865,
    "old silk route": 2865,
    "baba mandir": 4000,
    "zero point": 4660,
}

# Canonical aliases mapping free-text place names to elevation table keys.
_PLACE_ALIASES: dict[str, str] = {
    "siliguri junction": "siliguri",
    "siliguri njp": "siliguri",
    "bagdogra ixb": "bagdogra",
    "bagdogra airport": "bagdogra",
    "new jalpaiguri": "njp",
    "lataguri dooars": "lataguri",
    "lataguri gorumara dooars": "lataguri",
    "gorumara national park": "gorumara",
    "jaldapara national park": "jaldapara",
    "changu": "tsomgo",
    "changu lake": "tsomgo",
    "tsomgo lake": "tsomgo",
    "nathu la": "nathula",
    "nathula pass": "nathula",
    "gurudongmar lake": "gurudongmar",
    "yumthang valley": "yumthang",
    "lachung yumthang": "lachung",
    "lachung yumthang valley": "lachung",
    "sandakphu summit": "sandakphu",
    "upper pelling": "pelling",
    "lava rishyap": "lava rishyap",
}

_EXCURSION_TOKENS: tuple[str, ...] = (
    "day excursion",
    "day trip",
    "gurudongmar",
    "nathula",
    "nathu la",
    "tsomgo",
    "changu",
    "yumthang",
    "baba mandir",
    "zero point",
)

_MEDICAL_HUB_KEYWORDS: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "hosp_stnm_gangtok",
        (
            "gangtok",
            "pelling",
            "namchi",
            "chungthang",
            "mangan",
            "lachen",
            "lachung",
            "yumthang",
            "tsomgo",
            "changu",
            "nathula",
            "nathu la",
            "gurudongmar",
            "zuluk",
            "baba mandir",
            "zero point",
            "rangpo",
            "melli",
            "sikkim",
        ),
    ),
    (
        "hosp_darjeeling_eden",
        (
            "darjeeling",
            "mirik",
            "sandakphu",
            "manebhanjan",
            "tumling",
            "ghoom",
            "ghum",
            "sonada",
            "lepchajagat",
        ),
    ),
    (
        "hosp_kalimpong_district",
        ("kalimpong", "lava", "rishyap", "rishop", "pedong", "deolo"),
    ),
    (
        "hosp_kurseong_sdh",
        ("kurseong", "pankhabari", "tindharia"),
    ),
    (
        "hosp_malbazar_ssh",
        ("lataguri", "gorumara", "dooars", "jaldapara", "chalsa", "murti", "malbazar", "gorubathan", "madarihat"),
    ),
)

_PAREN_RE = re.compile(r"\([^)]*\)")
_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


def _clean_text(value: str) -> str:
    return _NON_ALNUM_RE.sub(" ", value.lower()).strip()


def _strip_parens_and_clean(value: str) -> str:
    return _clean_text(_PAREN_RE.sub(" ", value))


def _round_int(value: float) -> int:
    return int(math.floor(value + 0.5))


@lru_cache(maxsize=1)
def _load_waypoints_dataset() -> dict[str, Any]:
    return json.loads(WAYPOINTS_PATH.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def _load_seed_dataset() -> dict[str, Any]:
    return json.loads(SEED_PATH.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def _build_elevation_table() -> dict[str, int]:
    table: dict[str, int] = dict(_EXTRA_ELEVATION_ANCHORS_M)

    # Seed hubs provide baseline elevations for WB/Dooars/SK towns.
    for dest in _load_seed_dataset().get("destinations", []):
        elev = int(dest["elevation_m"])
        dest_id = _clean_text(str(dest["id"]))
        dest_name = _strip_parens_and_clean(str(dest["name"]))
        table[dest_id] = elev
        table[dest_name] = elev

    # Corridor waypoints elevation anchors and key checkposts override with canonical data.
    anchor_key_by_id: dict[str, str] = {
        "elev_siliguri": "siliguri",
        "elev_kurseong": "kurseong",
        "elev_gangtok": "gangtok",
        "elev_darjeeling": "darjeeling",
        "elev_pelling": "pelling",
        "elev_lachung": "lachung",
        "elev_lachen": "lachen",
        "elev_yumthang": "yumthang",
        "elev_sandakphu": "sandakphu",
        "elev_tsomgo": "tsomgo",
        "elev_nathula": "nathula",
        "elev_gurudongmar": "gurudongmar",
        "chk_rangpo": "rangpo",
        "chk_melli": "melli",
        "chk_chungthang": "chungthang",
        "chk_manebhanjan": "manebhanjan",
        "atm_mangan_bazaar": "mangan",
        "hosp_kalimpong_district": "kalimpong",
    }
    for wp in _load_waypoints_dataset().get("waypoints", []):
        key = anchor_key_by_id.get(str(wp.get("id", "")))
        if key:
            table[key] = int(wp["elevation_m"])

    return table


@lru_cache(maxsize=1)
def _build_hospital_lookup() -> dict[str, str]:
    hospitals: dict[str, str] = {}
    for wp in _load_waypoints_dataset().get("waypoints", []):
        if wp.get("type") == "hospital":
            hospitals[str(wp["id"])] = str(wp["name"])
    return hospitals


def _oxygen_pct(elevation_m: int) -> int:
    ratio = (1.0 - 2.25577e-5 * max(0, elevation_m)) ** 5.25588
    pct = _round_int(100.0 * ratio)
    return max(45, min(100, pct))


def _estimate_night_temp_c(elevation_m: int, travel_month: int) -> int:
    if travel_month in (12, 1, 2):
        base_c = 11.0
    elif travel_month in (3, 4, 11):
        base_c = 17.0
    elif travel_month in (5, 10):
        base_c = 20.0
    else:
        base_c = 24.0
    drop_c = _LAPSE_RATE_C_PER_KM * max(0, elevation_m - _PLAINS_BASELINE_M) / 1000.0
    return _round_int(base_c - drop_c)


def _canonical_place_key(raw: str) -> str:
    cleaned = _strip_parens_and_clean(raw)
    if cleaned in _PLACE_ALIASES:
        return _PLACE_ALIASES[cleaned]
    return cleaned


def _lookup_elevation(raw_stop: str) -> tuple[int, bool]:
    """Return (elevation_m, is_fallback)."""
    table = _build_elevation_table()
    full_clean = _clean_text(raw_stop)
    stripped = _strip_parens_and_clean(raw_stop)

    for candidate in (stripped, full_clean, _PLACE_ALIASES.get(stripped, ""), _PLACE_ALIASES.get(full_clean, "")):
        if candidate and candidate in table:
            return table[candidate], False

    # Check longest known anchor key appearing cleanly as a phrase token.
    padded = f" {stripped} "
    for key in sorted(table.keys(), key=len, reverse=True):
        if len(key) >= 4 and f" {key} " in padded:
            return table[key], False

    return _DEFAULT_FALLBACK_ELEVATION_M, True


def _nearest_medical_hub(destination: str) -> str:
    hospitals = _build_hospital_lookup()
    dest_clean = _clean_text(destination)
    for hosp_id, keywords in _MEDICAL_HUB_KEYWORDS:
        if any(kw in dest_clean for kw in keywords):
            if hosp_id in hospitals:
                return hospitals[hosp_id]
    return hospitals.get("hosp_nbmch_siliguri", "North Bengal Medical College & Hospital")


def _is_excursion_stop_name(stop_name: str) -> bool:
    low = stop_name.lower()
    return any(tok in low for tok in _EXCURSION_TOKENS)


def _synthesize_stop_sequence(
    origin: str,
    destination: str,
    days: int,
) -> list[tuple[str, bool]]:
    """Build deterministic (stop_name, is_day_excursion) progression for a destination."""
    dest_key = _canonical_place_key(destination)

    if dest_key == "gurudongmar":
        if days <= 2:
            return [(origin, False), ("Lachen", False), ("Gurudongmar (Day Excursion)", True)]
        return [
            (origin, False),
            ("Gangtok", False),
            ("Lachen", False),
            ("Gurudongmar (Day Excursion)", True),
        ]

    if dest_key in ("lachung", "yumthang"):
        if days <= 2:
            return [(origin, False), ("Lachung", False), ("Yumthang (Day Excursion)", True)]
        return [
            (origin, False),
            ("Gangtok", False),
            ("Lachung", False),
            ("Yumthang (Day Excursion)", True),
        ]

    if dest_key == "nathula":
        return [(origin, False), ("Gangtok", False), ("Nathula Pass (Day Excursion)", True)]

    if dest_key == "tsomgo":
        return [(origin, False), ("Gangtok", False), ("Tsomgo Lake (Day Excursion)", True)]

    if dest_key == "sandakphu":
        if days <= 2:
            return [(origin, False), ("Sandakphu", False)]
        return [(origin, False), ("Manebhanjan / Tumling", False), ("Sandakphu", False)]

    return [(origin, False), (destination, False)]


def _stop_note(
    stop_name: str,
    elevation_m: int,
    sleep_gain_m: int,
    is_day_excursion: bool,
    is_fallback: bool,
) -> str:
    if is_fallback:
        return (
            f"Estimated mid-hill elevation ({elevation_m}m); confirm exact homestay altitude "
            "and cold-weather gear locally."
        )
    if is_day_excursion:
        if elevation_m >= _HIGH_ALERT_EXCURSION_M:
            return "Extreme-altitude day visit; descend before afternoon weather shifts."
        return "Day excursion returning lower to sleep; limit vigorous stair climbs."
    if elevation_m >= _SLEEP_WATCH_THRESHOLD_M and sleep_gain_m > _MAX_SAFE_SLEEP_GAIN_M:
        return (
            f"Rapid sleeping gain (+{sleep_gain_m}m above previous night); "
            "rest, hydrate, and watch for headache or nausea."
        )
    if elevation_m >= _SLEEP_WATCH_THRESHOLD_M:
        return "Above 2,500m AMS watch threshold; keep arrival evening light and warm."
    if elevation_m >= 1200:
        return "Mid-hill acclimatization elevation suitable for relaxed first-night rest."
    return "Plains baseline elevation with full oxygen saturation."


def _build_tips(max_elevation_m: int, traveler_profile: str, overall_risk: AmsRiskLevel) -> list[str]:
    tips = [
        "Drink warm water steadily through the climb and avoid skipping meals.",
        "Walk at a slow, steady pace on arrival day and keep steep stair climbs gentle.",
    ]
    if max_elevation_m >= _SLEEP_WATCH_THRESHOLD_M:
        tips.append(
            "Avoid alcohol and heavy sedatives above 2,500m so nighttime breathing stays clear."
        )
    if overall_risk in ("moderate", "high"):
        tips.append(
            "Descend immediately to lower altitude if persistent headache, vomiting, dizziness, or breathlessness appears."
        )
    if traveler_profile == "Seniors" and max_elevation_m >= 2000:
        tips.append(
            "Keep regular blood-pressure or respiratory medication handy and confirm travel fitness with your doctor."
        )
    elif traveler_profile == "Family" and max_elevation_m >= 2500:
        tips.append(
            "Carry warm fleece layers, hats, and snacks for children; monitor energy levels every 30 minutes above 3,000m."
        )
    return tips[:5]


def evaluate_ams_assessment(req: AmsAssessmentRequest) -> AmsAssessmentResponse:
    """Compute deterministic F30 elevation curve, oxygen drops, night temps, and AMS flags."""
    if req.overnight_stops:
        raw_stops: list[tuple[str, bool]] = []
        first_key = _canonical_place_key(req.overnight_stops[0])
        origin_key = _canonical_place_key(req.origin)
        if first_key != origin_key:
            raw_stops.append((req.origin, False))
        for stop in req.overnight_stops:
            cleaned = stop.strip()
            if not cleaned:
                continue
            raw_stops.append((cleaned, _is_excursion_stop_name(cleaned)))
        if not raw_stops:
            raw_stops = _synthesize_stop_sequence(req.origin, req.destination, req.days)
    else:
        raw_stops = _synthesize_stop_sequence(req.origin, req.destination, req.days)

    elevation_profile: list[ElevationProfilePoint] = []
    flags: list[AmsWarningFlag] = []
    any_fallback = False
    requires_acclimatization = False
    prev_sleep_elevation_m: int | None = None

    for day_number, (stop_name, is_day_excursion) in enumerate(raw_stops):
        elevation_m, is_fallback = _lookup_elevation(stop_name)
        if is_fallback:
            any_fallback = True

        if day_number == 0:
            sleep_gain_m = 0
            if not is_day_excursion:
                prev_sleep_elevation_m = elevation_m
        elif is_day_excursion:
            sleep_gain_m = 0
        else:
            baseline = prev_sleep_elevation_m if prev_sleep_elevation_m is not None else elevation_m
            sleep_gain_m = max(0, elevation_m - baseline)
            prev_sleep_elevation_m = elevation_m

        oxygen_pct = _oxygen_pct(elevation_m)
        night_temp_c = _estimate_night_temp_c(elevation_m, req.travel_month)

        rapid_sleep = (
            not is_day_excursion
            and elevation_m >= _SLEEP_WATCH_THRESHOLD_M
            and sleep_gain_m > _MAX_SAFE_SLEEP_GAIN_M
        )
        if rapid_sleep:
            requires_acclimatization = True
            flags.append(
                AmsWarningFlag(
                    code="rapid_sleep_ascent",
                    severity="alert",
                    day_number=day_number,
                    title=f"Rapid sleeping ascent to {stop_name}",
                    message=(
                        f"Overnight altitude rises by {sleep_gain_m}m to {elevation_m}m "
                        f"(exceeds {_MAX_SAFE_SLEEP_GAIN_M}m safe single-night step above 2,500m)."
                    ),
                    recommended_action=(
                        "Add an intermediate acclimatization night (for example Gangtok or Chungthang) "
                        "and keep Day 1 exertion minimal."
                    ),
                )
            )

        if elevation_m >= _EXTREME_ALTITUDE_M:
            excursion_severity = "alert" if elevation_m >= _HIGH_ALERT_EXCURSION_M else "advisory"
            dwell_window = "30 to 45 minutes" if elevation_m >= _HIGH_ALERT_EXCURSION_M else "60 to 90 minutes"
            flags.append(
                AmsWarningFlag(
                    code="extreme_altitude_excursion",
                    severity=excursion_severity,
                    day_number=day_number,
                    title=f"High-altitude exposure at {stop_name}",
                    message=(
                        f"Effective oxygen drops to {oxygen_pct}% of sea level at {elevation_m}m "
                        f"with estimated night low around {night_temp_c} C."
                    ),
                    recommended_action=(
                        f"Limit peak-zone dwell time to {dwell_window} and return lower before afternoon clouds."
                    ),
                )
            )

        if not is_day_excursion and night_temp_c <= _COLD_NIGHT_THRESHOLD_C:
            flags.append(
                AmsWarningFlag(
                    code="subzero_night_exposure",
                    severity="advisory",
                    day_number=day_number,
                    title=f"Cold night exposure at {stop_name}",
                    message=(
                        f"Estimated overnight temperature is {night_temp_c} C at {elevation_m}m "
                        f"during month {req.travel_month}."
                    ),
                    recommended_action=(
                        "Pack thermals, insulated outer layer, wool cap, gloves, and warm socks."
                    ),
                )
            )

        if elevation_m >= _HIGH_ALERT_EXCURSION_M or rapid_sleep:
            point_risk: AmsRiskLevel = "high"
        elif elevation_m >= _SLEEP_WATCH_THRESHOLD_M or (not is_day_excursion and night_temp_c <= _COLD_NIGHT_THRESHOLD_C):
            point_risk = "moderate"
        else:
            point_risk = "low"

        elevation_profile.append(
            ElevationProfilePoint(
                day_number=day_number,
                stop_name=stop_name,
                elevation_m=elevation_m,
                sleep_gain_m=sleep_gain_m,
                oxygen_pct=oxygen_pct,
                estimated_night_temp_c=night_temp_c,
                risk_level=point_risk,
                is_day_excursion=is_day_excursion,
                note=_stop_note(stop_name, elevation_m, sleep_gain_m, is_day_excursion, is_fallback),
            )
        )

    max_elevation_m = max(p.elevation_m for p in elevation_profile)
    max_sleep_elevation_m = max(
        (p.elevation_m for p in elevation_profile if not p.is_day_excursion),
        default=elevation_profile[0].elevation_m,
    )
    max_single_night_gain_m = max(
        (p.sleep_gain_m for p in elevation_profile if not p.is_day_excursion),
        default=0,
    )
    peak_day = max(elevation_profile, key=lambda p: p.elevation_m).day_number

    if req.traveler_profile == "Seniors" and max_elevation_m >= 2700:
        flags.append(
            AmsWarningFlag(
                code="senior_high_altitude_caution",
                severity="alert" if max_elevation_m >= _EXTREME_ALTITUDE_M else "advisory",
                day_number=peak_day,
                title="Senior high-altitude precaution",
                message=(
                    f"Route reaches {max_elevation_m}m where lower oxygen can stress cardiovascular "
                    "and respiratory reserve for senior travelers."
                ),
                recommended_action=(
                    "Confirm fitness with a physician before ascent and consider staying below 2,200m "
                    "(Gangtok or Pelling) if discomfort arises."
                ),
            )
        )

    if req.traveler_profile == "Family" and max_elevation_m >= _EXTREME_ALTITUDE_M:
        flags.append(
            AmsWarningFlag(
                code="family_child_altitude_caution",
                severity="alert" if max_elevation_m >= _HIGH_ALERT_EXCURSION_M else "advisory",
                day_number=peak_day,
                title="Family and young-child altitude caution",
                message=(
                    f"Peak elevation reaches {max_elevation_m}m; children under 5 years should avoid "
                    "extreme passes such as Gurudongmar and Nathula."
                ),
                recommended_action=(
                    "Keep excursions short, carry warm drinks, and descend immediately if irritability, "
                    "drowsiness, or vomiting appears."
                ),
            )
        )

    if any(f.severity == "alert" for f in flags):
        overall_risk: AmsRiskLevel = "high"
    elif any(f.severity == "advisory" for f in flags) or max_elevation_m >= _SLEEP_WATCH_THRESHOLD_M:
        overall_risk = "moderate"
    else:
        overall_risk = "low"

    return AmsAssessmentResponse(
        origin=req.origin,
        destination=req.destination,
        days=req.days,
        travel_month=req.travel_month,
        traveler_profile=req.traveler_profile,
        is_estimated_fallback=any_fallback,
        max_elevation_m=max_elevation_m,
        max_sleep_elevation_m=max_sleep_elevation_m,
        max_single_night_gain_m=max_single_night_gain_m,
        overall_risk=overall_risk,
        requires_acclimatization_night=requires_acclimatization,
        flags=flags,
        elevation_profile=elevation_profile,
        acclimatization_tips=_build_tips(max_elevation_m, req.traveler_profile, overall_risk),
        nearest_medical_hub=_nearest_medical_hub(req.destination),
    )
