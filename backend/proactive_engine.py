from __future__ import annotations

from datetime import datetime, timedelta, timezone
from functools import lru_cache
import json
import logging
import math
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Tuple
import urllib.error
import urllib.request

from constraint_validator import (
    load_regional_constraints,
    summarize_constraint_badges,
    validate_trip_constraints,
)
from route_engine import (
    CORRIDOR_PROFILES,
    KNOWN_HUBS,
    _estimate_seed_corridor_eta_mins,
)

logger = logging.getLogger(__name__)

_IST_TZ = timezone(timedelta(hours=5, minutes=30))
_SEED_PATH = Path(__file__).resolve().parent / "data" / "north_bengal_seed.json"
_OPEN_METEO_TIMEOUT_S = 4.0

_HEAVY_RAIN_ADVISORY_MM_HR = 12.0
_SEVERE_RAIN_ALERT_MM_HR = 20.0
_LANDSLIDE_CODES = frozenset({65, 82, 95, 96, 99})
_SEVERE_THUNDER_CODES = frozenset({95, 96, 99})

_HIGH_CLOUD_PCT = 80.0
_DENSE_CLOUD_NEXT_DAWN_PCT = 90.0
_FOG_CODES = frozenset({45, 48})
_LOW_VISIBILITY_M = 2000.0
_DENSE_FOG_VISIBILITY_M = 1000.0

_DELAY_ADVISORY_MINS = 45.0
_BYPASS_BUFFER_MIN = 45
_BYPASS_BUFFER_MAX = 90
_STAGING_ROOM_RATE_INR = 1800

_ALT_PREFIX_RE = re.compile(r"^(?:Primary|Alt\s*\d+)\s*:\s*", re.IGNORECASE)

_WEATHER_DESC_BY_CODE = {
    45: "hill fog",
    48: "dense freezing fog",
    65: "heavy rain",
    82: "intense rain showers",
    95: "thunderstorm activity",
    96: "thunderstorm with hail",
    99: "severe thunderstorm with hail",
}


@lru_cache(maxsize=1)
def _load_seed_payload() -> Dict[str, Any]:
    if not _SEED_PATH.exists():
        return {}
    raw = json.loads(_SEED_PATH.read_text(encoding="utf-8"))
    return raw if isinstance(raw, dict) else {}


def _safe_float(value: Any, default: Optional[float] = None) -> Optional[float]:
    if value is None or isinstance(value, bool):
        return default
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return default
    if math.isnan(parsed) or math.isinf(parsed):
        return default
    return parsed


def _safe_int(value: Any, default: int = 0) -> int:
    parsed = _safe_float(value, None)
    if parsed is None:
        return default
    return int(round(parsed))


def _format_hour_ist(hour_float: float) -> str:
    total_mins = int(round(max(0.0, float(hour_float)) * 60))
    day_offset = total_mins // (24 * 60)
    in_day_mins = total_mins % (24 * 60)
    hh = in_day_mins // 60
    mm = in_day_mins % 60
    base = f"{hh:02d}:{mm:02d} IST"
    if day_offset >= 1:
        return f"{base} (next day)"
    return base


def _resolve_place_meta(place_name: str, fallback_to_siliguri: bool = True) -> Dict[str, Any]:
    low = (place_name or "").strip().lower()
    seed = _load_seed_payload()
    destinations = seed.get("destinations", []) if isinstance(seed, dict) else []

    # Exact id or name match first to prevent ambiguous partial hits.
    for entry in destinations:
        if not isinstance(entry, dict):
            continue
        d_id = str(entry.get("id") or "").strip().lower()
        d_name = str(entry.get("name") or "").strip().lower()
        if low and (low == d_id or low == d_name):
            return {
                "lat": float(entry["lat"]),
                "lng": float(entry["lng"]),
                "elevation_m": int(entry["elevation_m"]) if entry.get("elevation_m") is not None else None,
            }

    best_entry: Optional[Dict[str, Any]] = None
    best_len = 0
    for entry in destinations:
        if not isinstance(entry, dict):
            continue
        for candidate in (str(entry.get("id") or "").lower(), str(entry.get("name") or "").lower()):
            if len(candidate) >= 4 and candidate in low and len(candidate) > best_len:
                best_entry = entry
                best_len = len(candidate)
    if best_entry is not None:
        return {
            "lat": float(best_entry["lat"]),
            "lng": float(best_entry["lng"]),
            "elevation_m": int(best_entry["elevation_m"]) if best_entry.get("elevation_m") is not None else None,
        }

    # Fall back to regional constraint profiles for elevation and KNOWN_HUBS for coords.
    ruleset = load_regional_constraints()
    profiles = ruleset.get("destination_profiles", {})
    elev_from_profile: Optional[int] = None
    for key, prof in profiles.items():
        aliases = [str(a).lower() for a in prof.get("aliases", [])]
        candidates = [key.lower(), str(prof.get("name") or "").lower(), *aliases]
        if any(c and (low == c or (len(c) >= 4 and c in low)) for c in candidates):
            if prof.get("elevation_m") is not None:
                elev_from_profile = int(prof["elevation_m"])
            break

    coords: Optional[Tuple[float, float]] = KNOWN_HUBS.get(low)
    if coords is None:
        for hub_key, hub_pt in KNOWN_HUBS.items():
            if len(hub_key) >= 4 and hub_key in low:
                coords = hub_pt
                break

    if coords is not None:
        return {"lat": float(coords[0]), "lng": float(coords[1]), "elevation_m": elev_from_profile}

    if fallback_to_siliguri:
        return {"lat": 26.7271, "lng": 88.3953, "elevation_m": elev_from_profile}
    return {"lat": 27.0410, "lng": 88.2663, "elevation_m": elev_from_profile}


def _resolve_dusk_cutoff(month: int) -> Tuple[float, str, str]:
    ruleset = load_regional_constraints()
    cutoffs = ruleset.get("seasonal_dusk_cutoffs_ist", {})
    for band in cutoffs.values():
        months = [int(m) for m in band.get("months", [])]
        if month in months:
            return float(band["cutoff_hour"]), str(band["cutoff_label"]), str(band["label"])
    return 17.75, "17:45 IST", "Spring/Autumn (Mar-Apr, Sep-Oct)"


def _corridor_risk_rank(risk_text: str) -> int:
    low = (risk_text or "").strip().lower()
    if "low" in low:
        return 0
    if "moderate" in low:
        return 1
    if "high" in low:
        return 2
    return 1


def _strip_alt_prefix(label: str) -> str:
    return _ALT_PREFIX_RE.sub("", (label or "").strip()).strip()


def _estimate_base_eta_mins(
    origin: str,
    destination: str,
    corridor_id: Optional[str],
    orig_meta: Dict[str, Any],
    dest_meta: Dict[str, Any],
) -> float:
    dest_low = destination.lower()
    cid_low = (corridor_id or "").strip().lower()

    if cid_low:
        for key, profiles in CORRIDOR_PROFILES.items():
            if key in dest_low:
                for prof in profiles:
                    pid = str(prof.get("id") or "").lower()
                    pname = str(prof.get("name") or "").lower()
                    if cid_low in pid or cid_low in pname or pid == cid_low:
                        return float(prof["duration_min"])

    dest_elev = int(dest_meta["elevation_m"]) if dest_meta.get("elevation_m") is not None else 1500
    est = _estimate_seed_corridor_eta_mins(
        origin=origin,
        destination=destination,
        origin_lat=orig_meta["lat"],
        origin_lng=orig_meta["lng"],
        dest_lat=dest_meta["lat"],
        dest_lng=dest_meta["lng"],
        dest_elev=dest_elev,
    )
    if est is not None and est > 0:
        return float(est)
    return 180.0 if dest_elev >= 500 else 120.0


def _select_bypass_corridor(
    origin: str,
    destination: str,
    corridor_id: Optional[str],
    is_severe: bool,
) -> Tuple[str, int]:
    dest_low = destination.lower()
    cid_low = (corridor_id or "").strip().lower()

    # 1. Prefer curated corridor profiles from route_engine.
    for key, profiles in CORRIDOR_PROFILES.items():
        if key not in dest_low or len(profiles) < 2:
            continue
        primary_mins = int(profiles[0].get("duration_min") or 160)
        excluded_indices: set[int] = set()
        if cid_low:
            for idx, prof in enumerate(profiles):
                pid = str(prof.get("id") or "").lower()
                pname = str(prof.get("name") or "").lower()
                if cid_low in pid or cid_low in pname or pid == cid_low:
                    excluded_indices.add(idx)
        if not excluded_indices:
            excluded_indices.add(0)

        candidates: List[Tuple[Tuple[int, int, int], str, int]] = []
        for idx, prof in enumerate(profiles):
            if idx in excluded_indices:
                continue
            pid = str(prof.get("id") or "").lower()
            slope = str(prof.get("slope_grade") or "").lower()
            risk_rank = _corridor_risk_rank(str(prof.get("landslide_risk") or "Moderate"))
            steep_penalty = 1 if ("pankhabari" in pid or "very steep" in slope) else 0
            extra_mins = max(0, int(prof.get("duration_min") or primary_mins) - primary_mins)
            candidates.append(((risk_rank, steep_penalty, extra_mins), str(prof["name"]), extra_mins))

        if candidates:
            candidates.sort(key=lambda item: item[0])
            _, best_name, raw_extra = candidates[0]
            raw_buffer = raw_extra + (15 if is_severe else 0)
            buffer_mins = max(_BYPASS_BUFFER_MIN, min(_BYPASS_BUFFER_MAX, raw_buffer))
            return best_name, buffer_mins

    # 2. Check seed corridor alternatives for hubs outside CORRIDOR_PROFILES (Mirik, Lataguri, Pelling).
    seed = _load_seed_payload()
    for corridor in seed.get("corridors", []) or []:
        c_dest = str(corridor.get("destination") or "").strip().lower()
        if not c_dest or (c_dest not in dest_low and not (len(dest_low) >= 4 and dest_low in c_dest)):
            continue
        routes = corridor.get("routes") or []
        if len(routes) < 2:
            continue
        excluded_indices = set()
        if cid_low:
            for idx, rt in enumerate(routes):
                rlabel = str(rt.get("label") or "").lower()
                rtype = str(rt.get("route_type") or "").lower()
                if cid_low in rlabel or cid_low == rtype:
                    excluded_indices.add(idx)
        if not excluded_indices:
            excluded_indices.add(0)

        candidates = []
        for idx, rt in enumerate(routes):
            if idx in excluded_indices:
                continue
            rlabel = _strip_alt_prefix(str(rt.get("label") or "Alternate Corridor"))
            risk_rank = _corridor_risk_rank(str(rt.get("risk_level") or "Moderate"))
            steep_penalty = 1 if ("pankhabari" in rlabel.lower() or "steep" in str(rt.get("road_notes") or "").lower()) else 0
            extra_mins = max(0, int(rt.get("extra_minutes_vs_primary") or 0))
            candidates.append(((risk_rank, steep_penalty, extra_mins), rlabel, extra_mins))

        if candidates:
            candidates.sort(key=lambda item: item[0])
            _, best_name, raw_extra = candidates[0]
            raw_buffer = raw_extra + (15 if is_severe else 0)
            buffer_mins = max(_BYPASS_BUFFER_MIN, min(_BYPASS_BUFFER_MAX, raw_buffer))
            return best_name, buffer_mins

    fallback_name = f"{origin} to {destination} Alternate Regional Road"
    return fallback_name, (75 if is_severe else 60)


def _fetch_open_meteo_current(lat: float, lng: float, timeout_s: float = _OPEN_METEO_TIMEOUT_S) -> Dict[str, Any]:
    capped_timeout = max(0.5, min(_OPEN_METEO_TIMEOUT_S, float(timeout_s)))
    url = (
        f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lng}"
        "&current=temperature_2m,precipitation,rain,cloud_cover,weather_code,visibility"
        "&timezone=Asia%2FKolkata&forecast_days=1"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "PothikTravelCompanion/2.3"})
    with urllib.request.urlopen(req, timeout=capped_timeout) as resp:
        raw_text = resp.read().decode("utf-8")
    parsed = json.loads(raw_text)
    if not isinstance(parsed, dict):
        raise ValueError("Unexpected forecast response structure")
    current = parsed.get("current")
    return current if isinstance(current, dict) else {}


def _normalize_weather_metrics(raw: Dict[str, Any]) -> Dict[str, Any]:
    rain_val = _safe_float(raw.get("rainfall_mm_hr"), None)
    if rain_val is None:
        rain_val = _safe_float(raw.get("rain"), None)
    if rain_val is None:
        rain_val = _safe_float(raw.get("precipitation_mm_hr"), None)

    precip_val = _safe_float(raw.get("precipitation_mm"), None)
    if precip_val is None:
        precip_val = _safe_float(raw.get("precipitation"), None)

    effective_rain = max(0.0, rain_val if rain_val is not None else (precip_val if precip_val is not None else 0.0))
    effective_precip = max(0.0, precip_val if precip_val is not None else effective_rain)

    cloud_val = _safe_float(raw.get("cloud_cover_pct"), None)
    if cloud_val is None:
        cloud_val = _safe_float(raw.get("cloud_cover"), 0.0)
    cloud_cover_pct = max(0.0, min(100.0, cloud_val if cloud_val is not None else 0.0))

    vis_raw = raw.get("visibility_m") if "visibility_m" in raw else raw.get("visibility")
    vis_val = _safe_float(vis_raw, None)
    visibility_m = max(0.0, vis_val) if vis_val is not None else None

    code_raw = raw.get("weather_code") if "weather_code" in raw else raw.get("wmo_code")
    weather_code = max(0, _safe_int(code_raw, 0))

    temp_raw = raw.get("temperature_c") if "temperature_c" in raw else raw.get("temperature_2m")
    temperature_c = _safe_float(temp_raw, None)

    return {
        "rainfall_mm_hr": round(effective_rain, 1),
        "precipitation_mm": round(effective_precip, 1),
        "cloud_cover_pct": round(cloud_cover_pct, 1),
        "visibility_m": round(visibility_m, 1) if visibility_m is not None else None,
        "weather_code": weather_code,
        "temperature_c": round(temperature_c, 1) if temperature_c is not None else None,
    }


def _get_weather_snapshot(
    dest_lat: float,
    dest_lng: float,
    forecast_override: Optional[Dict[str, Any]],
) -> Tuple[Dict[str, Any], str]:
    if forecast_override is not None:
        return _normalize_weather_metrics(dict(forecast_override)), "provided"

    try:
        current = _fetch_open_meteo_current(dest_lat, dest_lng, timeout_s=_OPEN_METEO_TIMEOUT_S)
        if not current:
            return _normalize_weather_metrics({}), "fallback"
        return _normalize_weather_metrics(current), "forecast"
    except Exception as exc:
        logger.debug("Weather lookup unavailable, using calm fallback: %s", exc)
        return _normalize_weather_metrics({}), "fallback"


def _compute_landslide_inr_delta(severity: str, time_buffer_mins: int, vehicle_count: int) -> int:
    base_per_vehicle = 850 if severity == "alert" else 550
    buffer_step_inr = (max(0, time_buffer_mins) // 15) * 100
    return int((base_per_vehicle + buffer_step_inr) * max(1, vehicle_count))


def evaluate_proactive_triggers(
    origin: str,
    destination: str,
    corridor_id: Optional[str] = None,
    days: int = 2,
    travelers: int = 2,
    age_group: str = "Mixed",
    route_eta_mins: Optional[float] = None,
    departure_hour: Optional[float] = None,
    eta_delay_mins: float = 0.0,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    forecast_override: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Evaluate read-only weather and schedule disruption triggers for a corridor leg."""
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    safe_days = max(1, min(30, int(days or 2)))
    safe_travelers = max(1, int(travelers or 2))
    vehicle_count = max(1, math.ceil(safe_travelers / 4))
    room_count = max(1, math.ceil(safe_travelers / 2))
    safe_age_group = (age_group or "Mixed").strip() or "Mixed"
    safe_dep_hour = 8.0 if departure_hour is None else max(0.0, min(23.99, float(departure_hour)))
    safe_delay_mins = max(0.0, float(eta_delay_mins or 0.0))

    ist_now = datetime.now(_IST_TZ)
    checked_at_ist = ist_now.strftime("%d %b %Y, %I:%M %p IST")
    month = ist_now.month if travel_month is None else max(1, min(12, int(travel_month)))

    orig_meta = _resolve_place_meta(clean_origin, fallback_to_siliguri=True)
    dest_meta = _resolve_place_meta(clean_dest, fallback_to_siliguri=False)

    if route_eta_mins is not None:
        base_eta_mins = max(0.0, float(route_eta_mins))
    else:
        base_eta_mins = _estimate_base_eta_mins(clean_origin, clean_dest, corridor_id, orig_meta, dest_meta)
    effective_eta_mins = base_eta_mins + safe_delay_mins

    weather, source = _get_weather_snapshot(dest_meta["lat"], dest_meta["lng"], forecast_override)
    rainfall_mm_hr = float(weather["rainfall_mm_hr"])
    precipitation_mm = float(weather["precipitation_mm"])
    effective_rain = max(rainfall_mm_hr, precipitation_mm)
    cloud_cover_pct = float(weather["cloud_cover_pct"])
    visibility_m = weather["visibility_m"]
    weather_code = int(weather["weather_code"])

    triggers: List[Dict[str, Any]] = []
    recommended_actions: List[str] = []

    # Trigger 1: Monsoon / landslide and severe rain risk.
    if effective_rain >= _HEAVY_RAIN_ADVISORY_MM_HR or weather_code in _LANDSLIDE_CODES:
        is_severe = effective_rain >= _SEVERE_RAIN_ALERT_MM_HR or weather_code in _SEVERE_THUNDER_CODES
        severity = "alert" if is_severe else "advisory"
        bypass_corridor, time_buffer_mins = _select_bypass_corridor(
            clean_origin,
            clean_dest,
            corridor_id,
            is_severe=is_severe,
        )
        inr_delta = _compute_landslide_inr_delta(severity, time_buffer_mins, vehicle_count)

        reason_parts: List[str] = []
        if effective_rain >= _HEAVY_RAIN_ADVISORY_MM_HR:
            reason_parts.append(f"Forecast rainfall reaches {effective_rain:.1f} mm/hr near {clean_dest}")
        if weather_code in _LANDSLIDE_CODES:
            reason_parts.append(f"conditions indicate {_WEATHER_DESC_BY_CODE.get(weather_code, 'heavy rain')}")
        raw_reason = "; ".join(reason_parts)
        reason_text = (
            raw_reason[0].upper() + raw_reason[1:]
            + ". Steep hill cuttings carry elevated rockfall and landslide risk."
        )
        veh_label = "vehicle" if vehicle_count == 1 else "vehicles"
        remediation = (
            f"Preview switching to {bypass_corridor} (+{time_buffer_mins} mins) and hold about "
            f"INR {inr_delta:,} extra for {vehicle_count} {veh_label}. Confirm manually before updating your route."
        )
        triggers.append({
            "code": "LANDSLIDE_WEATHER_RISK",
            "severity": severity,
            "title": "Severe Landslide and Heavy Rain Risk" if is_severe else "Heavy Rain and Landslide Advisory",
            "reason": reason_text,
            "remediation": remediation,
            "bypass_corridor": bypass_corridor,
            "inr_delta_estimate": inr_delta,
            "time_buffer_mins": int(time_buffer_mins),
            "action_type": "SWITCH_BYPASS",
            "suggested_window": None,
            "recommended_departure_shift": None,
        })
        recommended_actions.append(
            f"Review bypass via {bypass_corridor} (+{time_buffer_mins} mins, ~INR {inr_delta:,} for {vehicle_count} {veh_label})."
        )

    # Trigger 2: Golden Window visibility / fog / cloud advisory.
    low_visibility = visibility_m is not None and visibility_m < _LOW_VISIBILITY_M
    fog_present = weather_code in _FOG_CODES
    high_cloud = cloud_cover_pct >= _HIGH_CLOUD_PCT
    if high_cloud or fog_present or low_visibility:
        if fog_present or (visibility_m is not None and visibility_m < _DENSE_FOG_VISIBILITY_M):
            suggested_window = "10:30 - 13:30 IST"
        elif cloud_cover_pct >= _DENSE_CLOUD_NEXT_DAWN_PCT and safe_days >= 2:
            suggested_window = "05:30 - 07:15 IST (next morning)"
        else:
            suggested_window = "10:30 - 13:30 IST"

        vis_parts: List[str] = []
        if high_cloud:
            vis_parts.append(f"cloud cover is {int(round(cloud_cover_pct))}%")
        if fog_present:
            vis_parts.append(f"forecast notes {_WEATHER_DESC_BY_CODE.get(weather_code, 'hill fog')}")
        if low_visibility and visibility_m is not None:
            vis_parts.append(f"visibility drops to {int(round(visibility_m))} m")
        reason_text = (
            "Peak ridge visibility is likely obscured (" + ", ".join(vis_parts) + "). "
            "Early sunrise viewpoints in the valley often clear later in the morning."
        )
        remediation = (
            f"Shift sunrise or ridge stops to {suggested_window} and keep an indoor tea lounge or "
            "monastery backup option ready. No extra cab charge applies for a schedule shift."
        )
        triggers.append({
            "code": "GOLDEN_WINDOW_ADVISORY",
            "severity": "advisory",
            "title": "Low Visibility and Cloud Window Advisory",
            "reason": reason_text,
            "remediation": remediation,
            "bypass_corridor": None,
            "inr_delta_estimate": 0,
            "time_buffer_mins": 0,
            "action_type": "SWAP_VIEWPOINT",
            "suggested_window": suggested_window,
            "recommended_departure_shift": None,
        })
        recommended_actions.append(
            f"Shift exposed ridge viewpoints toward {suggested_window} with an indoor backup."
        )

    # Trigger 3: ETA slippage and seasonal hill dusk cutoff breach.
    dusk_cutoff_hr, dusk_label, season_label = _resolve_dusk_cutoff(month)
    orig_elev = int(orig_meta["elevation_m"]) if orig_meta.get("elevation_m") is not None else 122
    dest_elev = int(dest_meta["elevation_m"]) if dest_meta.get("elevation_m") is not None else 122
    is_hill_leg = max(orig_elev, dest_elev) >= 500
    projected_arrival_hr = safe_dep_hour + (effective_eta_mins / 60.0)
    crosses_dusk = is_hill_leg and (projected_arrival_hr > dusk_cutoff_hr)

    if safe_delay_mins >= _DELAY_ADVISORY_MINS or crosses_dusk:
        severity = "alert" if crosses_dusk else "advisory"
        if crosses_dusk:
            target_arrival_hr = dusk_cutoff_hr - 0.5
            raw_shift_hr = target_arrival_hr - (effective_eta_mins / 60.0)
            floored_shift_hr = math.floor(raw_shift_hr * 2.0) / 2.0
            upper_bound_hr = max(5.5, safe_dep_hour - 0.5)
            clamped_shift_hr = max(5.5, min(upper_bound_hr, floored_shift_hr))
            recommended_shift = _format_hour_ist(clamped_shift_hr)
            inr_delta = int(room_count * _STAGING_ROOM_RATE_INR)
        else:
            shift_hr = 6.5 if safe_dep_hour > 6.5 else 6.0
            recommended_shift = _format_hour_ist(shift_hr)
            inr_delta = 0

        time_buffer_mins = int(round(safe_delay_mins)) if safe_delay_mins > 0 else 30
        delay_clause = (
            f"with a {int(round(safe_delay_mins))}-minute delay "
            if safe_delay_mins > 0
            else ""
        )
        if crosses_dusk:
            room_label = "room" if room_count == 1 else "rooms"
            reason_text = (
                f"Departing at {_format_hour_ist(safe_dep_hour)} {delay_clause}"
                f"({int(round(effective_eta_mins))} mins total drive) places arrival near "
                f"{_format_hour_ist(projected_arrival_hr)}, past the {season_label} hill dusk cutoff of {dusk_label}."
            )
            remediation = (
                f"Shift departure earlier to {recommended_shift} to arrive in daylight. "
                f"If leaving late is unavoidable, budget about INR {inr_delta:,} ({room_count} {room_label}) "
                "for an overnight staging stay before the final climb."
            )
            recommended_actions.append(
                f"Move departure to {recommended_shift} to arrive before {dusk_label} (or hold ~INR {inr_delta:,} staging buffer)."
            )
        else:
            reason_text = (
                f"A {int(round(safe_delay_mins))}-minute corridor delay extends total drive time to "
                f"{int(round(effective_eta_mins))} mins (projected arrival {_format_hour_ist(projected_arrival_hr)})."
            )
            remediation = (
                f"Consider starting around {recommended_shift} and keep a {time_buffer_mins}-minute pace buffer "
                "for checkpost or tea halts. No staging stay cost is added while arriving in daylight."
            )
            recommended_actions.append(
                f"Hold a +{time_buffer_mins}-minute delay buffer or shift departure to {recommended_shift}."
            )

        triggers.append({
            "code": "ETA_DUSK_DELAY",
            "severity": severity,
            "title": "Post-Dusk Hill Arrival Risk" if crosses_dusk else "Corridor Delay Advisory",
            "reason": reason_text,
            "remediation": remediation,
            "bypass_corridor": None,
            "inr_delta_estimate": inr_delta,
            "time_buffer_mins": time_buffer_mins,
            "action_type": "SHIFT_DEPARTURE",
            "suggested_window": None,
            "recommended_departure_shift": recommended_shift,
        })

    # Attach deterministic regional constraint report with delay propagated into route ETA.
    constraint_report = validate_trip_constraints(
        origin=clean_origin,
        destination=clean_dest,
        days=safe_days,
        travelers=safe_travelers,
        age_group=safe_age_group,
        route_eta_mins=effective_eta_mins,
        departure_hour=safe_dep_hour,
        elevation_m=dest_meta["elevation_m"],
        origin_elevation_m=orig_meta["elevation_m"],
        corridor_id=corridor_id,
        travel_month=month,
        travel_weekday=travel_weekday,
    )
    constraint_report["badges"] = summarize_constraint_badges(constraint_report)

    alert_count = sum(1 for item in triggers if item["severity"] == "alert")
    advisory_count = sum(1 for item in triggers if item["severity"] == "advisory")
    total_inr_delta = sum(int(item["inr_delta_estimate"]) for item in triggers)

    if alert_count > 0:
        status = "alert"
        if advisory_count > 0:
            summary = (
                f"{alert_count} alert(s) and {advisory_count} advisory item(s) for "
                f"{clean_origin} to {clean_dest}. Review suggested adjustments before departing."
            )
        else:
            summary = (
                f"{alert_count} proactive alert(s) for {clean_origin} to {clean_dest}. "
                "Review suggested adjustments before departing."
            )
    elif advisory_count > 0:
        status = "advisory"
        summary = (
            f"{advisory_count} proactive advisory item(s) for {clean_origin} to {clean_dest}. "
            "Review previews before changing your plan."
        )
    else:
        status = "clear"
        summary = (
            f"Clear advisory for {clean_origin} to {clean_dest}. "
            "No weather or dusk disruption triggers detected."
        )

    return {
        "status": status,
        "summary": summary,
        "checked_at_ist": checked_at_ist,
        "source": source,
        "triggers": triggers,
        "recommended_actions": recommended_actions,
        "total_inr_delta_estimate": int(total_inr_delta),
        "constraint_report": constraint_report,
    }
