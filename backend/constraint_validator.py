from __future__ import annotations

from datetime import datetime, timedelta, timezone
from functools import lru_cache
import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

RULESET_PATH = Path(__file__).resolve().parent / "data" / "regional_constraints.json"
SEED_PATH = Path(__file__).resolve().parent / "data" / "north_bengal_seed.json"

_IST_TZ = timezone(timedelta(hours=5, minutes=30))

_WEEKDAY_MAP = {
    "mon": "Monday",
    "monday": "Monday",
    "tue": "Tuesday",
    "tues": "Tuesday",
    "tuesday": "Tuesday",
    "wed": "Wednesday",
    "wednesday": "Wednesday",
    "thu": "Thursday",
    "thur": "Thursday",
    "thurs": "Thursday",
    "thursday": "Thursday",
    "fri": "Friday",
    "friday": "Friday",
    "sat": "Saturday",
    "saturday": "Saturday",
    "sun": "Sunday",
    "sunday": "Sunday",
}

_SIKKIM_KEYWORDS = (
    "sikkim",
    "gangtok",
    "pelling",
    "namchi",
    "ravangla",
    "lachung",
    "lachen",
    "yumthang",
    "gurudongmar",
    "tsomgo",
    "changu",
    "nathula",
    "nathu la",
    "baba mandir",
    "zuluk",
    "yuksom",
    "singtam",
    "rangpo",
    "melli",
    "jorethang",
    "pakyong",
    "rhenock",
    "rumtek",
    "silk route",
)

_DOOARS_KEYWORDS = (
    "dooars",
    "lataguri",
    "gorumara",
    "jaldapara",
    "chapramari",
    "madarihat",
)

_MELLI_KEYWORDS = (
    "melli",
    "pelling",
    "jorethang",
    "namchi",
    "ravangla",
    "yuksom",
    "darjeeling",
    "singla",
    "west sikkim",
    "south sikkim",
)

_BADGE_SHORT_LABELS = {
    "DRIVE_CAP_EXCEEDED": "Drive Cap Exceeded",
    "POST_DUSK_HILL_TRANSIT": "Post-Dusk Transit",
    "WB_SK_BORDER_HANDOFF": "WB-SK Handoff",
    "SIKKIM_PERMIT_LEAD_TIME": "Permit Lead Time",
    "NATHULA_CLOSED_DAY": "Nathula Closed",
    "HIGH_ALTITUDE_ACCLIMATIZATION": "Altitude Staging",
    "DOOARS_MONSOON_CLOSURE": "Monsoon Closure",
    "DOOARS_SAFARI_WINDOW": "Safari Window",
    "RETURN_TRANSIT_BUFFER": "Return Buffer",
}


@lru_cache(maxsize=1)
def load_regional_constraints() -> Dict[str, Any]:
    """Load and cache the versioned regional constraint ruleset from disk."""
    raw = json.loads(RULESET_PATH.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError("regional_constraints.json must decode to a JSON object")
    return raw


@lru_cache(maxsize=1)
def _load_seed_destinations() -> Dict[str, Dict[str, Any]]:
    """Load seed hub metadata indexed by lowercase id and name for fallback grounding."""
    if not SEED_PATH.exists():
        return {}
    raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    items = raw.get("destinations", []) if isinstance(raw, dict) else []
    indexed: Dict[str, Dict[str, Any]] = {}
    for entry in items:
        if not isinstance(entry, dict):
            continue
        d_id = str(entry.get("id") or "").strip().lower()
        d_name = str(entry.get("name") or "").strip().lower()
        if d_id:
            indexed[d_id] = entry
        if d_name:
            indexed[d_name] = entry
    return indexed


def _format_hour_ist(hour_float: float) -> str:
    clamped = max(0.0, min(23.99, float(hour_float)))
    total_mins = int(round(clamped * 60))
    hh = (total_mins // 60) % 24
    mm = total_mins % 60
    return f"{hh:02d}:{mm:02d} IST"


def _normalize_age_group(age_group: str) -> str:
    low = (age_group or "Mixed").strip().lower()
    if any(tok in low for tok in ("senior", "elder", "grandparent")):
        return "Seniors"
    if any(tok in low for tok in ("family", "kid", "child")):
        return "Family"
    if any(tok in low for tok in ("youth", "student", "college")):
        return "Youth"
    return "Mixed"


def _normalize_weekday(weekday: Optional[str]) -> Optional[str]:
    if not weekday:
        return None
    key = weekday.strip().lower().rstrip(".")
    return _WEEKDAY_MAP.get(key)


def _match_profile(place_text: str, ruleset: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    low = (place_text or "").strip().lower()
    if not low:
        return None

    profiles = ruleset.get("destination_profiles", {})
    # Exact key or alias match first to avoid ambiguous substring hits.
    for key, profile in profiles.items():
        if low == key.lower() or low == str(profile.get("name", "")).lower():
            return profile
        aliases = [str(a).lower() for a in profile.get("aliases", [])]
        if low in aliases:
            return profile

    # Substring match preferring longer alias matches so "Nathula Pass" beats short tokens.
    best_profile: Optional[Dict[str, Any]] = None
    best_len = 0
    for key, profile in profiles.items():
        candidates = [key.lower(), str(profile.get("name", "")).lower()]
        candidates.extend(str(a).lower() for a in profile.get("aliases", []))
        for cand in candidates:
            if len(cand) >= 4 and cand in low and len(cand) > best_len:
                best_profile = profile
                best_len = len(cand)
    return best_profile


def _infer_state(place_text: str, profile: Optional[Dict[str, Any]]) -> str:
    if profile and profile.get("state"):
        return str(profile["state"]).upper()
    low = (place_text or "").strip().lower()
    if any(tok in low for tok in _SIKKIM_KEYWORDS):
        return "SK"
    return "WB"


def _resolve_elevation_m(
    place_text: str,
    explicit_elev: Optional[int],
    profile: Optional[Dict[str, Any]],
    fallback_elev: int,
) -> int:
    if explicit_elev is not None:
        return max(0, int(explicit_elev))
    if profile and profile.get("elevation_m") is not None:
        return max(0, int(profile["elevation_m"]))
    seed_map = _load_seed_destinations()
    low = (place_text or "").strip().lower()
    if low in seed_map and seed_map[low].get("elevation_m") is not None:
        return max(0, int(seed_map[low]["elevation_m"]))
    for key, entry in seed_map.items():
        if len(key) >= 4 and key in low and entry.get("elevation_m") is not None:
            return max(0, int(entry["elevation_m"]))
    return fallback_elev


def _match_permit_zones(
    destination: str,
    excursions: List[str],
    ruleset: Dict[str, Any],
) -> List[Dict[str, Any]]:
    zones = ruleset.get("sikkim_permits", {}).get("zones", [])
    search_items = [destination, *excursions]
    matched: List[Dict[str, Any]] = []
    seen_ids: set[str] = set()

    for raw_text in search_items:
        low = (raw_text or "").strip().lower()
        if not low:
            continue
        for zone in zones:
            z_id = str(zone.get("id") or "")
            if z_id in seen_ids:
                continue
            aliases = [str(a).lower() for a in zone.get("aliases", [])]
            aliases.append(str(zone.get("name", "")).lower())
            if any(alias and alias in low for alias in aliases):
                matched.append(zone)
                seen_ids.add(z_id)
    return matched


def _resolve_dusk_cutoff(month: int, ruleset: Dict[str, Any]) -> Tuple[float, str, str]:
    cutoffs = ruleset.get("seasonal_dusk_cutoffs_ist", {})
    for band in cutoffs.values():
        months = [int(m) for m in band.get("months", [])]
        if month in months:
            cutoff_hr = float(band["cutoff_hour"])
            return cutoff_hr, str(band["cutoff_label"]), str(band["label"])
    return 17.75, "17:45 IST", "Spring/Autumn (Mar-Apr, Sep-Oct)"


def _select_checkpost(
    origin: str,
    destination: str,
    corridor_id: Optional[str],
    ruleset: Dict[str, Any],
) -> Dict[str, Any]:
    checkposts = ruleset.get("checkposts_and_borders", {}).get("checkposts", {})
    combined = f"{origin} {destination} {corridor_id or ''}".lower()
    if any(tok in combined for tok in _MELLI_KEYWORDS):
        return checkposts.get("melli") or checkposts["rangpo"]
    return checkposts["rangpo"]


def _is_dooars_safari_zone(
    destination: str,
    excursions: List[str],
    profile: Optional[Dict[str, Any]],
) -> Tuple[bool, str]:
    combined = " ".join([destination, *excursions]).lower()
    if "jaldapara" in combined or "madarihat" in combined:
        return True, "jaldapara"
    if (profile and profile.get("safari_zone")) or any(tok in combined for tok in _DOOARS_KEYWORDS):
        return True, "gorumara_lataguri"
    return False, ""


def _resolve_return_buffer(
    origin: str,
    destination: str,
    ruleset: Dict[str, Any],
) -> Tuple[int, str]:
    cfg = ruleset.get("transit_return_buffers", {})
    bagdogra_kw = [str(k).lower() for k in cfg.get("bagdogra_keywords", [])]
    njp_kw = [str(k).lower() for k in cfg.get("njp_keywords", [])]
    combined = f"{origin} {destination}".lower()

    if any(tok in combined for tok in bagdogra_kw):
        return int(cfg.get("bagdogra_mins", 120)), "Bagdogra Airport"
    if any(tok in combined for tok in njp_kw):
        return int(cfg.get("njp_mins", 90)), "NJP Railway Station"
    return int(cfg.get("njp_mins", 90)), "NJP Railway Station / Siliguri Hub"


def _make_warning(
    code: str,
    severity: str,
    title: str,
    reason: str,
    remediation: str,
    time_buffer_mins: int = 0,
) -> Dict[str, Any]:
    return {
        "code": code,
        "severity": severity,
        "title": title,
        "reason": reason,
        "remediation": remediation,
        "time_buffer_mins": int(max(0, time_buffer_mins)),
    }


def validate_trip_constraints(
    origin: str,
    destination: str,
    days: int = 2,
    travelers: int = 2,
    age_group: str = "Mixed",
    route_eta_mins: Optional[float] = None,
    departure_hour: Optional[float] = None,
    elevation_m: Optional[int] = None,
    origin_elevation_m: Optional[int] = None,
    corridor_id: Optional[str] = None,
    travel_month: Optional[int] = None,
    travel_weekday: Optional[str] = None,
    lead_time_hours: Optional[float] = None,
    include_return_transit: bool = False,
    excursions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Evaluate deterministic North Bengal, Dooars, and Sikkim rules for a trip leg."""
    ruleset = load_regional_constraints()

    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    clean_dest = (destination or "").strip() or "Unknown Destination"
    safe_days = max(1, int(days or 1))
    _ = max(1, int(travelers or 1))
    norm_age = _normalize_age_group(age_group)
    norm_weekday = _normalize_weekday(travel_weekday)
    clean_excursions = [str(item).strip() for item in (excursions or []) if str(item).strip()]

    dep_hour = 8.0 if departure_hour is None else max(0.0, min(23.99, float(departure_hour)))
    if travel_month is None:
        month = datetime.now(_IST_TZ).month
    else:
        month = max(1, min(12, int(travel_month)))

    orig_profile = _match_profile(clean_origin, ruleset)
    dest_profile = _match_profile(clean_dest, ruleset)
    origin_state = _infer_state(clean_origin, orig_profile)
    dest_state = _infer_state(clean_dest, dest_profile)

    alt_cfg = ruleset.get("altitude_acclimatization", {})
    default_plains_m = int(alt_cfg.get("default_plains_elevation_m", 122))
    eff_origin_elev = _resolve_elevation_m(clean_origin, origin_elevation_m, orig_profile, default_plains_m)
    eff_dest_elev = _resolve_elevation_m(clean_dest, elevation_m, dest_profile, default_plains_m)

    matched_permit_zones = _match_permit_zones(clean_dest, clean_excursions, ruleset)
    target_peak_elev = eff_dest_elev
    peak_label = clean_dest
    for zone in matched_permit_zones:
        z_elev = int(zone.get("elevation_m") or 0)
        if z_elev > target_peak_elev:
            target_peak_elev = z_elev
            peak_label = str(zone.get("name") or peak_label)

    # Also evaluate explicit excursions matching destination profiles (if non-permit high hills).
    for exc in clean_excursions:
        exc_profile = _match_profile(exc, ruleset)
        if exc_profile and int(exc_profile.get("elevation_m") or 0) > target_peak_elev:
            target_peak_elev = int(exc_profile["elevation_m"])
            peak_label = str(exc_profile.get("name") or exc)

    warnings: List[Dict[str, Any]] = []
    checks_passed: List[str] = []
    adjust_notes: List[str] = []
    recommended_departure: Optional[str] = None
    suggested_staging_hub: Optional[str] = None
    extra_buffer_mins = 0
    rules_evaluated = 0

    # Rule 1: WB <-> SK border checkpost and taxi-union handoff.
    rules_evaluated += 1
    border_cfg = ruleset.get("checkposts_and_borders", {})
    border_buffer_mins = int(border_cfg.get("wb_sk_transfer_buffer_mins", 45))
    crosses_wb_sk = (origin_state != dest_state) and ("SK" in (origin_state, dest_state))
    if not crosses_wb_sk:
        for exc in clean_excursions:
            if _infer_state(exc, _match_profile(exc, ruleset)) == "SK" and origin_state == "WB":
                crosses_wb_sk = True
                break

    if crosses_wb_sk:
        cp = _select_checkpost(clean_origin, clean_dest, corridor_id, ruleset)
        cp_name = str(cp.get("name") or "Rangpo Checkpost")
        cp_corridor = str(cp.get("corridor") or "NH10")
        cp_window = cp.get("recommended_crossing_window_ist", {})
        cp_window_label = str(cp_window.get("label") or "06:00 - 19:00 IST")
        handoff_mins = int(cp.get("default_buffer_mins", border_buffer_mins))
        extra_buffer_mins += handoff_mins
        alt_cp_hint = "Melli Checkpost is the alternate crossing for South and West Sikkim." if cp.get("id") == "rangpo" else "Rangpo Checkpost is the primary crossing for East Sikkim via NH10."
        warnings.append(
            _make_warning(
                code="WB_SK_BORDER_HANDOFF",
                severity="advisory",
                title=f"WB-SK Checkpost Handoff at {cp_name}",
                reason=(
                    f"Crossing between {origin_state} ({clean_origin}) and {dest_state} ({clean_dest}) "
                    f"passes {cp_name} on {cp_corridor}. Local taxi-union rules restrict WB-plated cabs "
                    f"from Sikkim sightseeing circuits; plan +{handoff_mins} mins for verification and vehicle change "
                    f"(preferred crossing window: {cp_window_label})."
                ),
                remediation=(
                    f"Book an SK-plated vehicle from Siliguri SNT stand or arrange a pre-booked transfer at {cp_name}. "
                    f"{alt_cp_hint}"
                ),
                time_buffer_mins=handoff_mins,
            )
        )
        adjust_notes.append(f"Added +{handoff_mins} min buffer for {cp_name} border handoff.")
    else:
        checks_passed.append(f"Single-state corridor ({origin_state}) with no WB-SK taxi handoff")

    # Rule 2: Age-calibrated daily hill driving cap.
    drive_caps = ruleset.get("drive_hour_caps_by_age", {})
    caps_by_age = drive_caps.get("caps_hours", {})
    age_cap_hours = float(caps_by_age.get(norm_age, caps_by_age.get("Mixed", 5.5)))
    safe_daylight_target = float(drive_caps.get("safe_daylight_target_hours", 6.5))

    if route_eta_mins is not None:
        rules_evaluated += 1
        safe_eta_mins = max(0.0, float(route_eta_mins))
        drive_hours = safe_eta_mins / 60.0
        if drive_hours > age_cap_hours:
            warnings.append(
                _make_warning(
                    code="DRIVE_CAP_EXCEEDED",
                    severity="violation",
                    title=f"Daily Drive Cap Exceeded ({norm_age})",
                    reason=(
                        f"Estimated transit is {drive_hours:.1f} hrs ({int(round(safe_eta_mins))} mins), "
                        f"exceeding the {age_cap_hours:.1f} hr daily hill-driving cap for {norm_age} travelers."
                    ),
                    remediation=(
                        f"Split the drive with a midway overnight stay (such as Kurseong, Kalimpong, or Gangtok) "
                        f"or choose a destination within {age_cap_hours:.1f} hrs of {clean_origin}."
                    ),
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Consider breaking the {drive_hours:.1f} hr drive to stay within {age_cap_hours:.1f} hrs/day.")
        elif drive_hours > safe_daylight_target:
            warnings.append(
                _make_warning(
                    code="DRIVE_CAP_EXCEEDED",
                    severity="advisory",
                    title="Extended Daylight Hill Transit",
                    reason=(
                        f"Estimated transit is {drive_hours:.1f} hrs, which fits the {norm_age} cap "
                        f"({age_cap_hours:.1f} hrs) but exceeds the {safe_daylight_target:.1f} hr daylight comfort target."
                    ),
                    remediation="Schedule an early departure and add two short rest halts along the ridge.",
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Plan rest breaks for the {drive_hours:.1f} hr hill drive.")
        else:
            checks_passed.append(f"Hill drive duration within {norm_age} cap ({drive_hours:.1f}h / {age_cap_hours:.1f}h)")

    # Rule 3: Seasonal dusk arrival cutoff for hill transit.
    is_hill_leg = max(eff_origin_elev, eff_dest_elev, target_peak_elev) >= 500
    if route_eta_mins is not None and is_hill_leg:
        rules_evaluated += 1
        safe_eta_mins = max(0.0, float(route_eta_mins))
        transit_buffer_for_eta = extra_buffer_mins if crosses_wb_sk else 0
        elapsed_mins = safe_eta_mins + transit_buffer_for_eta
        arrival_hour = dep_hour + (elapsed_mins / 60.0)
        dusk_cutoff_hr, dusk_label, season_label = _resolve_dusk_cutoff(month, ruleset)

        if arrival_hour > dusk_cutoff_hr:
            target_arrival_hr = dusk_cutoff_hr - 0.5
            raw_recommended_dep = target_arrival_hr - (elapsed_mins / 60.0)
            floored_dep = math.floor(raw_recommended_dep * 2.0) / 2.0
            clamped_dep = max(5.5, min(dep_hour - 0.5 if dep_hour >= 6.0 else 5.5, floored_dep))
            recommended_departure = _format_hour_ist(clamped_dep)
            buffer_clause = f" plus {transit_buffer_for_eta} mins border wait" if transit_buffer_for_eta else ""
            remediation_extra = (
                " Because transit exceeds daylight hours even from 05:30 IST, split the journey across two days."
                if raw_recommended_dep < 5.5
                else ""
            )
            warnings.append(
                _make_warning(
                    code="POST_DUSK_HILL_TRANSIT",
                    severity="violation",
                    title="Post-Dusk Hill Arrival",
                    reason=(
                        f"Departing at {_format_hour_ist(dep_hour)} with {int(round(safe_eta_mins))} mins driving"
                        f"{buffer_clause} puts arrival near {_format_hour_ist(arrival_hour)}, past the {season_label} "
                        f"dusk cutoff of {dusk_label}."
                    ),
                    remediation=(
                        f"Shift departure earlier to {recommended_departure} to arrive in daylight with a 30-minute margin."
                        f"{remediation_extra}"
                    ),
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Move departure to {recommended_departure} to clear dusk before {dusk_label}.")
        else:
            checks_passed.append(f"Daylight arrival before {dusk_label} ({_format_hour_ist(arrival_hour)})")

    # Rule 4: Sikkim Protected Area Permit / Restricted Area Permit lead time and ID compliance.
    permit_cfg = ruleset.get("sikkim_permits", {})
    min_lead_hrs = float(permit_cfg.get("min_lead_time_hours", 24))
    id_list = ", ".join(permit_cfg.get("accepted_physical_ids", ["Voter ID", "Passport", "Driving License"]))
    min_photos = int(permit_cfg.get("min_passport_photos", 2))
    aadhaar_note = str(permit_cfg.get("aadhaar_rejected_note") or "")
    is_sikkim_high_alt = dest_state == "SK" and target_peak_elev > 2500
    requires_sikkim_permit = bool(matched_permit_zones) or is_sikkim_high_alt

    if requires_sikkim_permit:
        rules_evaluated += 1
        zone_names = ", ".join(str(z.get("name")) for z in matched_permit_zones) or clean_dest
        if lead_time_hours is not None and float(lead_time_hours) < min_lead_hrs:
            warnings.append(
                _make_warning(
                    code="SIKKIM_PERMIT_LEAD_TIME",
                    severity="violation",
                    title="Sikkim Permit Lead Time Too Short",
                    reason=(
                        f"{zone_names} requires a PAP/RAP filed at least {int(min_lead_hrs)} hours before departure. "
                        f"Current lead time is {float(lead_time_hours):.0f} hours. {aadhaar_note}"
                    ),
                    remediation=(
                        f"Delay the excursion to meet the {int(min_lead_hrs)}-hour filing window via a registered Sikkim operator, "
                        f"and carry original {id_list} plus {min_photos} passport-size photographs per traveler."
                    ),
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Allow at least {int(min_lead_hrs)} hours lead time for {zone_names} permit approval.")
        elif lead_time_hours is None:
            warnings.append(
                _make_warning(
                    code="SIKKIM_PERMIT_LEAD_TIME",
                    severity="advisory",
                    title="Sikkim Permit Filing Reminder",
                    reason=(
                        f"{zone_names} requires a PAP/RAP processed at least {int(min_lead_hrs)} hours prior to departure. "
                        f"{aadhaar_note}"
                    ),
                    remediation=(
                        f"Submit documents to a registered operator at least {int(min_lead_hrs)} hours ahead with original "
                        f"{id_list} and {min_photos} passport-size photographs."
                    ),
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Verify {zone_names} permit filing >= {int(min_lead_hrs)} hours ahead (non-Aadhaar ID).")
        else:
            checks_passed.append(
                f"Sikkim permit lead time verified ({float(lead_time_hours):.0f}h >= {int(min_lead_hrs)}h; carry {id_list})"
            )

    # Rule 5: Nathula Pass weekly closure (Monday and Tuesday).
    nathula_selected = any(str(z.get("id")) == "nathula" for z in matched_permit_zones) or (
        "nathula" in clean_dest.lower() or "nathu la" in clean_dest.lower()
    )
    if nathula_selected:
        rules_evaluated += 1
        closed_days = [str(d) for d in permit_cfg.get("nathula_closed_weekdays", ["Monday", "Tuesday"])]
        if norm_weekday and norm_weekday in closed_days:
            closed_label = " and ".join(closed_days)
            warnings.append(
                _make_warning(
                    code="NATHULA_CLOSED_DAY",
                    severity="violation",
                    title=f"Nathula Pass Closed on {norm_weekday}",
                    reason=(
                        f"Nathula Pass remains closed to tourists every {closed_label}; "
                        f"this leg is scheduled on {norm_weekday}."
                    ),
                    remediation=(
                        "Move the Nathula Pass excursion to Wednesday through Sunday, or visit Tsomgo Lake "
                        "and Baba Mandir instead on permitted days."
                    ),
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Reschedule Nathula Pass away from {norm_weekday} (closed {closed_label}).")
        elif norm_weekday:
            checks_passed.append(f"Nathula Pass open on {norm_weekday}")

    # Rule 6: High-altitude acclimatization and rapid ascent checks.
    rules_evaluated += 1
    max_jump_m = int(alt_cfg.get("max_safe_single_day_jump_m", 2500))
    sensitive_groups = {str(g) for g in alt_cfg.get("sensitive_age_groups", ["Seniors", "Family"])}
    ascent_jump_m = target_peak_elev - eff_origin_elev
    staging_cfg = alt_cfg.get("staging_recommendations", {})

    if target_peak_elev > 3500:
        if target_peak_elev >= 4500:
            rec = staging_cfg.get("north_sikkim_extreme", {})
            rec_hub = str(rec.get("staging_hub") or "Gangtok, then Lachen")
            min_rec_days = int(rec.get("min_recommended_days", 3))
            rec_guidance = str(
                rec.get("guidance")
                or "Stage overnight in Gangtok (~1,650m) and Lachen (~2,750m) before Gurudongmar (~5,430m)."
            )
        else:
            rec = staging_cfg.get("east_sikkim_high", {})
            rec_hub = str(rec.get("staging_hub") or "Gangtok")
            min_rec_days = int(rec.get("min_recommended_days", 2))
            rec_guidance = str(
                rec.get("guidance")
                or "Acclimatize overnight in Gangtok (~1,650m) before ascending above 3,500m."
            )

        rapid_jump_no_staging = eff_origin_elev < 1200 and ascent_jump_m > max_jump_m and safe_days < min_rec_days
        sensitive_rapid = norm_age in sensitive_groups and eff_origin_elev < 2000 and safe_days < min_rec_days

        if rapid_jump_no_staging or sensitive_rapid or (ascent_jump_m > max_jump_m and safe_days == 1):
            suggested_staging_hub = rec_hub
            warnings.append(
                _make_warning(
                    code="HIGH_ALTITUDE_ACCLIMATIZATION",
                    severity="violation",
                    title="Rapid Ascent to Extreme Altitude",
                    reason=(
                        f"{peak_label} sits at {target_peak_elev:,}m, a {ascent_jump_m:,}m climb from "
                        f"{clean_origin} ({eff_origin_elev:,}m) across {safe_days} day(s), exceeding the "
                        f"{max_jump_m:,}m safe single-day ascent threshold."
                    ),
                    remediation=f"{rec_guidance} Avoid rapid climbs for {norm_age} travelers and carry warm layers and hydration.",
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Insert acclimatization staging at {rec_hub} (recommend >= {min_rec_days} days).")
        elif norm_age in sensitive_groups:
            suggested_staging_hub = rec_hub
            warnings.append(
                _make_warning(
                    code="HIGH_ALTITUDE_ACCLIMATIZATION",
                    severity="advisory",
                    title=f"High-Altitude Caution for {norm_age}",
                    reason=(
                        f"{peak_label} reaches {target_peak_elev:,}m (extreme altitude above 3,500m), "
                        f"which can cause oxygen strain for {norm_age} travelers even with staging."
                    ),
                    remediation=(
                        f"Keep excursion time short, hydrate well, confirm doctor clearance where needed, "
                        f"and return to {rec_hub} before afternoon winds."
                    ),
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Monitor altitude pace for {norm_age} travelers above 3,500m.")
        else:
            checks_passed.append(f"Altitude staging window noted for {peak_label} ({target_peak_elev:,}m)")
    elif ascent_jump_m > max_jump_m and safe_days == 1:
        rec = staging_cfg.get("north_sikkim_valley", {})
        rec_hub = str(rec.get("staging_hub") or "Gangtok")
        suggested_staging_hub = rec_hub
        warnings.append(
            _make_warning(
                code="HIGH_ALTITUDE_ACCLIMATIZATION",
                severity="violation",
                title="Rapid High-Altitude Jump",
                reason=(
                    f"Single-day ascent from {eff_origin_elev:,}m to {target_peak_elev:,}m ({peak_label}) "
                    f"gains {ascent_jump_m:,}m, exceeding the {max_jump_m:,}m safe single-day threshold."
                ),
                remediation=f"Add an intermediate acclimatization night at {rec_hub} before climbing further.",
                time_buffer_mins=0,
            )
        )
        adjust_notes.append(f"Stage overnight in {rec_hub} to keep daily ascent <= {max_jump_m:,}m.")
    else:
        checks_passed.append(f"Elevation gain within acclimatization threshold ({target_peak_elev:,}m)")

    # Rule 7: Dooars monsoon closure and safari shift windows.
    is_safari, safari_key = _is_dooars_safari_zone(clean_dest, clean_excursions, dest_profile)
    if is_safari:
        rules_evaluated += 1
        safari_cfg = ruleset.get("dooars_safari_rules", {})
        closure = safari_cfg.get("monsoon_closure", {})
        full_closed = [int(m) for m in closure.get("full_closed_months", [7, 8])]
        partial_closed = [int(m) for m in closure.get("partial_closed_months", [6, 9])]
        closure_label = str(closure.get("label") or "June 16 to September 15")

        if month in full_closed:
            warnings.append(
                _make_warning(
                    code="DOOARS_MONSOON_CLOSURE",
                    severity="violation",
                    title="Dooars Core Safari Monsoon Closure",
                    reason=(
                        f"Gorumara and Jaldapara core forest safari zones are closed from {closure_label} "
                        f"(travel month {month} falls inside the annual monsoon closure)."
                    ),
                    remediation=(
                        "Shift wildlife safari plans to October through May, or focus on tea estates, "
                        "riverside viewpoints, and non-core heritage walks outside forest gates."
                    ),
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Core Dooars safaris are closed {closure_label}; pick Oct-May for jeep entries.")
        elif month in partial_closed:
            warnings.append(
                _make_warning(
                    code="DOOARS_MONSOON_CLOSURE",
                    severity="advisory",
                    title="Partial Monsoon Safari Closure Window",
                    reason=(
                        f"Month {month} overlaps the annual Dooars core-forest closure ({closure_label}). "
                        "Exact opening depends on your travel date."
                    ),
                    remediation=(
                        "Verify exact forest gate dates before booking stays: gates close after June 15 "
                        "and typically reopen on September 16."
                    ),
                    time_buffer_mins=0,
                )
            )
            adjust_notes.append(f"Confirm travel date falls outside {closure_label}.")
        else:
            shift_cfg = safari_cfg.get("shift_windows_ist", {}).get(safari_key, {})
            morning = shift_cfg.get("morning", {})
            afternoon = shift_cfg.get("afternoon", {})
            m_label = str(morning.get("label") or "06:00 - 09:00 IST")
            a_label = str(afternoon.get("label") or "14:00 - 17:00 IST")
            m_cutoff = float(morning.get("entry_cutoff_hour", 8.5))
            a_cutoff = float(afternoon.get("entry_cutoff_hour", 15.5))
            counter_note = str(shift_cfg.get("ticket_counter") or "Confirm slot at the local forest counter.")

            est_arrival = dep_hour + (float(route_eta_mins) / 60.0) if route_eta_mins is not None else dep_hour
            if route_eta_mins is not None and est_arrival > a_cutoff:
                shift_reason = (
                    f"Estimated arrival ({_format_hour_ist(est_arrival)}) misses both morning ({m_label}) "
                    f"and afternoon ({a_label}, last entry {_format_hour_ist(a_cutoff)}) safari cutoffs."
                )
                shift_remediation = (
                    f"Book the next-morning safari gate shift ({m_label}) or depart earlier from {clean_origin}. "
                    f"{counter_note}"
                )
            elif route_eta_mins is not None and est_arrival > m_cutoff:
                shift_reason = (
                    f"Estimated arrival ({_format_hour_ist(est_arrival)}) misses the morning shift ({m_label}) "
                    f"but can target the afternoon shift ({a_label}, entry cutoff {_format_hour_ist(a_cutoff)})."
                )
                shift_remediation = f"Reserve the afternoon entry slot in advance. {counter_note}"
            else:
                shift_reason = (
                    f"Dooars jeep safaris run in strict timed shifts: morning {m_label} and afternoon {a_label} "
                    f"(last entry {_format_hour_ist(a_cutoff)})."
                )
                shift_remediation = f"Pre-book your preferred shift slot and arrive 30 mins early. {counter_note}"

            warnings.append(
                _make_warning(
                    code="DOOARS_SAFARI_WINDOW",
                    severity="advisory",
                    title="Dooars Safari Shift Entry Window",
                    reason=shift_reason,
                    remediation=shift_remediation,
                    time_buffer_mins=30,
                )
            )
            extra_buffer_mins += 30
            adjust_notes.append(f"Align arrival with Dooars safari shifts ({m_label} or {a_label}).")

    # Rule 8: Return transit buffer for NJP Railway Station or Bagdogra Airport.
    if include_return_transit:
        rules_evaluated += 1
        ret_buffer_mins, hub_label = _resolve_return_buffer(clean_origin, clean_dest, ruleset)
        extra_buffer_mins += ret_buffer_mins
        warnings.append(
            _make_warning(
                code="RETURN_TRANSIT_BUFFER",
                severity="advisory",
                title=f"Return Margin for {hub_label}",
                reason=(
                    f"Returning to {hub_label} requires a +{ret_buffer_mins}-minute hill-descent buffer "
                    "to absorb fog, rail crossings, and Siliguri corridor traffic."
                ),
                remediation=(
                    f"Leave the hill town at least {ret_buffer_mins} minutes ahead of standard road ETA "
                    f"before your scheduled connection at {hub_label}."
                ),
                time_buffer_mins=ret_buffer_mins,
            )
        )
        adjust_notes.append(f"Hold +{ret_buffer_mins} min descent margin for {hub_label}.")

    # Derive overall status deterministically.
    if any(w["severity"] == "violation" for w in warnings):
        status = "violation"
    elif warnings:
        status = "advisory"
    else:
        status = "verified"

    violation_count = sum(1 for w in warnings if w["severity"] == "violation")
    advisory_count = sum(1 for w in warnings if w["severity"] == "advisory")
    if status == "verified":
        summary = f"All {rules_evaluated} regional rules passed for {clean_origin} to {clean_dest}."
    elif status == "advisory":
        summary = (
            f"{advisory_count} regional advisory item(s) to plan around for {clean_origin} to {clean_dest}; "
            "no hard rule violations."
        )
    else:
        summary = (
            f"{violation_count} hard rule violation(s) and {advisory_count} advisory item(s) detected "
            f"for {clean_origin} to {clean_dest}."
        )

    return {
        "status": status,
        "summary": summary,
        "checks_passed": checks_passed,
        "warnings": warnings,
        "auto_adjustments": {
            "recommended_departure_hour": recommended_departure,
            "extra_buffer_mins": int(extra_buffer_mins),
            "suggested_staging_hub": suggested_staging_hub,
            "notes": adjust_notes,
        },
        "rules_evaluated": rules_evaluated,
    }


def summarize_constraint_badges(report: Dict[str, Any]) -> List[str]:
    """Return concise, emoji-free badge labels for a constraint validation report."""
    if not isinstance(report, dict):
        return []

    status = str(report.get("status") or "verified")
    warnings = report.get("warnings") or []
    checks_passed = report.get("checks_passed") or []
    badges: List[str] = []

    if status == "verified" and not warnings:
        badges.append("Verified")
        for item in checks_passed[:3]:
            text = str(item).strip()
            if text and text not in badges:
                badges.append(text)
        return badges

    for warn in warnings:
        if not isinstance(warn, dict):
            continue
        code = str(warn.get("code") or "")
        label = _BADGE_SHORT_LABELS.get(code) or str(warn.get("title") or "").strip()
        buf = int(warn.get("time_buffer_mins") or 0)
        if buf > 0 and code in ("WB_SK_BORDER_HANDOFF", "RETURN_TRANSIT_BUFFER"):
            label = f"{label} (+{buf}m)"
        if label and label not in badges:
            badges.append(label)
        if len(badges) >= 5:
            break

    return badges
