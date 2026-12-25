from __future__ import annotations

import base64
import json
from pathlib import Path
import re
import sys
from typing import Any, Dict, List, Optional
import urllib.request
import zlib

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import db  # noqa: E402
import main  # noqa: E402
import proactive_engine  # noqa: E402
import route_engine  # noqa: E402
from schemas import (  # noqa: E402
    ConstraintReport,
    ProactiveCheckResponse,
    RoomSyncOpsResponse,
)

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

_RUPEE_GLYPH = "\u20b9"

_EXPECTED_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
}

_SEED_DATA = json.loads(
    (BACKEND_DIR / "data" / "north_bengal_seed.json").read_text(encoding="utf-8")
)
_OFFLINE_HUBS: Dict[str, Dict[str, Any]] = {}
for _d in _SEED_DATA.get("destinations", []):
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


def _extract_pdf_text(pdf_bytes: bytes) -> str:
    """Decompress ReportLab PDF content streams using Python stdlib only."""
    chunks: List[str] = []
    for match in re.finditer(
        rb"stream\r?\n(.*?)(?:\r?\n)?endstream",
        pdf_bytes,
        re.DOTALL,
    ):
        raw_stream = match.group(1)
        decoded = raw_stream
        stripped = raw_stream.strip()
        try:
            decoded = zlib.decompress(raw_stream)
        except zlib.error:
            if stripped.endswith(b"~>"):
                a85_payload = (
                    stripped if stripped.startswith(b"<~") else b"<~" + stripped
                )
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


def _assert_no_emojis(data: Any) -> None:
    text = data if isinstance(data, str) else json.dumps(data, ensure_ascii=False)
    assert _EMOJI_PATTERN.search(text) is None, f"Emoji detected in payload: {text}"


def _assert_no_rupee_glyph(data: Any) -> None:
    text = data if isinstance(data, str) else json.dumps(data, ensure_ascii=False)
    assert _RUPEE_GLYPH not in text, "Raw rupee glyph detected in backend output."


def _assert_security_headers(headers: Any) -> None:
    for name, expected_value in _EXPECTED_SECURITY_HEADERS.items():
        assert headers.get(name) == expected_value, (
            f"Header '{name}' mismatch: got {headers.get(name)!r}, "
            f"expected {expected_value!r}"
        )
    req_id = headers.get("X-Request-ID")
    assert req_id is not None and len(req_id.strip()) >= 1, (
        "Missing or empty X-Request-ID header."
    )


def _table_row_count(table_name: str) -> int:
    conn = db.get_connection()
    try:
        return int(conn.execute(f'SELECT COUNT(*) FROM "{table_name}"').fetchone()[0])
    finally:
        conn.close()


@pytest.fixture(autouse=True)
def reset_rate_limit_state() -> Any:
    main.reset_rate_limits()
    yield
    main.reset_rate_limits()


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    test_db_path = tmp_path / "test_v3_e2e_release.db"
    monkeypatch.setattr(db, "DB_PATH", test_db_path)
    db.init_db()
    return test_db_path


@pytest.fixture()
def block_network(monkeypatch: pytest.MonkeyPatch) -> None:
    def _fail(*args: Any, **kwargs: Any) -> Any:
        raise AssertionError(
            "Outbound network call attempted during offline V3 E2E release test."
        )

    monkeypatch.setattr(urllib.request, "urlopen", _fail)
    monkeypatch.setattr(proactive_engine, "_fetch_open_meteo_current", _fail)
    monkeypatch.setattr(route_engine, "resolve_location", _offline_resolve_location)
    monkeypatch.setattr(route_engine, "fetch_osrm_routes", lambda *args, **kwargs: [])
    monkeypatch.setattr(route_engine, "fetch_live_pois", lambda *args, **kwargs: [])


@pytest.fixture()
def client(isolated_db: Path, block_network: None) -> Any:
    with TestClient(main.app) as test_client:
        yield test_client


def test_v3_full_sikkim_corridor_intelligence_pipeline(client: TestClient) -> None:
    health_resp = client.get("/api/health")
    assert health_resp.status_code == 200
    _assert_security_headers(health_resp.headers)
    health_body = health_resp.json()
    assert health_body["status"] == "ok"
    assert health_body["journal_mode"] == "wal"
    _assert_no_emojis(health_body)

    # 1. Corridor route planning with F22 WB-SK border handoff flag
    route_resp = client.post(
        "/api/routes/plan",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "travel_month": 12,
            "departure_hour": 7.0,
            "age_group": "Family",
        },
    )
    assert route_resp.status_code == 200
    _assert_security_headers(route_resp.headers)
    route_body = route_resp.json()
    route_report = ConstraintReport.model_validate(route_body["constraint_report"])
    route_warning_codes = {w.code for w in route_report.warnings}
    assert "WB_SK_BORDER_HANDOFF" in route_warning_codes

    # 2. Budget options pipeline (mounted at /api/plan/budget-options)
    budget_resp = client.post(
        "/api/plan/budget-options",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "preferred_destination": "Gangtok",
            "travelers": 4,
            "days": 4,
            "budget_inr": 36000,
            "total_budget_inr": 36000,
            "age_group": "Family",
            "travel_month": 12,
            "departure_hour": 7.0,
            "strict_budget": False,
        },
    )
    assert budget_resp.status_code == 200
    _assert_security_headers(budget_resp.headers)
    budget_body = budget_resp.json()
    assert isinstance(budget_body.get("options"), list)
    assert len(budget_body["options"]) >= 1
    first_option = budget_body["options"][0]
    if "constraint_report" in first_option and first_option["constraint_report"]:
        opt_report = ConstraintReport.model_validate(first_option["constraint_report"])
        opt_codes = {w.code for w in opt_report.warnings}
        assert "WB_SK_BORDER_HANDOFF" in opt_codes
    else:
        assert "rangpo" in str(first_option.get("wb_sk_border_note", "")).lower()
    _assert_no_emojis(budget_body)
    _assert_no_rupee_glyph(budget_body)

    # 3. F29 Syndicate Fare Benchmark (Siliguri -> Gangtok, 4 pax, December)
    fare_resp = client.post(
        "/api/intelligence/fares",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "travelers": 4,
            "travel_month": 12,
        },
    )
    assert fare_resp.status_code == 200
    _assert_security_headers(fare_resp.headers)
    fare_body = fare_resp.json()
    assert fare_body["currency"] == "INR"
    assert fare_body["cross_border_wb_sk"] is True
    assert fare_body["handoff_hub"] == "Rangpo"
    rangpo_split = fare_body["rangpo_split_inr"]
    assert rangpo_split is not None
    assert rangpo_split["total_suv_inr"] == (
        rangpo_split["wb_leg_suv_inr"] + rangpo_split["sk_leg_suv_inr"]
    )
    _assert_no_emojis(fare_body)
    _assert_no_rupee_glyph(fare_body)

    # 4. F30 Elevation and AMS Guard (2-day rapid ascent Siliguri -> Gurudongmar)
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
    _assert_security_headers(ams_resp.headers)
    ams_body = ams_resp.json()
    assert ams_body["overall_risk"] == "high"
    assert ams_body["requires_acclimatization_night"] is True
    assert ams_body["max_elevation_m"] >= 5000
    _assert_no_emojis(ams_body)
    _assert_no_rupee_glyph(ams_body)

    # 5. F28 Permit & Checkpost Compliance (Nathula Monday + Gurudongmar Foreign)
    nathula_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Nathula Pass",
            "nationality": "indian",
            "travelers": 4,
            "travel_month": 11,
            "travel_weekday": "Mon",
            "lead_time_hours": 48,
        },
    )
    assert nathula_resp.status_code == 200
    _assert_security_headers(nathula_resp.headers)
    nathula_body = nathula_resp.json()
    assert nathula_body["aadhaar_accepted"] is False
    assert nathula_body["status"] == "closed_season"
    nathula_alert_codes = {item["code"] for item in nathula_body["alerts"]}
    assert "nathula_closed_weekday" in nathula_alert_codes
    assert "aadhaar_rejected" in nathula_alert_codes

    foreign_resp = client.post(
        "/api/intelligence/permits",
        json={
            "destination": "Gurudongmar",
            "nationality": "foreign",
            "travelers": 2,
            "travel_month": 11,
            "travel_weekday": "Thu",
            "lead_time_hours": 72,
        },
    )
    assert foreign_resp.status_code == 200
    _assert_security_headers(foreign_resp.headers)
    foreign_body = foreign_resp.json()
    assert foreign_body["status"] == "restricted_entry"
    assert foreign_body["documents"] == []
    foreign_alert_codes = {item["code"] for item in foreign_body["alerts"]}
    assert "foreign_restricted_zone" in foreign_alert_codes


def test_v3_proactive_read_only_and_locked_days_replan(client: TestClient) -> None:
    before_counts = {
        table: _table_row_count(table)
        for table in ("trip_rooms", "room_members", "expenses", "room_ops", "sos_events")
    }

    proactive_resp = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "corridor_id": "nh10-rangpo-gangtok",
            "days": 3,
            "travelers": 4,
            "age_group": "Family",
            "departure_hour": 7.0,
            "travel_month": 7,
            "forecast_override": {
                "rainfall_mm_hr": 26.0,
                "weather_code": 65,
                "cloud_cover_pct": 65.0,
            },
        },
    )
    assert proactive_resp.status_code == 200
    _assert_security_headers(proactive_resp.headers)
    proactive_body = proactive_resp.json()
    ProactiveCheckResponse.model_validate(proactive_body)
    assert proactive_body["source"] == "provided"
    assert proactive_body["status"] == "alert"
    trigger_codes = {t["code"] for t in proactive_body["triggers"]}
    assert "LANDSLIDE_WEATHER_RISK" in trigger_codes
    _assert_no_emojis(proactive_body)
    _assert_no_rupee_glyph(proactive_body)

    # Read-only guarantee: proactive check must never persist or mutate SQLite rows
    after_counts = {
        table: _table_row_count(table)
        for table in ("trip_rooms", "room_members", "expenses", "room_ops", "sos_events")
    }
    assert after_counts == before_counts

    replan_resp = client.post(
        "/api/routes/replan",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "disruption": "Severe Landslide and Heavy Rain Risk",
            "disruption_type": "rain_landslide",
            "days_left": 3,
            "remaining_days": 3,
            "current_route_name": "Kalimpong - Pedong - Reshi Alternate",
            "travelers": 4,
            "age_group": "Family",
            "departure_hour": 7.0,
            "travel_month": 7,
            "locked_days": [1],
        },
    )
    assert replan_resp.status_code == 200
    _assert_security_headers(replan_resp.headers)
    replan_body = replan_resp.json()
    ConstraintReport.model_validate(replan_body["constraint_report"])
    _assert_no_emojis(replan_body)
    _assert_no_rupee_glyph(replan_body)


def test_v3_crew_room_sync_ops_all_types_and_idempotency(client: TestClient) -> None:
    create_resp = client.post(
        "/api/rooms/create",
        json={
            "destination": "Gangtok",
            "origin": "Siliguri",
            "days": 4,
            "age_group": "Youth",
            "season": "Winter / Cool",
            "members": [
                {"name": "Bratin", "origin": "Siliguri"},
                {"name": "Meera", "origin": "NJP"},
            ],
            "custom_room_code": "GTK-9001",
        },
    )
    assert create_resp.status_code == 200
    _assert_security_headers(create_resp.headers)
    room_code = create_resp.json()["room_code"]
    assert room_code == "GTK-9001"

    batch_ops = [
        {
            "op_id": "op-v3-join-1",
            "op_type": "MEMBER_JOIN",
            "client_ts": 1735100001000,
            "payload": {
                "member_name": "Rohan",
                "origin": "Bagdogra",
                "lat": 26.6812,
                "lng": 88.3286,
            },
        },
        {
            "op_id": "op-v3-vote-1",
            "op_type": "STOP_VOTE",
            "client_ts": 1735100002000,
            "payload": {
                "stop_id": "tsomgo-viewpoint",
                "label": "Tsomgo Lake Viewpoint",
                "voter": "Bratin",
                "vote": "in",
            },
        },
        {
            "op_id": "op-v3-chk-add-1",
            "op_type": "CHECKLIST_ADD",
            "client_ts": 1735100003000,
            "payload": {
                "item_id": "permit-voter-id",
                "label": "Original Voter ID (2 copies/pax)",
                "category": "Permit Documents",
                "priority": "Essential",
                "checked": False,
            },
        },
        {
            "op_id": "op-v3-chk-tog-1",
            "op_type": "CHECKLIST_TOGGLE",
            "client_ts": 1735100004000,
            "payload": {
                "item_id": "permit-voter-id",
                "checked": True,
            },
        },
        {
            "op_id": "op-v3-exp-add-1",
            "op_type": "EXPENSE_ADD",
            "client_ts": 1735100005000,
            "payload": {
                "client_uuid": "uuid-v3-e2e-suv-1",
                "paid_by": "Bratin",
                "category": "Transport",
                "amount": 4000.0,
                "note": "Rangpo SUV leg",
            },
        },
        {
            "op_id": "op-v3-sos-1",
            "op_type": "SOS_OFFLINE_PING",
            "client_ts": 1735100006000,
            "payload": {
                "member_name": "Rohan",
                "lat": 27.1756,
                "lng": 88.5318,
                "accuracy_m": 11.0,
                "note": "Rangpo border check-in",
            },
        },
    ]
    all_op_ids = [op["op_id"] for op in batch_ops]

    first_resp = client.post(
        f"/api/rooms/{room_code}/sync-ops",
        json={"client_id": "device-v3-e2e", "ops": batch_ops},
    )
    assert first_resp.status_code == 200
    _assert_security_headers(first_resp.headers)
    first_data = RoomSyncOpsResponse.model_validate(first_resp.json()).model_dump()
    assert set(first_data["applied_op_ids"]) == set(all_op_ids)
    assert first_data["duplicate_op_ids"] == []
    assert first_data["rejected_ops"] == []
    _assert_no_emojis(first_data)

    fetched_resp = client.get(f"/api/rooms/{room_code}")
    assert fetched_resp.status_code == 200
    _assert_security_headers(fetched_resp.headers)
    room_state = fetched_resp.json()
    assert any(m["name"] == "Rohan" for m in room_state["members"])
    assert any(
        v["stop_id"] == "tsomgo-viewpoint" and v["vote"] == "in"
        for v in room_state["stop_votes"].values()
    )
    checklist_by_id = {item["id"]: item["checked"] for item in room_state["checklist"]}
    assert checklist_by_id["permit-voter-id"] is True
    assert room_state["checklist_state"]["permit-voter-id"] is True
    assert len(first_data["room_state"]["expenses"]) == 1
    assert first_data["room_state"]["expenses"][0]["client_uuid"] == "uuid-v3-e2e-suv-1"
    assert len(first_data["room_state"]["sos_events"]) == 1

    expenses_resp = client.get(f"/api/expenses/{room_code}")
    assert expenses_resp.status_code == 200
    _assert_security_headers(expenses_resp.headers)
    listed_expenses = expenses_resp.json()["expenses"]
    assert len(listed_expenses) == 1
    assert listed_expenses[0]["client_uuid"] == "uuid-v3-e2e-suv-1"

    # Replay exact same batch -> zero duplicate rows and 100% duplicate_op_ids
    replay_resp = client.post(
        f"/api/rooms/{room_code}/sync-ops",
        json={"client_id": "device-v3-e2e", "ops": batch_ops},
    )
    assert replay_resp.status_code == 200
    replay_data = RoomSyncOpsResponse.model_validate(replay_resp.json()).model_dump()
    assert replay_data["applied_op_ids"] == []
    assert set(replay_data["duplicate_op_ids"]) == set(all_op_ids)
    assert replay_data["rejected_ops"] == []

    conn = db.get_connection()
    try:
        assert conn.execute(
            "SELECT COUNT(*) FROM expenses WHERE UPPER(room_code) = ?",
            (room_code,),
        ).fetchone()[0] == 1
        assert conn.execute(
            "SELECT COUNT(*) FROM room_members WHERE UPPER(room_code) = ?",
            (room_code,),
        ).fetchone()[0] == 1
        assert conn.execute(
            "SELECT COUNT(*) FROM sos_events WHERE UPPER(room_code) = ?",
            (room_code,),
        ).fetchone()[0] == 1
        assert conn.execute(
            "SELECT COUNT(*) FROM room_ops WHERE UPPER(room_code) = ?",
            (room_code,),
        ).fetchone()[0] == len(all_op_ids)
    finally:
        conn.close()

    # Delete added expense strictly by client_uuid
    delete_resp = client.post(
        f"/api/rooms/{room_code}/sync-ops",
        json={
            "client_id": "device-v3-e2e",
            "ops": [
                {
                    "op_id": "op-v3-exp-del-1",
                    "op_type": "EXPENSE_DELETE",
                    "client_ts": 1735100009000,
                    "payload": {"client_uuid": "uuid-v3-e2e-suv-1"},
                }
            ],
        },
    )
    assert delete_resp.status_code == 200
    delete_data = RoomSyncOpsResponse.model_validate(delete_resp.json()).model_dump()
    assert delete_data["applied_op_ids"] == ["op-v3-exp-del-1"]
    assert delete_data["rejected_ops"] == []

    assert delete_data["room_state"]["expenses"] == []
    after_del_expenses = client.get(f"/api/expenses/{room_code}")
    assert after_del_expenses.status_code == 200
    _assert_security_headers(after_del_expenses.headers)
    assert after_del_expenses.json()["expenses"] == []


def test_v3_field_dossier_pdf_with_room_and_reports(client: TestClient) -> None:
    room_resp = client.post(
        "/api/rooms/create",
        json={
            "destination": "Gangtok",
            "origin": "Siliguri",
            "days": 3,
            "members": [
                {"name": "Bratin", "origin": "Siliguri"},
                {"name": "Meera", "origin": "NJP"},
            ],
            "custom_room_code": "DOS-9002",
        },
    )
    assert room_resp.status_code == 200
    room_code = room_resp.json()["room_code"]

    # Ensure extraneous payment-handle fields in sync payloads never leak into PDF
    sync_resp = client.post(
        f"/api/rooms/{room_code}/sync-ops",
        json={
            "client_id": "device-dossier",
            "ops": [
                {
                    "op_id": "op-dos-exp-1",
                    "op_type": "EXPENSE_ADD",
                    "client_ts": 1735100020000,
                    "payload": {
                        "client_uuid": "uuid-dos-exp-1",
                        "paid_by": "Bratin",
                        "category": "Transport",
                        "amount": 2800.0,
                        "note": "Sevoke to Gangtok SUV",
                        "vpa": "leakcheck@okaxis",
                    },
                }
            ],
        },
    )
    assert sync_resp.status_code == 200

    route_body = client.post(
        "/api/routes/plan",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "travel_month": 11,
            "departure_hour": 7.0,
        },
    ).json()
    proactive_body = client.post(
        "/api/routes/proactive-check",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "corridor_id": route_body.get("active_route_id"),
            "days": 3,
            "travelers": 2,
            "departure_hour": 7.0,
            "travel_month": 11,
            "forecast_override": {
                "rainfall_mm_hr": 24.0,
                "weather_code": 65,
                "cloud_cover_pct": 70.0,
            },
        },
    ).json()

    dossier_resp = client.post(
        "/api/dossier/export",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "corridor_id": route_body.get("active_route_id"),
            "days": 3,
            "travelers": 2,
            "departure_hour": 7.0,
            "travel_month": 11,
            "room_code": room_code,
            "constraint_report": route_body["constraint_report"],
            "proactive_report": proactive_body,
        },
    )
    assert dossier_resp.status_code == 200
    _assert_security_headers(dossier_resp.headers)
    assert dossier_resp.headers["content-type"].startswith("application/pdf")
    assert dossier_resp.content.startswith(b"%PDF-")
    assert len(dossier_resp.content) > 1500

    raw_ascii = dossier_resp.content.decode("latin-1", errors="ignore").lower()
    extracted = _extract_pdf_text(dossier_resp.content)
    assert room_code in extracted
    assert "upi://" not in raw_ascii
    assert "leakcheck@okaxis" not in raw_ascii
    assert "upi://" not in extracted.lower()
    assert "leakcheck@okaxis" not in extracted.lower()
    _assert_no_rupee_glyph(extracted)
    _assert_no_emojis(extracted)


def test_v3_all_endpoints_zero_emoji_zero_rupee_and_zero_vpa_db_schema(
    client: TestClient,
) -> None:
    conn = db.get_connection()
    try:
        table_names = [
            str(row["name"])
            for row in conn.execute(
                "SELECT name FROM sqlite_master "
                "WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
            ).fetchall()
        ]
        assert len(table_names) >= 5
        for table_name in table_names:
            cols = [
                str(row["name"]).lower()
                for row in conn.execute(f'PRAGMA table_info("{table_name}")').fetchall()
            ]
            for col in cols:
                assert "vpa" not in col, (
                    f"Forbidden 'vpa' column '{col}' found in table '{table_name}'."
                )
                assert "upi" not in col, (
                    f"Forbidden 'upi' column '{col}' found in table '{table_name}'."
                )
    finally:
        conn.close()

    checks = [
        ("GET", "/api/intelligence/fares/routes", None),
        ("GET", "/api/intelligence/permits/zones", None),
        (
            "POST",
            "/api/intelligence/fares",
            {
                "origin": "Siliguri",
                "destination": "Gangtok",
                "travelers": 4,
                "travel_month": 12,
            },
        ),
        (
            "POST",
            "/api/intelligence/ams",
            {
                "origin": "Siliguri",
                "destination": "Gurudongmar",
                "days": 2,
                "travel_month": 12,
                "traveler_profile": "Family",
            },
        ),
        (
            "POST",
            "/api/intelligence/permits",
            {
                "destination": "Nathula Pass",
                "nationality": "indian",
                "travelers": 4,
                "travel_month": 11,
                "travel_weekday": "Mon",
                "lead_time_hours": 48,
            },
        ),
    ]

    for method, path, body in checks:
        resp = client.get(path) if method == "GET" else client.post(path, json=body)
        assert resp.status_code == 200, f"{method} {path} returned {resp.status_code}"
        _assert_security_headers(resp.headers)
        payload = resp.json()
        _assert_no_emojis(payload)
        _assert_no_rupee_glyph(payload)


def test_v3_route_catalog_and_security_headers_parity(client: TestClient) -> None:
    registered_paths = {getattr(route, "path", "") for route in main.app.routes}
    expected_paths = {
        "/api/health",
        "/api/routes/plan",
        "/api/routes/replan",
        "/api/routes/proactive-check",
        "/api/plan/budget-options",
        "/api/itinerary/details",
        "/api/dossier/export",
        "/api/rooms/create",
        "/api/rooms/{room_code}",
        "/api/rooms/{room_code}/sync-ops",
        "/api/intelligence/fares",
        "/api/intelligence/fares/routes",
        "/api/intelligence/ams",
        "/api/intelligence/permits",
        "/api/intelligence/permits/zones",
    }
    missing = sorted(expected_paths - registered_paths)
    assert not missing, f"Missing expected V3 routes on main.app: {missing}"

    probed = [
        ("GET", "/api/health", None),
        ("GET", "/api/intelligence/fares/routes", None),
        ("GET", "/api/intelligence/permits/zones", None),
        (
            "POST",
            "/api/itinerary/details",
            {
                "origin": "Siliguri",
                "destination": "Darjeeling",
                "days": 3,
                "budget_inr": 18000,
                "travelers": 2,
                "travel_month": 11,
                "departure_hour": 7.0,
            },
        ),
    ]
    for method, path, body in probed:
        custom_id = "req-v3-parity-check"
        headers = {"X-Request-ID": custom_id}
        resp = (
            client.get(path, headers=headers)
            if method == "GET"
            else client.post(path, json=body, headers=headers)
        )
        assert resp.status_code == 200, f"{method} {path} returned {resp.status_code}"
        _assert_security_headers(resp.headers)
        assert resp.headers.get("X-Request-ID") == custom_id
