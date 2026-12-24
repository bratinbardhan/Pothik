from __future__ import annotations

import json
from pathlib import Path
import re
import sys
from typing import Any, Dict

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
import proactive_engine  # noqa: E402
from schemas import ConstraintReport, ProactiveCheckResponse  # noqa: E402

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

_TELEMETRY_PATTERN = re.compile(
    r"\b(open-meteo|wmo|timeout|traceback|json|http|exception|payload|schema|llm|fallback)\b",
    re.IGNORECASE,
)


def _assert_clean_copy(body: Dict[str, Any]) -> ProactiveCheckResponse:
    validated = ProactiveCheckResponse.model_validate(body)
    ConstraintReport.model_validate(body["constraint_report"])
    serialized = json.dumps(body, ensure_ascii=False)
    assert _EMOJI_PATTERN.search(serialized) is None, f"Emoji detected: {serialized}"

    user_texts = [validated.summary, *validated.recommended_actions]
    for trigger in validated.triggers:
        user_texts.extend([trigger.title, trigger.reason, trigger.remediation])
    for text in user_texts:
        assert _TELEMETRY_PATTERN.search(text) is None, f"Telemetry term in copy: {text}"
    return validated


@pytest.fixture()
def client() -> TestClient:
    return TestClient(main.app)


def test_clear_weather_no_delay_early_departure(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _fail_if_called(*args: Any, **kwargs: Any) -> Any:
        raise AssertionError("Network must not be called when forecast_override is provided")

    monkeypatch.setattr(proactive_engine.urllib.request, "urlopen", _fail_if_called)

    resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "days": 2,
            "travelers": 2,
            "departure_hour": 8.0,
            "eta_delay_mins": 0,
            "travel_month": 11,
            "forecast_override": {
                "rainfall_mm_hr": 0.0,
                "cloud_cover_pct": 25,
                "weather_code": 1,
                "visibility_m": 10000,
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    validated = _assert_clean_copy(body)
    assert validated.source == "provided"
    assert validated.status == "clear"
    assert validated.triggers == []
    assert validated.recommended_actions == []
    assert validated.total_inr_delta_estimate == 0
    assert validated.constraint_report.rules_evaluated >= 1


def test_heavy_rain_nh10_gangtok_triggers_landslide_alert(client: TestClient) -> None:
    resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "corridor_id": "NH10",
            "days": 3,
            "travelers": 2,
            "departure_hour": 7.0,
            "eta_delay_mins": 0,
            "travel_month": 7,
            "forecast_override": {
                "rainfall_mm_hr": 22.0,
                "weather_code": 95,
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    validated = _assert_clean_copy(body)
    assert validated.source == "provided"
    assert validated.status == "alert"
    landslide = next((t for t in validated.triggers if t.code == "LANDSLIDE_WEATHER_RISK"), None)
    assert landslide is not None
    assert landslide.severity == "alert"
    assert landslide.action_type == "SWITCH_BYPASS"
    assert landslide.bypass_corridor is not None and len(landslide.bypass_corridor) > 0
    assert "nh10" not in landslide.bypass_corridor.lower()
    assert 45 <= landslide.time_buffer_mins <= 90
    assert landslide.inr_delta_estimate > 0
    assert validated.total_inr_delta_estimate == landslide.inr_delta_estimate


def test_dense_fog_darjeeling_triggers_golden_window_advisory(client: TestClient) -> None:
    resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "days": 2,
            "travelers": 2,
            "departure_hour": 7.0,
            "eta_delay_mins": 0,
            "travel_month": 11,
            "forecast_override": {
                "cloud_cover_pct": 92,
                "weather_code": 45,
                "visibility_m": 800,
                "rainfall_mm_hr": 0.0,
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    validated = _assert_clean_copy(body)
    assert validated.status == "advisory"
    codes = {t.code for t in validated.triggers}
    assert "GOLDEN_WINDOW_ADVISORY" in codes
    assert "LANDSLIDE_WEATHER_RISK" not in codes
    golden = next(t for t in validated.triggers if t.code == "GOLDEN_WINDOW_ADVISORY")
    assert golden.severity == "advisory"
    assert golden.action_type == "SWAP_VIEWPOINT"
    assert golden.suggested_window is not None and "IST" in golden.suggested_window
    assert golden.inr_delta_estimate == 0


def test_delay_pushing_past_winter_dusk_fires_alert_and_propagates_report(client: TestClient) -> None:
    resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "days": 2,
            "travelers": 2,
            "departure_hour": 13.5,
            "eta_delay_mins": 75,
            "travel_month": 12,
            "forecast_override": {
                "rainfall_mm_hr": 0.0,
                "cloud_cover_pct": 20,
                "weather_code": 0,
                "visibility_m": 10000,
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    validated = _assert_clean_copy(body)
    assert validated.status == "alert"
    dusk_trigger = next((t for t in validated.triggers if t.code == "ETA_DUSK_DELAY"), None)
    assert dusk_trigger is not None
    assert dusk_trigger.severity == "alert"
    assert dusk_trigger.action_type == "SHIFT_DEPARTURE"
    assert dusk_trigger.time_buffer_mins == 75
    assert dusk_trigger.inr_delta_estimate > 0
    assert dusk_trigger.recommended_departure_shift is not None
    assert "IST" in dusk_trigger.recommended_departure_shift

    report_codes = {w.code for w in validated.constraint_report.warnings}
    assert validated.constraint_report.status == "violation"
    assert "POST_DUSK_HILL_TRANSIT" in report_codes
    assert len(validated.constraint_report.badges) >= 1


def test_network_failure_degrades_calmly_to_fallback(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _raise_timeout(*args: Any, **kwargs: Any) -> Any:
        raise TimeoutError("Simulated forecast timeout")

    monkeypatch.setattr(proactive_engine.urllib.request, "urlopen", _raise_timeout)

    resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "days": 2,
            "travelers": 2,
            "departure_hour": 8.0,
            "eta_delay_mins": 0,
            "travel_month": 11,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    validated = _assert_clean_copy(body)
    assert validated.source == "fallback"
    assert validated.status == "clear"
    assert validated.triggers == []
    assert validated.total_inr_delta_estimate == 0


def test_vehicle_scaling_for_landslide_detour_inr_delta(client: TestClient) -> None:
    def _detour_delta(travelers: int) -> int:
        resp = client.post(
            "/api/routes/proactive-check",
            json={
                "origin": "Siliguri",
                "destination": "Gangtok",
                "corridor_id": "NH10",
                "travelers": travelers,
                "departure_hour": 7.0,
                "travel_month": 7,
                "forecast_override": {
                    "rainfall_mm_hr": 22.0,
                    "weather_code": 95,
                },
            },
        )
        assert resp.status_code == 200
        landslide = next(t for t in resp.json()["triggers"] if t["code"] == "LANDSLIDE_WEATHER_RISK")
        return int(landslide["inr_delta_estimate"])

    delta_2 = _detour_delta(2)
    delta_4 = _detour_delta(4)
    delta_5 = _detour_delta(5)
    delta_6 = _detour_delta(6)
    assert delta_2 > 0
    assert delta_4 == delta_2
    assert delta_5 == 2 * delta_2
    assert delta_6 == 2 * delta_2


def test_endpoint_contract_schema_validation_and_zero_emoji_invariant(client: TestClient) -> None:
    resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "corridor_id": "NH10",
            "days": 3,
            "travelers": 6,
            "age_group": "Family",
            "departure_hour": 13.5,
            "eta_delay_mins": 75,
            "travel_month": 12,
            "travel_weekday": "Monday",
            "forecast_override": {
                "rainfall_mm_hr": 24.0,
                "weather_code": 95,
                "cloud_cover_pct": 94,
                "visibility_m": 600,
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    validated = _assert_clean_copy(body)
    assert validated.status == "alert"
    codes = {t.code for t in validated.triggers}
    assert codes == {"LANDSLIDE_WEATHER_RISK", "GOLDEN_WINDOW_ADVISORY", "ETA_DUSK_DELAY"}
    assert validated.total_inr_delta_estimate == sum(t.inr_delta_estimate for t in validated.triggers)
    assert len(validated.recommended_actions) == 3

    bad_resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "eta_delay_mins": -10,
            "travel_month": 13,
        },
    )
    assert bad_resp.status_code == 422


def test_advisory_rain_and_delay_without_dusk_breach(client: TestClient) -> None:
    rain_resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "travelers": 2,
            "departure_hour": 7.0,
            "travel_month": 7,
            "forecast_override": {
                "precipitation_mm": 14.0,
                "weather_code": 63,
            },
        },
    )
    assert rain_resp.status_code == 200
    rain_body = _assert_clean_copy(rain_resp.json())
    assert rain_body.status == "advisory"
    landslide = next(t for t in rain_body.triggers if t.code == "LANDSLIDE_WEATHER_RISK")
    assert landslide.severity == "advisory"
    assert 45 <= landslide.time_buffer_mins <= 90

    delay_resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "travelers": 2,
            "departure_hour": 7.0,
            "eta_delay_mins": 50,
            "travel_month": 6,
            "forecast_override": {
                "rainfall_mm_hr": 0.0,
                "cloud_cover_pct": 10,
                "weather_code": 0,
            },
        },
    )
    assert delay_resp.status_code == 200
    delay_body = _assert_clean_copy(delay_resp.json())
    assert delay_body.status == "advisory"
    dusk = next(t for t in delay_body.triggers if t.code == "ETA_DUSK_DELAY")
    assert dusk.severity == "advisory"
    assert dusk.inr_delta_estimate == 0
    assert dusk.time_buffer_mins == 50
    assert delay_body.total_inr_delta_estimate == 0
