from __future__ import annotations

import json
from pathlib import Path
import re
import sys
from typing import Any, Dict, Optional

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
import planner_engine  # noqa: E402
import route_engine  # noqa: E402
from schemas import ConstraintReport  # noqa: E402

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

_SEED_DATA = json.loads((BACKEND_DIR / "data" / "north_bengal_seed.json").read_text(encoding="utf-8"))
_OFFLINE_HUBS: Dict[str, Dict[str, Any]] = {}
for _d in _SEED_DATA["destinations"]:
    _entry = {
        "name": _d["name"],
        "lat": float(_d["lat"]),
        "lng": float(_d["lng"]),
        "region": _d["region"],
        "elevation_m": int(_d["elevation_m"]),
        "source": "seed",
    }
    _OFFLINE_HUBS[_d["id"].lower()] = _entry
    _OFFLINE_HUBS[_d["name"].lower()] = _entry
_OFFLINE_HUBS["njp"] = {
    "name": "NJP",
    "lat": 26.6860,
    "lng": 88.4426,
    "region": "North Bengal Foothills",
    "elevation_m": 122,
    "source": "seed",
}
_OFFLINE_HUBS["new jalpaiguri"] = _OFFLINE_HUBS["njp"]


def _offline_resolve_location(
    query: str,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> Dict[str, Any]:
    key = (query or "Siliguri").strip().lower()
    if key in _OFFLINE_HUBS:
        return dict(_OFFLINE_HUBS[key])
    for hub_key, hub_val in _OFFLINE_HUBS.items():
        if len(hub_key) >= 4 and (hub_key in key or key in hub_key):
            return dict(hub_val)
    return {
        "name": (query or "Siliguri").strip() or "Siliguri",
        "lat": float(lat) if lat is not None else 26.7271,
        "lng": float(lng) if lng is not None else 88.3953,
        "region": "North Bengal",
        "elevation_m": 122,
        "source": "fallback",
    }


def _assert_valid_report(report: Dict[str, Any]) -> ConstraintReport:
    validated = ConstraintReport.model_validate(report)
    assert isinstance(validated.badges, list)
    assert len(validated.badges) >= 1
    assert validated.rules_evaluated >= 1
    serialized = json.dumps(report, ensure_ascii=False)
    assert _EMOJI_PATTERN.search(serialized) is None, f"Emoji detected in report: {serialized}"
    return validated


def _warning_codes(report: Dict[str, Any]) -> set[str]:
    return {w["code"] for w in report["warnings"]}


@pytest.fixture(autouse=True)
def _mock_external_network(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(planner_engine, "GEMINI_API_KEY", "")
    monkeypatch.setattr(planner_engine, "resolve_location", _offline_resolve_location)
    monkeypatch.setattr(planner_engine, "fetch_osrm_routes", lambda *args, **kwargs: [])
    monkeypatch.setattr(planner_engine, "reverse_geocode", lambda *args, **kwargs: {})
    monkeypatch.setattr(route_engine, "resolve_location", _offline_resolve_location)
    monkeypatch.setattr(route_engine, "fetch_osrm_routes", lambda *args, **kwargs: [])
    monkeypatch.setattr(route_engine, "fetch_live_pois", lambda *args, **kwargs: [])


@pytest.fixture()
def client() -> TestClient:
    return TestClient(main.app)


def test_budget_options_legacy_payload_backward_compatible_with_report(client: TestClient) -> None:
    resp = client.post(
        "/api/plan/budget-options",
        json={
            "budget_inr": 14000,
            "travelers": 2,
            "days": 2,
            "age_group": "Youth",
            "origin": "Siliguri",
            "food_pref": "All",
            "vibe": "Scenic",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "options" in body and len(body["options"]) >= 1
    assert "budget_fit" in body
    for opt in body["options"]:
        assert opt["estimated_total_inr"] > 0
        assert opt["estimated_per_person_inr"] > 0
        assert opt["fits_budget"] is True
        assert "constraint_report" in opt
        _assert_valid_report(opt["constraint_report"])


def test_vibe_plan_offline_fallback_attaches_constraint_report(client: TestClient) -> None:
    resp = client.post(
        "/api/plan/vibe",
        json={
            "prompt": "2 day calm trip from Siliguri to Darjeeling for 2 people under 16000",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["parsed_intent"]["parser_source"] == "deterministic"
    assert len(body["options"]) >= 1
    for opt in body["options"]:
        assert "constraint_report" in opt
        _assert_valid_report(opt["constraint_report"])


def test_routes_plan_siliguri_gangtok_flags_wb_sk_border_handoff(client: TestClient) -> None:
    resp = client.post(
        "/api/routes/plan",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "travel_month": 11,
            "departure_hour": 7.0,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["active_route_id"] == "nh10-rangpo-gangtok"
    report = body["constraint_report"]
    _assert_valid_report(report)
    assert "WB_SK_BORDER_HANDOFF" in _warning_codes(report)
    assert report["auto_adjustments"]["extra_buffer_mins"] >= 45


def test_routes_plan_blocked_nh10_reevaluates_active_bypass_eta(client: TestClient) -> None:
    base_resp = client.post(
        "/api/routes/plan",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "age_group": "Seniors",
            "departure_hour": 7.0,
            "travel_month": 11,
        },
    )
    assert base_resp.status_code == 200
    base_body = base_resp.json()
    assert base_body["active_route_id"] == "nh10-rangpo-gangtok"
    _assert_valid_report(base_body["constraint_report"])
    assert "DRIVE_CAP_EXCEEDED" not in _warning_codes(base_body["constraint_report"])

    blocked_resp = client.post(
        "/api/routes/plan",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "blocked_corridor_id": "nh10-rangpo-gangtok",
            "age_group": "Seniors",
            "departure_hour": 7.0,
            "travel_month": 11,
        },
    )
    assert blocked_resp.status_code == 200
    blocked_body = blocked_resp.json()
    assert blocked_body["active_route_id"] != "nh10-rangpo-gangtok"
    active_bypass = next(r for r in blocked_body["routes"] if r["id"] == blocked_body["active_route_id"])
    assert active_bypass["duration_min"] >= 300
    blocked_report = blocked_body["constraint_report"]
    _assert_valid_report(blocked_report)
    assert "DRIVE_CAP_EXCEEDED" in _warning_codes(blocked_report)
    assert "WB_SK_BORDER_HANDOFF" in _warning_codes(blocked_report)
    drive_warn = next(w for w in blocked_report["warnings"] if w["code"] == "DRIVE_CAP_EXCEEDED")
    assert str(active_bypass["duration_min"]) in drive_warn["reason"]


def test_routes_plan_seniors_late_winter_departure_triggers_post_dusk(client: TestClient) -> None:
    resp = client.post(
        "/api/routes/plan",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "age_group": "Seniors",
            "departure_hour": 15.0,
            "travel_month": 12,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    report = body["constraint_report"]
    _assert_valid_report(report)
    assert report["status"] == "violation"
    assert "POST_DUSK_HILL_TRANSIT" in _warning_codes(report)
    assert report["auto_adjustments"]["recommended_departure_hour"] is not None


def test_itinerary_details_bagdogra_and_njp_return_buffer(client: TestClient) -> None:
    ixb_resp = client.post(
        "/api/itinerary/details",
        json={
            "origin": "Bagdogra",
            "destination": "Darjeeling",
            "days": 3,
            "budget_inr": 15000,
            "travelers": 2,
            "travel_month": 10,
            "departure_hour": 7.5,
        },
    )
    assert ixb_resp.status_code == 200
    ixb_report = ixb_resp.json()["constraint_report"]
    _assert_valid_report(ixb_report)
    ixb_warn = next(w for w in ixb_report["warnings"] if w["code"] == "RETURN_TRANSIT_BUFFER")
    assert ixb_warn["severity"] == "advisory"
    assert ixb_warn["time_buffer_mins"] == 120

    njp_resp = client.post(
        "/api/itinerary/details",
        json={
            "origin": "NJP",
            "destination": "Darjeeling",
            "days": 3,
            "budget_inr": 15000,
            "travelers": 2,
            "travel_month": 10,
            "departure_hour": 7.5,
        },
    )
    assert njp_resp.status_code == 200
    njp_report = njp_resp.json()["constraint_report"]
    _assert_valid_report(njp_report)
    njp_warn = next(w for w in njp_report["warnings"] if w["code"] == "RETURN_TRANSIT_BUFFER")
    assert njp_warn["severity"] == "advisory"
    assert njp_warn["time_buffer_mins"] == 90


def test_routes_replan_attaches_valid_constraint_report(client: TestClient) -> None:
    resp = client.post(
        "/api/routes/replan",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "disruption": "pace_fatigue",
            "days_left": 2,
            "travelers": 2,
            "current_route_name": "NH10 Arterial Corridor via Sevoke & Rangpo",
            "requested_changes": ["slower_pace"],
            "travel_month": 11,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "constraint_report" in body
    report = body["constraint_report"]
    _assert_valid_report(report)
    assert "WB_SK_BORDER_HANDOFF" in _warning_codes(report)
    assert "DRIVE_CAP_EXCEEDED" in _warning_codes(report)


def test_all_five_endpoints_schema_and_zero_emoji_invariant(client: TestClient) -> None:
    calls = [
        (
            "/api/plan/budget-options",
            {
                "budget_inr": 16000,
                "travelers": 2,
                "days": 2,
                "age_group": "Family",
                "origin": "Siliguri",
                "travel_month": 11,
                "departure_hour": 7.0,
            },
            "options",
        ),
        (
            "/api/plan/vibe",
            {
                "prompt": "2 day trip from Siliguri to Darjeeling for 2 under 16000",
                "travel_month": 11,
                "departure_hour": 7.0,
            },
            "options",
        ),
        (
            "/api/routes/plan",
            {
                "origin": "Siliguri",
                "destination": "Gangtok",
                "excursions": ["Nathula", "Tsomgo"],
                "travel_weekday": "Monday",
                "lead_time_hours": 12,
                "travel_month": 11,
                "departure_hour": 7.0,
            },
            "top",
        ),
        (
            "/api/itinerary/details",
            {
                "origin": "Bagdogra",
                "destination": "Lataguri (Dooars)",
                "days": 2,
                "budget_inr": 12000,
                "travel_month": 7,
                "departure_hour": 8.0,
            },
            "top",
        ),
        (
            "/api/routes/replan",
            {
                "origin": "Siliguri",
                "destination": "Darjeeling",
                "disruption": "landslide",
                "days_left": 2,
                "travelers": 2,
                "travel_month": 11,
            },
            "top",
        ),
    ]

    for endpoint, payload, location in calls:
        resp = client.post(endpoint, json=payload)
        assert resp.status_code == 200, f"{endpoint} returned {resp.status_code}"
        body = resp.json()
        if location == "options":
            assert len(body["options"]) >= 1
            for opt in body["options"]:
                _assert_valid_report(opt["constraint_report"])
        else:
            validated = _assert_valid_report(body["constraint_report"])
            if endpoint == "/api/routes/plan":
                codes = {w.code for w in validated.warnings}
                assert "NATHULA_CLOSED_DAY" in codes
                assert "SIKKIM_PERMIT_LEAD_TIME" in codes
            if endpoint == "/api/itinerary/details":
                codes = {w.code for w in validated.warnings}
                assert "DOOARS_MONSOON_CLOSURE" in codes
