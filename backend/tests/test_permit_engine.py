"""Deterministic offline pytest suite for the F28 Permit & Checkpost Compliance engine."""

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
from engines.intelligence_models import (  # noqa: E402
    PermitEvaluationRequest,
    PermitEvaluationResponse,
    PermitZoneCatalogResponse,
)
from engines.permit_engine import evaluate_permit_requirements  # noqa: E402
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
        raise AssertionError("Outbound network call attempted during offline permit test.")

    monkeypatch.setattr(urllib.request, "urlopen", _fail)


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Any:
    test_db_path = tmp_path / "test_permit_desk.db"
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
    assert "vpa" not in low, "Forbidden 'vpa' token found in permit payload."
    assert "upi" not in low, "Forbidden 'upi' token found in permit payload."


def test_permit_zones_catalog_endpoint(client: TestClient) -> None:
    resp = client.get("/api/intelligence/permits/zones")
    assert resp.status_code == 200
    _assert_security_and_request_id(resp.headers)

    body = resp.json()
    PermitZoneCatalogResponse.model_validate(body)
    assert body["schema_version"] == "3.0"
    assert body["total_zones"] >= 6
    assert len(body["zones"]) == body["total_zones"]

    by_id = {z["destination_id"]: z for z in body["zones"]}
    assert by_id["nathula_pass"]["closed_weekdays"] == ["Monday", "Tuesday"]
    assert by_id["nathula_pass"]["foreign_eligible"] is False
    assert by_id["nathula_pass"]["aadhaar_alone_accepted_indian"] is False
    assert by_id["lachen_gurudongmar"]["foreign_eligible"] is False
    assert by_id["gorumara_dooars"]["monsoon_closure_window"] == "June 16 to September 15"
    _assert_clean_payload(body)


def test_nathula_indian_thursday_requires_pap_and_rejects_aadhaar(client: TestClient) -> None:
    resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Nathula Pass",
            "nationality": "indian",
            "travelers": 4,
            "travel_month": 11,
            "travel_weekday": "Thu",
            "lead_time_hours": 48,
        },
    )
    assert resp.status_code == 200
    _assert_security_and_request_id(resp.headers)
    body = resp.json()
    PermitEvaluationResponse.model_validate(body)

    assert body["matched_zone_id"] == "nathula_pass"
    assert body["status"] == "permit_required"
    assert body["permit_code"] == "PAP"
    assert body["aadhaar_accepted"] is False
    assert "Voter ID" in body["accepted_ids"]
    assert "Passport" in body["accepted_ids"]
    assert "Driving License" in body["accepted_ids"]
    assert any("Aadhaar" in item for item in body["rejected_ids"])
    assert body["estimated_fee_per_person_inr"] == 400
    assert body["estimated_total_fee_inr"] == 1600
    assert body["wb_sk_handoff_note"] is not None

    alert_codes = {a["code"] for a in body["alerts"]}
    assert "aadhaar_rejected" in alert_codes
    assert "nathula_closed_weekday" not in alert_codes
    assert len(body["checkpost_steps"]) >= 3
    _assert_clean_payload(body)


def test_nathula_monday_and_tuesday_closures_emit_alert(client: TestClient) -> None:
    for weekday in ("Mon", "Tue"):
        resp = client.post(
            "/api/intelligence/permits",
            json={
                "destination": "Nathula Pass",
                "nationality": "indian",
                "travelers": 2,
                "travel_weekday": weekday,
                "lead_time_hours": 48,
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        PermitEvaluationResponse.model_validate(body)
        assert body["status"] == "closed_season"
        closure_alerts = [
            a for a in body["alerts"] if a["code"] == "nathula_closed_weekday"
        ]
        assert len(closure_alerts) == 1
        assert closure_alerts[0]["severity"] == "alert"
        _assert_clean_payload(body)


def test_foreign_national_restricted_at_nathula_and_gurudongmar(client: TestClient) -> None:
    for dest in ("Nathula Pass", "Gurudongmar"):
        resp = client.post(
            "/api/intelligence/permits",
            json={
                "destination": dest,
                "nationality": "foreign",
                "travelers": 2,
                "travel_month": 11,
                "travel_weekday": "Thu",
                "lead_time_hours": 72,
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        PermitEvaluationResponse.model_validate(body)
        assert body["status"] == "restricted_entry"
        assert body["estimated_total_fee_inr"] == 0
        assert body["documents"] == []
        alert_map = {a["code"]: a for a in body["alerts"]}
        assert "foreign_restricted_zone" in alert_map
        assert alert_map["foreign_restricted_zone"]["severity"] == "alert"
        _assert_clean_payload(body)


def test_foreign_solo_rap_rule_and_gangtok_checkposts(client: TestClient) -> None:
    tsomgo_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Tsomgo Lake",
            "nationality": "foreign",
            "travelers": 1,
            "travel_month": 11,
            "lead_time_hours": 48,
        },
    )
    assert tsomgo_resp.status_code == 200
    tsomgo_body = tsomgo_resp.json()
    PermitEvaluationResponse.model_validate(tsomgo_body)
    assert tsomgo_body["status"] == "permit_required"
    assert tsomgo_body["aadhaar_accepted"] is False
    tsomgo_codes = {a["code"] for a in tsomgo_body["alerts"]}
    assert "foreign_solo_rap_rule" in tsomgo_codes

    gangtok_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Gangtok",
            "nationality": "foreign",
            "travelers": 1,
            "travel_month": 11,
            "lead_time_hours": 0,
        },
    )
    assert gangtok_resp.status_code == 200
    gangtok_body = gangtok_resp.json()
    PermitEvaluationResponse.model_validate(gangtok_body)
    assert gangtok_body["status"] == "permit_required"
    assert gangtok_body["permit_code"] == "ILP"
    assert gangtok_body["estimated_total_fee_inr"] == 0
    step_names = " ".join(s["checkpoint_name"] for s in gangtok_body["checkpost_steps"])
    assert "Rangpo" in step_names
    assert "Melli" in step_names
    _assert_clean_payload(gangtok_body)


def test_child_under_5_restriction_at_gurudongmar(client: TestClient) -> None:
    resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Gurudongmar",
            "nationality": "indian",
            "travelers": 3,
            "travel_month": 10,
            "lead_time_hours": 72,
            "includes_child_under_5": True,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    PermitEvaluationResponse.model_validate(body)
    alert_map = {a["code"]: a for a in body["alerts"]}
    assert "child_under_5_restriction" in alert_map
    assert alert_map["child_under_5_restriction"]["severity"] == "alert"
    doc_ids = {d["id"] for d in body["documents"]}
    assert "child-birth-certificate" in doc_ids
    _assert_clean_payload(body)


def test_dooars_monsoon_closure_july_vs_open_november(client: TestClient) -> None:
    july_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Lataguri",
            "nationality": "indian",
            "travelers": 4,
            "travel_month": 7,
            "lead_time_hours": 48,
        },
    )
    assert july_resp.status_code == 200
    july_body = july_resp.json()
    PermitEvaluationResponse.model_validate(july_body)
    assert july_body["status"] == "closed_season"
    july_codes = {a["code"] for a in july_body["alerts"]}
    assert "dooars_monsoon_closure" in july_codes

    nov_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Dooars",
            "nationality": "indian",
            "travelers": 4,
            "travel_month": 11,
            "lead_time_hours": 48,
        },
    )
    assert nov_resp.status_code == 200
    nov_body = nov_resp.json()
    PermitEvaluationResponse.model_validate(nov_body)
    assert nov_body["status"] == "permit_required"
    assert nov_body["permit_code"] == "FOREST_ENTRY"
    assert nov_body["alerts"] == []
    assert nov_body["estimated_fee_per_person_inr"] == 150
    assert nov_body["estimated_total_fee_inr"] == 600
    _assert_clean_payload(nov_body)


def test_lachung_short_lead_time_alert(client: TestClient) -> None:
    resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Lachung",
            "nationality": "indian",
            "travelers": 2,
            "travel_month": 11,
            "lead_time_hours": 6,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    PermitEvaluationResponse.model_validate(body)
    assert body["minimum_lead_time_hours"] == 48
    alert_map = {a["code"]: a for a in body["alerts"]}
    assert "short_lead_time" in alert_map
    assert alert_map["short_lead_time"]["severity"] == "alert"
    _assert_clean_payload(body)


def test_darjeeling_open_corridor_and_unknown_town_fallback(client: TestClient) -> None:
    darj_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Darjeeling",
            "nationality": "indian",
            "travelers": 4,
            "travel_month": 11,
        },
    )
    assert darj_resp.status_code == 200
    darj_body = darj_resp.json()
    PermitEvaluationResponse.model_validate(darj_body)
    assert darj_body["status"] == "no_permit"
    assert darj_body["permit_code"] == "NONE"
    assert darj_body["aadhaar_accepted"] is True
    assert darj_body["is_estimated_fallback"] is False
    assert darj_body["alerts"] == []

    unknown_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Tinchuley Village",
            "nationality": "indian",
            "travelers": 2,
            "travel_month": 11,
        },
    )
    assert unknown_resp.status_code == 200
    unknown_body = unknown_resp.json()
    PermitEvaluationResponse.model_validate(unknown_body)
    assert unknown_body["is_estimated_fallback"] is True
    assert unknown_body["status"] == "no_permit"
    _assert_clean_payload(unknown_body)


def test_determinism_validation_and_oci_rules(client: TestClient) -> None:
    payload = {
        "destination": "Nathula Pass",
        "nationality": "indian",
        "travelers": 4,
        "travel_month": 11,
        "travel_weekday": "Thu",
        "lead_time_hours": 48,
        "includes_child_under_5": False,
    }
    resp_a = client.post("/api/intelligence/permits", json=payload)
    resp_b = client.post("/api/intelligence/permits", json=payload)
    assert resp_a.status_code == 200 and resp_b.status_code == 200
    _assert_security_and_request_id(resp_a.headers)
    direct = evaluate_permit_requirements(
        PermitEvaluationRequest.model_validate(payload)
    ).model_dump()
    assert json.dumps(resp_a.json(), sort_keys=True) == json.dumps(
        resp_b.json(), sort_keys=True
    )
    assert json.dumps(resp_a.json(), sort_keys=True) == json.dumps(
        direct, sort_keys=True
    )

    oci_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Nathula Pass",
            "nationality": "oci_nri",
            "travelers": 2,
        },
    )
    assert oci_resp.status_code == 200
    oci_body = oci_resp.json()
    assert oci_body["status"] == "restricted_entry"
    assert "OCI" in oci_body["summary_note"]
    _assert_clean_payload(oci_body)

    assert client.post(
        "/api/intelligence/permits",
        json={"destination": "   "},
    ).status_code == 422
    assert client.post(
        "/api/intelligence/permits",
        json={"destination": "Gangtok", "travel_month": 13},
    ).status_code == 422
    assert client.post(
        "/api/intelligence/permits",
        json={"destination": "Gangtok", "travelers": 0},
    ).status_code == 422


def test_sandakphu_forest_entry_and_jaldapara_rules(client: TestClient) -> None:
    sandakphu_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Sandakphu",
            "nationality": "indian",
            "travelers": 3,
            "travel_month": 11,
            "lead_time_hours": 30,
        },
    )
    assert sandakphu_resp.status_code == 200
    sandakphu_body = sandakphu_resp.json()
    PermitEvaluationResponse.model_validate(sandakphu_body)
    assert sandakphu_body["matched_zone_id"] == "sandakphu_singalila"
    assert sandakphu_body["status"] == "permit_required"
    assert sandakphu_body["permit_code"] == "FOREST_ENTRY"
    assert sandakphu_body["aadhaar_accepted"] is True
    assert any(
        "Manebhanjan" in s["checkpoint_name"]
        for s in sandakphu_body["checkpost_steps"]
    )
    _assert_clean_payload(sandakphu_body)

    jaldapara_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Jaldapara",
            "nationality": "foreign",
            "travelers": 2,
            "travel_month": 8,
            "lead_time_hours": 24,
        },
    )
    assert jaldapara_resp.status_code == 200
    jaldapara_body = jaldapara_resp.json()
    assert jaldapara_body["status"] == "closed_season"
    assert any(
        a["code"] == "dooars_monsoon_closure" for a in jaldapara_body["alerts"]
    )
    _assert_clean_payload(jaldapara_body)
