from __future__ import annotations

import json
from pathlib import Path
import re
import sys

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import constraint_validator as cv  # noqa: E402

_EMOJI_PATTERN = re.compile(
    "["
    "\U0001F300-\U0001F5FF"
    "\U0001F600-\U0001F64F"
    "\U0001F680-\U0001F6FF"
    "\U0001F700-\U0001F77F"
    "\U0001F780-\U0001F7FF"
    "\U0001F800-\U0001F8FF"
    "\U0001F900-\U0001F9FF"
    "\U0001FA00-\U0001FAFF"
    "\u2600-\u26FF"
    "\u2700-\u27BF"
    "]"
)


def _assert_no_emojis(obj: object) -> None:
    text = json.dumps(obj, ensure_ascii=False)
    assert _EMOJI_PATTERN.search(text) is None, f"Unexpected emoji found in: {text}"


def _warning_codes(report: dict) -> set[str]:
    return {w["code"] for w in report["warnings"]}


def _find_warning(report: dict, code: str) -> dict:
    for warn in report["warnings"]:
        if warn["code"] == code:
            return warn
    raise AssertionError(f"Expected warning code {code}, got {_warning_codes(report)}")


def test_clean_siliguri_darjeeling_morning_youth_verified() -> None:
    report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Darjeeling",
        days=2,
        travelers=3,
        age_group="Youth",
        route_eta_mins=195,
        departure_hour=7.0,
        travel_month=11,
    )
    assert report["status"] == "verified"
    assert report["warnings"] == []
    assert len(report["checks_passed"]) >= 3
    assert report["rules_evaluated"] >= 4
    assert report["auto_adjustments"]["recommended_departure_hour"] is None
    assert report["auto_adjustments"]["extra_buffer_mins"] == 0
    badges = cv.summarize_constraint_badges(report)
    assert badges[0] == "Verified"
    _assert_no_emojis(report)


def test_seniors_exceeding_daily_drive_cap_violation() -> None:
    report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Darjeeling",
        age_group="Seniors",
        route_eta_mins=320,
        departure_hour=7.0,
        travel_month=10,
    )
    assert report["status"] == "violation"
    warn = _find_warning(report, "DRIVE_CAP_EXCEEDED")
    assert warn["severity"] == "violation"
    assert "4.5" in warn["reason"]
    _assert_no_emojis(report)


def test_family_exceeding_daily_drive_cap_violation() -> None:
    report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Kalimpong",
        age_group="Family",
        route_eta_mins=360,
        departure_hour=7.5,
        travel_month=4,
    )
    assert report["status"] == "violation"
    warn = _find_warning(report, "DRIVE_CAP_EXCEEDED")
    assert warn["severity"] == "violation"
    assert "5.5" in warn["reason"]
    _assert_no_emojis(report)


def test_late_afternoon_departure_winter_dusk_violation() -> None:
    report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Darjeeling",
        age_group="Youth",
        departure_hour=15.0,
        route_eta_mins=210,
        travel_month=12,
    )
    assert report["status"] == "violation"
    warn = _find_warning(report, "POST_DUSK_HILL_TRANSIT")
    assert warn["severity"] == "violation"
    assert "17:00 IST" in warn["reason"]
    rec_dep = report["auto_adjustments"]["recommended_departure_hour"]
    assert rec_dep is not None and rec_dep.endswith(" IST")
    hh, mm = rec_dep.replace(" IST", "").split(":")
    rec_hour_float = int(hh) + int(mm) / 60.0
    assert rec_hour_float < 15.0
    assert rec_hour_float + (210 / 60.0) <= 17.0
    _assert_no_emojis(report)


def test_cross_border_wb_sk_rangpo_handoff_flag() -> None:
    report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Gangtok",
        days=3,
        age_group="Youth",
        route_eta_mins=255,
        departure_hour=7.0,
        travel_month=11,
    )
    assert report["status"] == "advisory"
    warn = _find_warning(report, "WB_SK_BORDER_HANDOFF")
    assert warn["severity"] == "advisory"
    assert warn["time_buffer_mins"] >= 45
    assert "Rangpo" in warn["title"] or "Rangpo" in warn["reason"]
    assert report["auto_adjustments"]["extra_buffer_mins"] >= 45
    badges = cv.summarize_constraint_badges(report)
    assert any("WB-SK Handoff" in b for b in badges)
    _assert_no_emojis(report)


def test_sikkim_permit_short_lead_time_violation_and_id_note() -> None:
    report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Gangtok",
        days=3,
        age_group="Youth",
        excursions=["Tsomgo"],
        lead_time_hours=12,
        travel_month=10,
    )
    assert report["status"] == "violation"
    warn = _find_warning(report, "SIKKIM_PERMIT_LEAD_TIME")
    assert warn["severity"] == "violation"
    assert "24" in warn["reason"]
    assert "Aadhaar" in warn["reason"]
    assert "Voter ID" in warn["reason"] or "Voter ID" in warn["remediation"]
    _assert_no_emojis(report)


def test_nathula_closed_on_monday_and_tuesday() -> None:
    for closed_day in ("Monday", "Tuesday"):
        report = cv.validate_trip_constraints(
            origin="Gangtok",
            destination="Gangtok",
            days=2,
            age_group="Youth",
            excursions=["Nathula"],
            travel_weekday=closed_day,
            lead_time_hours=48,
            travel_month=10,
        )
        assert report["status"] == "violation"
        warn = _find_warning(report, "NATHULA_CLOSED_DAY")
        assert warn["severity"] == "violation"
        assert closed_day in warn["title"]
        _assert_no_emojis(report)

    open_report = cv.validate_trip_constraints(
        origin="Gangtok",
        destination="Gangtok",
        days=2,
        age_group="Youth",
        excursions=["Nathula"],
        travel_weekday="Thursday",
        lead_time_hours=48,
        travel_month=10,
    )
    assert "NATHULA_CLOSED_DAY" not in _warning_codes(open_report)


def test_direct_rapid_high_altitude_ascent_violation() -> None:
    report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Gurudongmar",
        days=1,
        age_group="Youth",
        travel_month=5,
        lead_time_hours=48,
    )
    assert report["status"] == "violation"
    warn = _find_warning(report, "HIGH_ALTITUDE_ACCLIMATIZATION")
    assert warn["severity"] == "violation"
    staging = report["auto_adjustments"]["suggested_staging_hub"]
    assert staging is not None
    assert "Gangtok" in staging and "Lachen" in staging
    _assert_no_emojis(report)

    explicit_elev = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="High Ridge Camp",
        days=1,
        elevation_m=5430,
        age_group="Youth",
        travel_month=5,
    )
    assert explicit_elev["status"] == "violation"
    assert "HIGH_ALTITUDE_ACCLIMATIZATION" in _warning_codes(explicit_elev)
    assert explicit_elev["auto_adjustments"]["suggested_staging_hub"] is not None


def test_dooars_monsoon_closure_and_open_season_safari_guidance() -> None:
    july_report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Lataguri (Dooars)",
        days=2,
        age_group="Family",
        route_eta_mins=110,
        departure_hour=8.0,
        travel_month=7,
    )
    assert july_report["status"] == "violation"
    monsoon_warn = _find_warning(july_report, "DOOARS_MONSOON_CLOSURE")
    assert monsoon_warn["severity"] == "violation"
    assert "June 16 to September 15" in monsoon_warn["reason"]
    _assert_no_emojis(july_report)

    nov_report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Lataguri (Dooars)",
        days=2,
        age_group="Family",
        route_eta_mins=110,
        departure_hour=8.0,
        travel_month=11,
    )
    assert "DOOARS_MONSOON_CLOSURE" not in _warning_codes(nov_report)
    safari_warn = _find_warning(nov_report, "DOOARS_SAFARI_WINDOW")
    assert safari_warn["severity"] == "advisory"
    assert "06:00" in safari_warn["reason"] and "14:00" in safari_warn["reason"]
    _assert_no_emojis(nov_report)


def test_return_transit_buffer_njp_and_bagdogra() -> None:
    njp_report = cv.validate_trip_constraints(
        origin="NJP",
        destination="Darjeeling",
        days=3,
        age_group="Family",
        route_eta_mins=195,
        departure_hour=7.0,
        travel_month=10,
        include_return_transit=True,
    )
    njp_warn = _find_warning(njp_report, "RETURN_TRANSIT_BUFFER")
    assert njp_warn["time_buffer_mins"] >= 90
    assert njp_report["auto_adjustments"]["extra_buffer_mins"] >= 90
    _assert_no_emojis(njp_report)

    ixb_report = cv.validate_trip_constraints(
        origin="Bagdogra",
        destination="Darjeeling",
        days=3,
        age_group="Family",
        route_eta_mins=180,
        departure_hour=7.0,
        travel_month=10,
        include_return_transit=True,
    )
    ixb_warn = _find_warning(ixb_report, "RETURN_TRANSIT_BUFFER")
    assert ixb_warn["time_buffer_mins"] == 120
    assert "Bagdogra" in ixb_warn["title"]
    _assert_no_emojis(ixb_report)


def test_unknown_live_geocoded_destination_evaluates_cleanly() -> None:
    report = cv.validate_trip_constraints(
        origin="Siliguri",
        destination="Sittong Orange Village",
        days=2,
        travelers=2,
        age_group="Youth",
        route_eta_mins=150,
        departure_hour=8.0,
        elevation_m=1200,
        travel_month=11,
    )
    assert report["status"] == "verified"
    assert report["warnings"] == []
    assert report["rules_evaluated"] >= 4
    _assert_no_emojis(report)


def test_determinism_seed_alignment_and_zero_emoji_invariant() -> None:
    kwargs = dict(
        origin="Siliguri",
        destination="Pelling",
        corridor_id="siliguri_pelling_melli",
        days=2,
        travelers=4,
        age_group="Family",
        route_eta_mins=300,
        departure_hour=13.5,
        travel_month=1,
        travel_weekday="Monday",
        lead_time_hours=10,
        include_return_transit=True,
        excursions=["Tsomgo", "Nathula"],
    )
    first = cv.validate_trip_constraints(**kwargs)
    second = cv.validate_trip_constraints(**kwargs)
    assert first == second
    assert first["status"] == "violation"
    assert "Melli" in _find_warning(first, "WB_SK_BORDER_HANDOFF")["title"]
    _assert_no_emojis(first)

    # Confirm all 10 seed destination IDs exist in regional_constraints.json.
    seed_data = json.loads((BACKEND_DIR / "data" / "north_bengal_seed.json").read_text(encoding="utf-8"))
    rules_data = cv.load_regional_constraints()
    _assert_no_emojis(rules_data)
    profiles = rules_data["destination_profiles"]
    for dest in seed_data["destinations"]:
        assert dest["id"] in profiles, f"Missing seed hub in regional_constraints.json: {dest['id']}"
        assert profiles[dest["id"]]["elevation_m"] == dest["elevation_m"]
