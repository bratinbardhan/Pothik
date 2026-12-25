"""Deterministic offline pytest suite for F29 Fare Benchmark and F30 AMS engines."""

from __future__ import annotations

import json
from pathlib import Path
import re
import sys
from typing import Any
import urllib.request

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import db  # noqa: E402
from engines.ams_engine import evaluate_ams_assessment  # noqa: E402
from engines.fare_benchmark_engine import evaluate_fare_benchmark  # noqa: E402
from engines.intelligence_models import (  # noqa: E402
    AmsAssessmentRequest,
    AmsAssessmentResponse,
    FareBenchmarkRequest,
    FareBenchmarkResponse,
    FareRouteCatalogResponse,
)
import main  # noqa: E402

# Use escape sequences so this file contains zero literal emojis.
_EMOJI_RE = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF]")
_LEGACY_HEXES = tuple(
    "#" + suffix for suffix in ("FDFBF7", "2A4356", "D48822", "2E6F40", "C0392B")
)
_LEGACY_HEX_RE = re.compile(
    "(" + "|".join(re.escape(hx) for hx in _LEGACY_HEXES) + r")\b",
    re.IGNORECASE,
)

_EXPECTED_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
}


@pytest.fixture(autouse=True)
def block_network(monkeypatch: pytest.MonkeyPatch) -> None:
    def _fail(*args: Any, **kwargs: Any) -> Any:
        raise AssertionError("Outbound network call attempted during offline intelligence test.")

    monkeypatch.setattr(urllib.request, "urlopen", _fail)


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Any:
    test_db_path = tmp_path / "test_intelligence.db"
    monkeypatch.setattr(db, "DB_PATH", test_db_path)
    monkeypatch.setenv("POTHIK_DISABLE_RATE_LIMIT", "1")
    db.init_db()
    with TestClient(main.app) as test_client:
        yield test_client


def _assert_security_and_request_id(headers: Any) -> None:
    for name, expected in _EXPECTED_SECURITY_HEADERS.items():
        assert headers.get(name) == expected, f"Header '{name}' mismatch: {headers.get(name)!r}"
    request_id = headers.get("X-Request-ID")
    assert request_id is not None and len(request_id.strip()) > 0


def _assert_clean_payload(payload: Any) -> None:
    serialized = json.dumps(payload, ensure_ascii=False)
    low = serialized.lower()
    assert _EMOJI_RE.search(serialized) is None, f"Emoji detected in payload: {serialized}"
    assert "\u20b9" not in serialized, "Raw rupee glyph detected; use 'INR'."
    assert _LEGACY_HEX_RE.search(serialized) is None, "Legacy hex detected in payload."
    assert "vpa" not in low, "Forbidden 'vpa' token found in intelligence payload."
    assert "upi" not in low, "Forbidden 'upi' token found in intelligence payload."


def test_fare_routes_catalog_endpoint(client: TestClient) -> None:
    resp = client.get("/api/intelligence/fares/routes")
    assert resp.status_code == 200
    _assert_security_and_request_id(resp.headers)

    body = resp.json()
    FareRouteCatalogResponse.model_validate(body)
    assert body["schema_version"] == "3.0"
    assert body["currency"] == "INR"
    assert body["total_routes"] >= 12
    assert len(body["routes"]) == body["total_routes"]

    by_id = {r["route_id"]: r for r in body["routes"]}
    assert by_id["siliguri_gangtok"]["cross_border_wb_sk"] is True
    assert by_id["siliguri_gangtok"]["handoff_hub"] == "Rangpo"
    _assert_clean_payload(body)


def test_fare_benchmark_siliguri_darjeeling_peak_four_pax(client: TestClient) -> None:
    resp = client.post(
        "/api/intelligence/fares",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "travelers": 4,
            "travel_month": 11,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    FareBenchmarkResponse.model_validate(body)

    assert body["currency"] == "INR"
    assert body["matched_route_id"] == "siliguri_darjeeling"
    assert body["is_estimated_fallback"] is False
    assert body["season_key"] == "peak_spring_autumn"
    assert body["season_multiplier"] == 1.2
    assert body["recommended_tier"] == "reserved_hatchback"

    tiers = body["tiers"]
    assert [t["tier_id"] for t in tiers] == [
        "shared_sumo_seat",
        "reserved_hatchback",
        "reserved_suv",
    ]
    for tier in tiers:
        assert tier["available"] is True
        assert 0 < tier["per_unit_min_inr"] <= tier["per_unit_max_inr"]
        assert 0 < tier["total_min_inr"] <= tier["total_max_inr"]
        assert 0 < tier["per_person_min_inr"] <= tier["per_person_max_inr"]

    by_id = {t["tier_id"]: t for t in tiers}
    assert by_id["shared_sumo_seat"]["unit_basis"] == "per_seat"
    assert by_id["shared_sumo_seat"]["per_unit_min_inr"] == 360
    assert by_id["shared_sumo_seat"]["per_unit_max_inr"] == 420
    assert by_id["shared_sumo_seat"]["total_min_inr"] == 1440
    assert by_id["shared_sumo_seat"]["total_max_inr"] == 1680

    assert by_id["reserved_hatchback"]["vehicles_needed"] == 1
    assert by_id["reserved_hatchback"]["per_unit_min_inr"] == 3000
    assert by_id["reserved_hatchback"]["per_unit_max_inr"] == 3850

    assert by_id["reserved_suv"]["vehicles_needed"] == 1
    assert by_id["reserved_suv"]["per_unit_min_inr"] == 4200
    assert by_id["reserved_suv"]["per_unit_max_inr"] == 5400


def test_fare_benchmark_siliguri_gangtok_dec_holiday_rangpo_split(client: TestClient) -> None:
    resp = client.post(
        "/api/intelligence/fares",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "travelers": 4,
            "travel_month": 12,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    FareBenchmarkResponse.model_validate(body)

    assert body["cross_border_wb_sk"] is True
    assert body["handoff_hub"] == "Rangpo"
    assert body["season_key"] == "puja_winter_holiday"
    assert body["season_multiplier"] == 1.35
    assert body["recommended_tier"] == "reserved_suv"

    split = body["rangpo_split_inr"]
    assert split is not None
    assert split["handoff_hub"] == "Rangpo"
    assert split["wb_leg_suv_inr"] == 3250
    assert split["sk_leg_suv_inr"] == 3800
    assert split["wb_leg_suv_inr"] + split["sk_leg_suv_inr"] == split["total_suv_inr"]
    assert split["total_suv_inr"] == 7050


def test_fare_benchmark_gangtok_lachung_suv_only(client: TestClient) -> None:
    resp = client.post(
        "/api/intelligence/fares",
        json={
            "origin": "Gangtok",
            "destination": "Lachung",
            "travelers": 4,
            "travel_month": 4,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    FareBenchmarkResponse.model_validate(body)

    assert body["matched_route_id"] == "gangtok_lachung_yumthang"
    assert body["recommended_tier"] == "reserved_suv"

    by_id = {t["tier_id"]: t for t in body["tiers"]}
    assert by_id["shared_sumo_seat"]["available"] is False
    assert by_id["shared_sumo_seat"]["vehicles_needed"] == 0
    assert by_id["shared_sumo_seat"]["total_min_inr"] is None

    assert by_id["reserved_hatchback"]["available"] is False
    assert by_id["reserved_hatchback"]["vehicles_needed"] == 0
    assert by_id["reserved_hatchback"]["total_min_inr"] is None

    assert by_id["reserved_suv"]["available"] is True
    assert by_id["reserved_suv"]["vehicles_needed"] == 1
    assert by_id["reserved_suv"]["total_min_inr"] > 0


def test_fare_benchmark_group_scaling_airport_buffer_and_reverse_route(client: TestClient) -> None:
    # 7 travelers scale to 2 hatchbacks and 2 SUVs (6 pax hill comfort cap).
    seven_pax = client.post(
        "/api/intelligence/fares",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "travelers": 7,
            "travel_month": 11,
        },
    )
    assert seven_pax.status_code == 200
    seven_body = seven_pax.json()
    by_id = {t["tier_id"]: t for t in seven_body["tiers"]}
    assert by_id["reserved_hatchback"]["vehicles_needed"] == 2
    assert by_id["reserved_suv"]["vehicles_needed"] == 2
    assert by_id["shared_sumo_seat"]["vehicles_needed"] == 1
    assert seven_body["recommended_tier"] == "reserved_suv"

    # Bagdogra -> Gangtok reuses Siliguri -> Gangtok with INR 300 airport pickup buffer.
    ixb_resp = client.post(
        "/api/intelligence/fares",
        json={
            "origin": "Bagdogra",
            "destination": "Gangtok",
            "travelers": 4,
            "travel_month": 1,
        },
    )
    assert ixb_resp.status_code == 200
    ixb_body = ixb_resp.json()
    assert ixb_body["matched_route_id"] == "siliguri_gangtok"
    assert ixb_body["season_multiplier"] == 1.0
    ixb_suv = next(t for t in ixb_body["tiers"] if t["tier_id"] == "reserved_suv")
    assert ixb_suv["per_unit_min_inr"] == 5100
    assert "Bagdogra" in ixb_suv["notes"]
    assert ixb_body["rangpo_split_inr"]["wb_leg_suv_inr"] == 2700
    assert ixb_body["rangpo_split_inr"]["sk_leg_suv_inr"] == 2800
    assert ixb_body["rangpo_split_inr"]["total_suv_inr"] == 5500

    # Reverse route Darjeeling -> Siliguri for 2 pax recommends shared Sumo seats.
    rev_resp = client.post(
        "/api/intelligence/fares",
        json={
            "origin": "Darjeeling",
            "destination": "Siliguri",
            "travelers": 2,
            "travel_month": 11,
        },
    )
    assert rev_resp.status_code == 200
    rev_body = rev_resp.json()
    assert rev_body["matched_route_id"] == "siliguri_darjeeling"
    assert rev_body["origin"] == "Darjeeling"
    assert rev_body["destination"] == "Siliguri"
    assert rev_body["recommended_tier"] == "shared_sumo_seat"


def test_fare_benchmark_unknown_destination_fallback(client: TestClient) -> None:
    resp = client.post(
        "/api/intelligence/fares",
        json={
            "origin": "Siliguri",
            "destination": "Lepchajagat Homestay",
            "travelers": 3,
            "travel_month": 2,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    FareBenchmarkResponse.model_validate(body)

    assert body["is_estimated_fallback"] is True
    assert body["matched_route_id"] is None
    assert body["cross_border_wb_sk"] is False
    assert body["rangpo_split_inr"] is None
    assert body["season_key"] == "standard"
    assert body["season_multiplier"] == 1.0
    for tier in body["tiers"]:
        assert tier["available"] is True
        assert 0 < tier["total_min_inr"] <= tier["total_max_inr"]


def test_ams_darjeeling_low_risk_and_nearest_hospital(client: TestClient) -> None:
    resp = client.post(
        "/api/intelligence/ams",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "days": 3,
            "travel_month": 11,
            "traveler_profile": "Youth",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    AmsAssessmentResponse.model_validate(body)

    assert body["overall_risk"] == "low"
    assert body["max_elevation_m"] == 2042
    assert body["max_sleep_elevation_m"] == 2042
    assert body["requires_acclimatization_night"] is False
    assert body["is_estimated_fallback"] is False
    assert "Darjeeling" in body["nearest_medical_hub"]
    assert "District Hospital" in body["nearest_medical_hub"]
    assert body["elevation_profile"][0]["oxygen_pct"] == 99
    assert body["elevation_profile"][1]["oxygen_pct"] == 78
    assert body["flags"] == []


def test_ams_rapid_gurudongmar_high_risk_alerts(client: TestClient) -> None:
    resp = client.post(
        "/api/intelligence/ams",
        json={
            "origin": "Siliguri",
            "destination": "Gurudongmar",
            "days": 2,
            "travel_month": 11,
            "traveler_profile": "Youth",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    AmsAssessmentResponse.model_validate(body)

    assert body["overall_risk"] == "high"
    assert body["requires_acclimatization_night"] is True
    assert body["max_elevation_m"] == 5430
    assert body["max_sleep_elevation_m"] == 2750
    assert body["max_single_night_gain_m"] == 2628
    assert "STNM Hospital" in body["nearest_medical_hub"]

    flag_map = {f["code"]: f for f in body["flags"]}
    assert "rapid_sleep_ascent" in flag_map
    assert flag_map["rapid_sleep_ascent"]["severity"] == "alert"
    assert "extreme_altitude_excursion" in flag_map
    assert flag_map["extreme_altitude_excursion"]["severity"] == "alert"

    final_point = body["elevation_profile"][-1]
    assert final_point["is_day_excursion"] is True
    assert final_point["elevation_m"] == 5430
    assert final_point["oxygen_pct"] == 50


def test_ams_explicit_overnight_stops_gain_arithmetic(client: TestClient) -> None:
    steep_resp = client.post(
        "/api/intelligence/ams",
        json={
            "origin": "Siliguri",
            "destination": "Lachung",
            "days": 3,
            "travel_month": 11,
            "overnight_stops": ["Siliguri", "Gangtok", "Lachung"],
        },
    )
    assert steep_resp.status_code == 200
    steep_body = steep_resp.json()
    assert steep_body["max_single_night_gain_m"] > 800
    assert steep_body["requires_acclimatization_night"] is True
    steep_flags = [f for f in steep_body["flags"] if f["code"] == "rapid_sleep_ascent"]
    assert len(steep_flags) == 1
    assert steep_flags[0]["day_number"] == 2
    assert steep_body["elevation_profile"][2]["sleep_gain_m"] == 1050

    gradual_resp = client.post(
        "/api/intelligence/ams",
        json={
            "origin": "Siliguri",
            "destination": "Lachung",
            "days": 4,
            "travel_month": 11,
            "overnight_stops": ["Siliguri", "Gangtok", "Chungthang", "Lachung"],
        },
    )
    assert gradual_resp.status_code == 200
    gradual_body = gradual_resp.json()
    points = gradual_body["elevation_profile"]
    assert [p["elevation_m"] for p in points] == [122, 1650, 1790, 2700]
    for idx in range(1, len(points)):
        expected_gain = max(0, points[idx]["elevation_m"] - points[idx - 1]["elevation_m"])
        assert points[idx]["sleep_gain_m"] == expected_gain
    assert points[-1]["sleep_gain_m"] == 910
    assert points[-1]["sleep_gain_m"] < 950


def test_ams_profile_alerts_and_seasonal_temp_lapse(client: TestClient) -> None:
    seniors_resp = client.post(
        "/api/intelligence/ams",
        json={
            "origin": "Siliguri",
            "destination": "Nathula",
            "days": 2,
            "travel_month": 11,
            "traveler_profile": "Seniors",
        },
    )
    assert seniors_resp.status_code == 200
    seniors_flags = {f["code"]: f for f in seniors_resp.json()["flags"]}
    assert "senior_high_altitude_caution" in seniors_flags
    assert seniors_flags["senior_high_altitude_caution"]["severity"] == "alert"
    assert "extreme_altitude_excursion" in seniors_flags

    family_resp = client.post(
        "/api/intelligence/ams",
        json={
            "origin": "Siliguri",
            "destination": "Gurudongmar",
            "days": 3,
            "travel_month": 11,
            "traveler_profile": "Family",
        },
    )
    assert family_resp.status_code == 200
    family_flags = {f["code"]: f for f in family_resp.json()["flags"]}
    assert "family_child_altitude_caution" in family_flags
    assert family_flags["family_child_altitude_caution"]["severity"] == "alert"

    dec_resp = client.post(
        "/api/intelligence/ams",
        json={"origin": "Siliguri", "destination": "Darjeeling", "days": 2, "travel_month": 12},
    )
    jul_resp = client.post(
        "/api/intelligence/ams",
        json={"origin": "Siliguri", "destination": "Darjeeling", "days": 2, "travel_month": 7},
    )
    assert dec_resp.status_code == 200 and jul_resp.status_code == 200
    dec_temp = dec_resp.json()["elevation_profile"][1]["estimated_night_temp_c"]
    jul_temp = jul_resp.json()["elevation_profile"][1]["estimated_night_temp_c"]
    assert dec_temp < jul_temp
    dec_codes = {f["code"] for f in dec_resp.json()["flags"]}
    jul_codes = {f["code"] for f in jul_resp.json()["flags"]}
    assert "subzero_night_exposure" in dec_codes
    assert "subzero_night_exposure" not in jul_codes


def test_strict_determinism_both_engines(client: TestClient) -> None:
    fare_payload = {
        "origin": "Siliguri",
        "destination": "Gangtok",
        "travelers": 5,
        "travel_month": 10,
    }
    fare_a = client.post("/api/intelligence/fares", json=fare_payload).json()
    fare_b = client.post("/api/intelligence/fares", json=fare_payload).json()
    fare_direct = evaluate_fare_benchmark(
        FareBenchmarkRequest.model_validate(fare_payload)
    ).model_dump()
    assert json.dumps(fare_a, sort_keys=True) == json.dumps(fare_b, sort_keys=True)
    assert json.dumps(fare_a, sort_keys=True) == json.dumps(fare_direct, sort_keys=True)

    ams_payload = {
        "origin": "Siliguri",
        "destination": "Gurudongmar",
        "days": 3,
        "travel_month": 11,
        "traveler_profile": "Seniors",
    }
    ams_a = client.post("/api/intelligence/ams", json=ams_payload).json()
    ams_b = client.post("/api/intelligence/ams", json=ams_payload).json()
    ams_direct = evaluate_ams_assessment(
        AmsAssessmentRequest.model_validate(ams_payload)
    ).model_dump()
    assert json.dumps(ams_a, sort_keys=True) == json.dumps(ams_b, sort_keys=True)
    assert json.dumps(ams_a, sort_keys=True) == json.dumps(ams_direct, sort_keys=True)


def test_security_headers_request_id_and_payload_hygiene(client: TestClient) -> None:
    fare_resp = client.post(
        "/api/intelligence/fares",
        json={"origin": "Siliguri", "destination": "Gangtok", "travelers": 4, "travel_month": 12},
    )
    assert fare_resp.status_code == 200
    _assert_security_and_request_id(fare_resp.headers)
    _assert_clean_payload(fare_resp.json())

    ams_resp = client.post(
        "/api/intelligence/ams",
        json={
            "origin": "Siliguri",
            "destination": "Gurudongmar",
            "days": 2,
            "travel_month": 12,
            "traveler_profile": "Family",
        },
    )
    assert ams_resp.status_code == 200
    _assert_security_and_request_id(ams_resp.headers)
    _assert_clean_payload(ams_resp.json())


def test_fare_season_override_and_validation_bounds(client: TestClient) -> None:
    override_resp = client.post(
        "/api/intelligence/fares",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "travelers": 2,
            "travel_month": 12,
            "season_override": "off_peak",
        },
    )
    assert override_resp.status_code == 200
    override_body = override_resp.json()
    assert override_body["season_key"] == "off_peak"
    assert override_body["season_multiplier"] == 1.0
    assert override_body["recommended_tier"] == "shared_sumo_seat"

    assert client.post(
        "/api/intelligence/fares",
        json={"origin": "Siliguri", "destination": "   "},
    ).status_code == 422
    assert client.post(
        "/api/intelligence/fares",
        json={"origin": "Siliguri", "destination": "Darjeeling", "travelers": 25},
    ).status_code == 422
    assert client.post(
        "/api/intelligence/ams",
        json={"origin": "Siliguri", "destination": "Darjeeling", "travel_month": 13},
    ).status_code == 422


def test_ams_unknown_stop_fallback_and_medical_hub_mapping(client: TestClient) -> None:
    unknown_resp = client.post(
        "/api/intelligence/ams",
        json={"origin": "Siliguri", "destination": "Lepchajagat Homestay", "days": 2},
    )
    assert unknown_resp.status_code == 200
    unknown_body = unknown_resp.json()
    assert unknown_body["is_estimated_fallback"] is True
    assert unknown_body["overall_risk"] == "low"

    hub_checks = (
        ("Lataguri", "Malbazar Super Speciality Hospital"),
        ("Kalimpong", "Kalimpong District Hospital"),
        ("Kurseong", "Kurseong Sub-Divisional Hospital"),
    )
    for dest, expected_hospital in hub_checks:
        resp = client.post(
            "/api/intelligence/ams",
            json={"origin": "Siliguri", "destination": dest, "days": 2},
        )
        assert resp.status_code == 200
        assert resp.json()["nearest_medical_hub"] == expected_hospital
