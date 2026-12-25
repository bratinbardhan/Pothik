from __future__ import annotations

import base64
import json
from pathlib import Path
import re
import sys
from typing import Any, Dict, List, Optional
import urllib.request
import zlib

from fastapi.middleware.cors import CORSMiddleware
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

_EXPECTED_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
}

_EXPECTED_FEATURES = [
    "F22_constraints",
    "F23_offline_sync",
    "F24_proactive_triggers",
    "F25_offline_maps_upi",
    "F26_field_dossier_pdf",
    "F27_dead_zone_capsule",
    "F28_permit_desk",
    "F29_syndicate_fares",
    "F30_altitude_ams",
    "F31_gps_sos_beacon",
    "F32_crew_stop_voting",
    "F33_hill_utilities",
    "F34_native_mobile_shell",
]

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


def _assert_no_emojis(data: Any) -> None:
    text = data if isinstance(data, str) else json.dumps(data, ensure_ascii=False)
    assert _EMOJI_PATTERN.search(text) is None, f"Emoji detected in payload: {text}"


def _assert_security_headers(headers: Any) -> None:
    for name, expected_value in _EXPECTED_SECURITY_HEADERS.items():
        assert headers.get(name) == expected_value, (
            f"Header '{name}' mismatch: got {headers.get(name)!r}, expected {expected_value!r}"
        )


@pytest.fixture(autouse=True)
def reset_rate_limit_state() -> Any:
    main.reset_rate_limits()
    yield
    main.reset_rate_limits()


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    test_db_path = tmp_path / "test_v2_release.db"
    monkeypatch.setattr(db, "DB_PATH", test_db_path)
    db.init_db()
    return test_db_path


@pytest.fixture()
def block_network(monkeypatch: pytest.MonkeyPatch) -> None:
    def _fail(*args: Any, **kwargs: Any) -> Any:
        raise AssertionError("Outbound network call attempted during offline V2 release test.")

    monkeypatch.setattr(urllib.request, "urlopen", _fail)
    monkeypatch.setattr(proactive_engine, "_fetch_open_meteo_current", _fail)
    monkeypatch.setattr(route_engine, "resolve_location", _offline_resolve_location)
    monkeypatch.setattr(route_engine, "fetch_osrm_routes", lambda *args, **kwargs: [])
    monkeypatch.setattr(route_engine, "fetch_live_pois", lambda *args, **kwargs: [])


@pytest.fixture()
def client(isolated_db: Path, block_network: None) -> Any:
    with TestClient(main.app) as test_client:
        yield test_client


def test_security_headers_and_readiness_health_check(client: TestClient) -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    _assert_security_headers(resp.headers)

    body = resp.json()
    _assert_no_emojis(body)
    assert body["status"] == "ok"
    assert body["service"] == "pothik-api"
    assert body["version"] == "3.0.0"
    assert body["journal_mode"] == "wal"
    assert isinstance(body["seed_destinations"], int)
    assert body["seed_destinations"] >= 1
    assert isinstance(body["tables"], list)
    for table_name in ("trip_rooms", "room_members", "expenses", "room_ops", "sos_events"):
        assert table_name in body["tables"]
    assert body["features"] == _EXPECTED_FEATURES

    preflight = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "http://localhost:5173"
    _assert_security_headers(preflight.headers)


def test_sync_ops_and_dossier_dos_bounds(client: TestClient) -> None:
    too_many_ops = [
        {
            "op_id": f"op-dos-{idx}",
            "op_type": "CHECKLIST_TOGGLE",
            "client_ts": 1735000000000 + idx,
            "payload": {"item_id": f"item_{idx}", "checked": True},
        }
        for idx in range(101)
    ]
    sync_resp = client.post(
        "/api/rooms/DOS-1001/sync-ops",
        json={"client_id": "phone-dos", "ops": too_many_ops},
    )
    assert sync_resp.status_code == 422
    _assert_security_headers(sync_resp.headers)

    too_many_days = [
        {"day": idx + 1, "title": f"Day {idx + 1}", "stops": ["Viewpoint"]}
        for idx in range(46)
    ]
    dossier_resp = client.post(
        "/api/dossier/export",
        json={
            "origin": "Siliguri",
            "destination": "Darjeeling",
            "itinerary": too_many_days,
        },
    )
    assert dossier_resp.status_code == 422
    _assert_security_headers(dossier_resp.headers)


def test_rate_limiter_enforces_429_and_resets_cleanly(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("POTHIK_DISABLE_RATE_LIMIT", raising=False)
    monkeypatch.setitem(main.RATE_LIMITS, "dossier_export", 2)
    main.reset_rate_limits()

    payload = {"origin": "Siliguri", "destination": "Darjeeling"}
    first = client.post("/api/dossier/export", json=payload)
    second = client.post("/api/dossier/export", json=payload)
    third = client.post("/api/dossier/export", json=payload)

    assert first.status_code == 200
    assert second.status_code == 200
    assert third.status_code == 429
    _assert_security_headers(third.headers)
    retry_after = third.headers.get("retry-after")
    assert retry_after is not None
    assert int(retry_after) >= 1
    _assert_no_emojis(third.json())
    assert "detail" in third.json()

    main.reset_rate_limits()
    recovered = client.post("/api/dossier/export", json=payload)
    assert recovered.status_code == 200

    monkeypatch.setenv("POTHIK_DISABLE_RATE_LIMIT", "1")
    for _ in range(3):
        bypassed = client.post("/api/dossier/export", json=payload)
        assert bypassed.status_code == 200


def test_full_e2e_v2_user_journey_offline(client: TestClient) -> None:
    # 1. F22: Plan route Siliguri -> Gangtok and confirm WB->SK border handoff constraint.
    route_resp = client.post(
        "/api/routes/plan",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "travel_month": 11,
            "departure_hour": 7.0,
        },
    )
    assert route_resp.status_code == 200
    _assert_security_headers(route_resp.headers)
    route_body = route_resp.json()
    constraint_report = route_body["constraint_report"]
    ConstraintReport.model_validate(constraint_report)
    warning_codes = {w["code"] for w in constraint_report["warnings"]}
    assert "WB_SK_BORDER_HANDOFF" in warning_codes
    _assert_no_emojis(constraint_report)

    # 2. F24: Run proactive heavy-rain check with forecast_override and verify alert trigger.
    proactive_resp = client.post(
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
                "rainfall_mm_hr": 26.0,
                "weather_code": 65,
                "cloud_cover_pct": 65.0,
            },
        },
    )
    assert proactive_resp.status_code == 200
    proactive_body = proactive_resp.json()
    ProactiveCheckResponse.model_validate(proactive_body)
    assert proactive_body["source"] == "provided"
    assert proactive_body["status"] == "alert"
    trigger_codes = {t["code"] for t in proactive_body["triggers"]}
    assert "LANDSLIDE_WEATHER_RISK" in trigger_codes
    _assert_no_emojis(proactive_body)

    # 3. F23: Create trip room, batch sync offline ops, replay identical batch, verify zero dupes.
    room_resp = client.post(
        "/api/rooms/create",
        json={
            "destination": "Gangtok",
            "origin": "Siliguri",
            "days": 3,
            "age_group": "Youth",
            "season": "Winter / Cool",
            "members": [
                {"name": "Rohan", "origin": "Siliguri"},
                {"name": "Meera", "origin": "NJP"},
            ],
            "custom_room_code": "GTK-6001",
        },
    )
    assert room_resp.status_code == 200
    room_code = room_resp.json()["room_code"]

    offline_batch = [
        {
            "op_id": "op-e2e-join-1",
            "op_type": "MEMBER_JOIN",
            "client_ts": 1735000101000,
            "payload": {
                "member_name": "Kabir",
                "origin": "Bagdogra",
                "lat": 26.6812,
                "lng": 88.3286,
            },
        },
        {
            "op_id": "op-e2e-exp-1",
            "op_type": "EXPENSE_ADD",
            "client_ts": 1735000102000,
            "payload": {
                "client_uuid": "uuid-e2e-cab-1",
                "paid_by": "Rohan",
                "category": "Transport",
                "amount": 2400.0,
                "note": "Shared cab via Rangpo",
            },
        },
        {
            "op_id": "op-e2e-chk-1",
            "op_type": "CHECKLIST_TOGGLE",
            "client_ts": 1735000103000,
            "payload": {"item_id": "rain_poncho", "checked": True},
        },
    ]
    expected_op_ids = [op["op_id"] for op in offline_batch]

    sync_first = client.post(
        f"/api/rooms/{room_code}/sync-ops",
        json={"client_id": "phone-e2e", "ops": offline_batch},
    )
    assert sync_first.status_code == 200
    first_data = RoomSyncOpsResponse.model_validate(sync_first.json()).model_dump()
    assert first_data["applied_op_ids"] == expected_op_ids
    assert first_data["duplicate_op_ids"] == []
    assert first_data["rejected_ops"] == []
    assert len(first_data["room_state"]["expenses"]) == 1
    assert first_data["room_state"]["checklist_state"]["rain_poncho"] is True

    sync_replay = client.post(
        f"/api/rooms/{room_code}/sync-ops",
        json={"client_id": "phone-e2e", "ops": offline_batch},
    )
    assert sync_replay.status_code == 200
    replay_data = RoomSyncOpsResponse.model_validate(sync_replay.json()).model_dump()
    assert replay_data["applied_op_ids"] == []
    assert replay_data["duplicate_op_ids"] == expected_op_ids
    assert replay_data["rejected_ops"] == []
    assert len(replay_data["room_state"]["expenses"]) == 1
    assert sum(1 for m in replay_data["room_state"]["members"] if m["name"] == "Kabir") == 1

    conn = db.get_connection()
    try:
        assert conn.execute(
            "SELECT COUNT(*) FROM expenses WHERE UPPER(room_code) = ?", (room_code,)
        ).fetchone()[0] == 1
        assert conn.execute(
            "SELECT COUNT(*) FROM room_members WHERE UPPER(room_code) = ?", (room_code,)
        ).fetchone()[0] == 1
        assert conn.execute(
            "SELECT COUNT(*) FROM room_ops WHERE UPPER(room_code) = ?", (room_code,)
        ).fetchone()[0] == 3
    finally:
        conn.close()

    # 4. F26: Export printable Field Dossier PDF combining room, constraints, and proactive alert.
    dossier_resp = client.post(
        "/api/dossier/export",
        json={
            "origin": "Siliguri",
            "destination": "Gangtok",
            "corridor_id": route_body.get("active_route_id"),
            "days": 3,
            "travelers": 3,
            "departure_hour": 7.0,
            "travel_month": 11,
            "room_code": room_code,
            "constraint_report": constraint_report,
            "proactive_report": proactive_body,
        },
    )
    assert dossier_resp.status_code == 200
    _assert_security_headers(dossier_resp.headers)
    assert dossier_resp.headers["content-type"].startswith("application/pdf")
    assert dossier_resp.content.startswith(b"%PDF-")

    extracted = _extract_pdf_text(dossier_resp.content)
    assert "\u20b9" not in extracted
    _assert_no_emojis(extracted)
    for token in (room_code, "Rohan", "Meera", "Kabir", "Rangpo", "Kalimpong"):
        assert token in extracted, f"Missing expected token '{token}' in E2E Field Dossier PDF"
    assert "upi://" not in extracted.lower()


def test_zero_vpa_database_hygiene_audit(client: TestClient) -> None:
    room_resp = client.post(
        "/api/rooms/create",
        json={
            "destination": "Darjeeling",
            "origin": "Siliguri",
            "days": 2,
            "members": [{"name": "Rohan", "origin": "Siliguri"}],
            "custom_room_code": "VPA-6002",
        },
    )
    assert room_resp.status_code == 200
    room_code = room_resp.json()["room_code"]

    sync_resp = client.post(
        f"/api/rooms/{room_code}/sync-ops",
        json={
            "client_id": "phone-hygiene",
            "ops": [
                {
                    "op_id": "op-hygiene-join-1",
                    "op_type": "MEMBER_JOIN",
                    "client_ts": 1735000201000,
                    "payload": {
                        "member_name": "Meera",
                        "origin": "NJP",
                        "upi_vpa": "shouldnotstore@ybl",
                    },
                },
                {
                    "op_id": "op-hygiene-exp-1",
                    "op_type": "EXPENSE_ADD",
                    "client_ts": 1735000202000,
                    "payload": {
                        "client_uuid": "uuid-hygiene-1",
                        "paid_by": "Rohan",
                        "category": "Food",
                        "amount": 500.0,
                        "note": "Tea halt",
                        "vpa": "private@okaxis",
                    },
                },
                {
                    "op_id": "op-hygiene-sos-1",
                    "op_type": "SOS_OFFLINE_PING",
                    "client_ts": 1735000203000,
                    "payload": {
                        "member_name": "Meera",
                        "lat": 27.0410,
                        "lng": 88.2663,
                        "accuracy_m": 10.0,
                        "note": "Check-in ping",
                    },
                },
            ],
        },
    )
    assert sync_resp.status_code == 200

    audited_tables = ("trip_rooms", "room_members", "expenses", "room_ops", "sos_events")
    forbidden_fragments = ("vpa", "upi")
    forbidden_values = ("upi://", "shouldnotstore@ybl", "private@okaxis")

    conn = db.get_connection()
    try:
        for table in audited_tables:
            cols = [
                str(row["name"]).lower()
                for row in conn.execute(f"PRAGMA table_info({table})").fetchall()
            ]
            for col in cols:
                for frag in forbidden_fragments:
                    assert frag not in col, f"Forbidden column '{col}' found in table '{table}'"

            rows = conn.execute(f"SELECT * FROM {table}").fetchall()
            serialized_rows = json.dumps([dict(r) for r in rows]).lower()
            for marker in forbidden_values:
                assert marker not in serialized_rows, (
                    f"Forbidden payment handle '{marker}' persisted in table '{table}'"
                )
    finally:
        conn.close()


def test_cors_config_safety(monkeypatch: pytest.MonkeyPatch) -> None:
    cors_mw = [mw for mw in main.app.user_middleware if mw.cls is CORSMiddleware]
    assert len(cors_mw) == 1
    opts = getattr(cors_mw[0], "kwargs", None)
    if opts is None:
        opts = getattr(cors_mw[0], "options", {})

    allow_origins = list(opts.get("allow_origins") or [])
    allow_credentials = bool(opts.get("allow_credentials", False))
    assert allow_credentials is True
    assert "*" not in allow_origins
    assert "http://localhost:5173" in allow_origins
    assert "http://127.0.0.1:5173" in allow_origins
    assert "https://pothik-planner.vercel.app" in allow_origins

    monkeypatch.setenv(
        "ALLOWED_ORIGINS",
        "https://custom.pothik.app/, *, , https://preview.pothik.app, http://localhost:5173",
    )
    resolved = main._resolve_cors_origins()
    assert "*" not in resolved
    assert "" not in resolved
    assert "https://custom.pothik.app" in resolved
    assert "https://preview.pothik.app" in resolved
    assert resolved.count("http://localhost:5173") == 1
