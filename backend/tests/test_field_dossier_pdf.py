from __future__ import annotations

import base64
from pathlib import Path
import re
import sys
from typing import Any, Dict, List
import urllib.request
import zlib

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import budget_engine  # noqa: E402
import crew_engine  # noqa: E402
import db  # noqa: E402
import field_dossier_engine  # noqa: E402
import main  # noqa: E402
import proactive_engine  # noqa: E402
from schemas import FieldDossierRequest  # noqa: E402

_EMOJI_PATTERN = re.compile(
    "["
    "\U0001F1E6-\U0001F1FF"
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


def _extract_pdf_text(pdf_bytes: bytes) -> str:
    """Decompress ReportLab PDF content streams (FlateDecode / ASCII85+FlateDecode) via stdlib."""
    chunks: List[str] = []
    for match in re.finditer(rb"stream\r?\n(.*?)(?:\r?\n)?endstream", pdf_bytes, re.DOTALL):
        raw_stream = match.group(1)
        decoded = raw_stream
        stripped = raw_stream.strip()
        try:
            decoded = zlib.decompress(raw_stream)
        except zlib.error:
            if stripped.endswith(b"~>"):
                a85_payload = stripped if stripped.startswith(b"<~") else b"<~" + stripped
                try:
                    unpacked = base64.a85decode(a85_payload, adobe=True)
                    try:
                        decoded = zlib.decompress(unpacked)
                    except zlib.error:
                        decoded = unpacked
                except ValueError:
                    decoded = raw_stream
        chunks.append(decoded.decode("latin-1", errors="ignore"))
    joined = "\n".join(chunks)
    joined = joined.replace(r"\(", "(").replace(r"\)", ")").replace(r"\\", "\\")
    return joined


def _assert_no_emojis_or_rupee(text: str) -> None:
    assert "\u20b9" not in text
    assert _EMOJI_PATTERN.search(text) is None


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    test_db_path = tmp_path / "test_dossier.db"
    monkeypatch.setattr(db, "DB_PATH", test_db_path)
    db.init_db()
    return test_db_path


@pytest.fixture()
def client(isolated_db: Path) -> TestClient:
    with TestClient(main.app) as test_client:
        yield test_client


@pytest.fixture()
def block_network(monkeypatch: pytest.MonkeyPatch) -> None:
    def _fail(*args: Any, **kwargs: Any) -> Any:
        raise AssertionError("Outbound network call attempted during offline Field Dossier PDF generation.")

    monkeypatch.setattr(urllib.request, "urlopen", _fail)
    monkeypatch.setattr(proactive_engine, "_fetch_open_meteo_current", _fail)


def test_minimal_request_returns_offline_pdf(client: TestClient, block_network: None) -> None:
    resp = client.post(
        "/api/dossier/export",
        json={"origin": "Siliguri", "destination": "Darjeeling"},
    )
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("application/pdf")
    assert resp.headers.get("x-pothik-dossier-version") == "v2.5"
    disposition = resp.headers.get("content-disposition", "")
    assert "attachment;" in disposition
    assert "pothik-field-dossier-darjeeling.pdf" in disposition

    pdf_bytes = resp.content
    assert pdf_bytes.startswith(b"%PDF-")
    assert len(pdf_bytes) > 2000

    extracted = _extract_pdf_text(pdf_bytes)
    _assert_no_emojis_or_rupee(extracted)
    for token in (
        "Pothik Field Dossier",
        "Siliguri",
        "Darjeeling",
        "Rohini",
        "112",
        "108",
        "1070",
    ):
        assert token in extracted, f"Missing expected token '{token}' in PDF content"


def test_high_risk_winter_gangtok_with_reports(client: TestClient, block_network: None) -> None:
    payload: Dict[str, Any] = {
        "origin": "Siliguri",
        "destination": "Gangtok",
        "days": 2,
        "travelers": 4,
        "age_group": "Seniors",
        "departure_hour": 14.5,
        "travel_month": 12,
        "budget_inr": 24000,
        "constraint_report": {
            "status": "violation",
            "summary": "2 hard rule violation(s) and 1 advisory item(s) detected for Siliguri to Gangtok.",
            "checks_passed": [],
            "warnings": [
                {
                    "code": "WB_SK_BORDER_HANDOFF",
                    "severity": "advisory",
                    "title": "WB-SK Checkpost Handoff at Rangpo Checkpost",
                    "reason": "Crosses WB to SK border on NH10.",
                    "remediation": "Transfer to SK-plated vehicle at Rangpo Checkpost.",
                    "time_buffer_mins": 45,
                },
                {
                    "code": "POST_DUSK_HILL_TRANSIT",
                    "severity": "violation",
                    "title": "Post-Dusk Hill Arrival",
                    "reason": "Arrival falls after winter 16:45 IST dusk cutoff.",
                    "remediation": "Shift departure to 06:30 IST.",
                    "time_buffer_mins": 0,
                },
            ],
            "auto_adjustments": {
                "recommended_departure_hour": "06:30 IST",
                "extra_buffer_mins": 45,
                "suggested_staging_hub": "Gangtok",
                "notes": ["Start before 06:30 IST to clear Rangpo in daylight."],
            },
            "badges": ["WB-SK Handoff (+45m)", "Post-Dusk Transit"],
        },
        "proactive_report": {
            "status": "alert",
            "summary": "1 proactive alert(s) for Siliguri to Gangtok.",
            "source": "provided",
            "total_inr_delta_estimate": 1250,
            "triggers": [
                {
                    "code": "LANDSLIDE_WEATHER_RISK",
                    "severity": "alert",
                    "title": "Severe Landslide and Heavy Rain Risk",
                    "reason": "Forecast rainfall reaches 24.0 mm/hr near Gangtok.",
                    "remediation": "Preview Kalimpong - Pedong - Reshi bypass.",
                    "bypass_corridor": "Kalimpong - Pedong - Reshi Alternate Corridor",
                    "inr_delta_estimate": 1250,
                    "time_buffer_mins": 60,
                    "action_type": "SWITCH_BYPASS",
                }
            ],
            "recommended_actions": ["Review bypass via Kalimpong - Pedong - Reshi."],
        },
    }

    resp = client.post("/api/dossier/export", json=payload)
    assert resp.status_code == 200
    assert resp.content.startswith(b"%PDF-")
    assert len(resp.content) > 2000

    extracted = _extract_pdf_text(resp.content)
    _assert_no_emojis_or_rupee(extracted)
    for token in ("SCHEDULE ALERT", "Rangpo", "06:30 IST", "Kalimpong", "INR 1,250"):
        assert token in extracted, f"Missing expected token '{token}' in high-risk PDF"


def test_room_code_hydration_with_isolated_db(
    client: TestClient,
    isolated_db: Path,
    block_network: None,
) -> None:
    room = crew_engine.create_trip_room(
        destination="Gangtok",
        origin="Siliguri",
        days=3,
        age_group="Youth",
        season="Winter / Cool",
        members=[
            {"name": "Rohan", "origin": "Siliguri"},
            {"name": "Meera", "origin": "NJP"},
        ],
        custom_room_code="GTK-5501",
    )
    checklist = list(room["checklist"])
    assert len(checklist) >= 2
    checklist[0]["checked"] = True
    crew_engine.update_room_checklist("GTK-5501", checklist)

    budget_engine.create_expense(
        room_code="GTK-5501",
        paid_by="Rohan",
        category="Stay",
        amount=3000.0,
        note="MG Marg lodge deposit",
    )
    budget_engine.create_expense(
        room_code="GTK-5501",
        paid_by="Meera",
        category="Food",
        amount=1000.0,
        note="Lunch and tea at Rangpo",
    )

    assembled = field_dossier_engine.assemble_field_dossier_data(
        {"origin": "Siliguri", "destination": "Gangtok", "room_code": "GTK-5501"}
    )
    assert assembled["room_data"]["status"] == "found"
    assert assembled["room_data"]["settlement"]["total_spent_inr"] == 4000.0
    assert assembled["room_data"]["settlement"]["settlements"] == [
        {"from": "Meera", "to": "Rohan", "amount_inr": 1000.0}
    ]

    resp = client.post(
        "/api/dossier/export",
        json={"origin": "Siliguri", "destination": "Gangtok", "room_code": "GTK-5501"},
    )
    assert resp.status_code == 200
    assert resp.content.startswith(b"%PDF-")

    extracted = _extract_pdf_text(resp.content)
    _assert_no_emojis_or_rupee(extracted)
    for token in ("GTK-5501", "Rohan", "Meera", "[Done]", "[Pending]", "1000.00"):
        assert token in extracted, f"Missing expected room token '{token}' in PDF"
    assert "upi://" not in extracted.lower()


def test_xml_currency_and_emoji_sanitization(client: TestClient, block_network: None) -> None:
    sanitized = field_dossier_engine._safe_pdf_text("<script>& \u20b94,500 \U0001F3D4\uFE0F\U0001F697\u2705")
    assert sanitized == "&lt;script&gt;&amp; Rs. 4,500"
    _assert_no_emojis_or_rupee(sanitized)

    resp = client.post(
        "/api/dossier/export",
        json={
            "origin": "Siliguri & NJP",
            "destination": "Darjeeling <Mall>",
            "itinerary": [
                {
                    "day": 1,
                    "title": "Arrival & Tea \U0001F3D4\uFE0F",
                    "stops": [
                        "<b>Unclosed tag & note cost \u20b94,500 \U0001F525",
                        {"time": "09:00", "title": "Batasia <Loop>", "note": "Tickets \u20b9100 \u2705"},
                    ],
                }
            ],
        },
    )
    assert resp.status_code == 200
    assert resp.content.startswith(b"%PDF-")

    extracted = _extract_pdf_text(resp.content)
    _assert_no_emojis_or_rupee(extracted)
    assert "Rs. 4,500" in extracted
    assert "Rs. 100" in extracted


def test_unknown_room_code_degrades_gracefully(client: TestClient, block_network: None) -> None:
    resp = client.post(
        "/api/dossier/export",
        json={"origin": "Siliguri", "destination": "Kalimpong", "room_code": "NOPE-9999"},
    )
    assert resp.status_code == 200
    assert resp.content.startswith(b"%PDF-")
    assert len(resp.content) > 2000

    extracted = _extract_pdf_text(resp.content)
    assert "NOPE-9999" in extracted
    assert "not found locally" in extracted


def test_validation_and_legacy_pdf_endpoint_preserved(client: TestClient, block_network: None) -> None:
    bad_days = client.post(
        "/api/dossier/export",
        json={"origin": "Siliguri", "destination": "Darjeeling", "days": 0},
    )
    assert bad_days.status_code == 422

    missing_dest = client.post(
        "/api/dossier/export",
        json={"origin": "Siliguri", "days": 2},
    )
    assert missing_dest.status_code == 422

    paths = {route.path for route in main.app.routes}
    assert "/api/export-pdf" in paths
    assert "/api/dossier/export" in paths

    legacy_resp = client.post(
        "/api/export-pdf",
        json={"origin": "Siliguri", "destination": "Darjeeling", "days": 2, "travelers": 2},
    )
    assert legacy_resp.status_code == 200
    assert legacy_resp.headers["content-type"].startswith("application/pdf")
    assert legacy_resp.content.startswith(b"%PDF-")


def test_zero_vpa_exposure_in_schema_and_pdf(client: TestClient, block_network: None) -> None:
    field_names = {name.lower() for name in FieldDossierRequest.model_fields}
    for forbidden in ("vpa", "upi", "upi_id", "upi_vpa", "payee_vpa"):
        assert forbidden not in field_names

    raw_payload: Dict[str, Any] = {
        "origin": "Siliguri",
        "destination": "Mirik",
        "upi_vpa": "secret@ybl",
        "vpa": "private@okaxis",
        "route_summary": {"name": "Dudhia Road", "upi_id": "nested@upi"},
    }
    direct_pdf = field_dossier_engine.generate_field_dossier_pdf(raw_payload)
    extracted_direct = _extract_pdf_text(direct_pdf).lower()
    assert "secret@ybl" not in extracted_direct
    assert "private@okaxis" not in extracted_direct
    assert "nested@upi" not in extracted_direct

    resp = client.post("/api/dossier/export", json=raw_payload)
    assert resp.status_code == 200
    extracted_api = _extract_pdf_text(resp.content).lower()
    assert "secret@ybl" not in extracted_api
    assert "private@okaxis" not in extracted_api
    assert "nested@upi" not in extracted_api
