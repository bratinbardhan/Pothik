from __future__ import annotations

import json
from pathlib import Path
import re
import sys
from typing import Any

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import db  # noqa: E402
import main  # noqa: E402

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

_EXPECTED_FEATURE_FLAGS = [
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


@pytest.fixture(autouse=True)
def reset_rate_limit_state() -> Any:
    main.reset_rate_limits()
    yield
    main.reset_rate_limits()


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    test_db_path = tmp_path / "test_v3_health_cors.db"
    monkeypatch.setattr(db, "DB_PATH", test_db_path)
    db.init_db()
    return test_db_path


@pytest.fixture()
def client(isolated_db: Path) -> Any:
    with TestClient(main.app) as test_client:
        yield test_client


def _assert_security_headers(headers: Any) -> None:
    for name, expected in _EXPECTED_SECURITY_HEADERS.items():
        assert headers.get(name) == expected, (
            f"Header '{name}' mismatch: got {headers.get(name)!r}, expected {expected!r}"
        )


def test_health_reports_v3_version_wal_and_feature_flags(client: TestClient) -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()

    assert body["status"] == "ok"
    assert body["service"] == "pothik-api"
    assert body["version"] == "3.0.0"
    assert body["journal_mode"] == "wal"
    assert isinstance(body["seed_destinations"], int)
    assert body["seed_destinations"] >= 1
    assert isinstance(body["tables"], list)
    assert body["features"] == _EXPECTED_FEATURE_FLAGS

    feature_prefixes = {flag.split("_", 1)[0] for flag in body["features"]}
    for idx in range(22, 35):
        assert f"F{idx}" in feature_prefixes


@pytest.mark.parametrize(
    "origin",
    [
        "https://pothik-planner.vercel.app",
        "https://localhost",
        "capacitor://localhost",
    ],
)
def test_cors_preflight_allows_vercel_and_capacitor_android_ios_origins(
    client: TestClient,
    origin: str,
) -> None:
    resp = client.options(
        "/api/health",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "Content-Type, X-Request-ID",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == origin
    assert resp.headers.get("access-control-allow-credentials") == "true"
    allow_headers = (resp.headers.get("access-control-allow-headers") or "").lower()
    assert "x-request-id" in allow_headers
    _assert_security_headers(resp.headers)


def test_cors_preflight_blocks_untrusted_origin(client: TestClient) -> None:
    evil_origin = "https://evil.example.com"
    resp = client.options(
        "/api/health",
        headers={
            "Origin": evil_origin,
            "Access-Control-Request-Method": "GET",
        },
    )
    acao = resp.headers.get("access-control-allow-origin")
    assert acao != evil_origin
    assert acao != "*"


def test_cors_resolver_rejects_wildcard_and_keeps_hybrid_defaults(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ALLOWED_ORIGINS", "*, , https://custom.example.app/")
    resolved = main._resolve_cors_origins()
    assert "*" not in resolved
    assert "" not in resolved
    assert "https://pothik-planner.vercel.app" in resolved
    assert "https://localhost" in resolved
    assert "capacitor://localhost" in resolved
    assert "http://localhost:5173" in resolved
    assert "https://custom.example.app" in resolved


def test_health_includes_all_four_security_headers_and_request_id(
    client: TestClient,
) -> None:
    generated_resp = client.get("/api/health")
    assert generated_resp.status_code == 200
    _assert_security_headers(generated_resp.headers)
    generated_id = generated_resp.headers.get("X-Request-ID")
    assert generated_id is not None and len(generated_id.strip()) >= 1

    custom_id = "req-hybrid-cors-check-10a"
    echoed_resp = client.get("/api/health", headers={"X-Request-ID": custom_id})
    assert echoed_resp.status_code == 200
    _assert_security_headers(echoed_resp.headers)
    assert echoed_resp.headers.get("X-Request-ID") == custom_id


def test_health_response_contains_zero_emojis_and_zero_vpa_tokens(
    client: TestClient,
) -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    serialized = json.dumps(resp.json(), ensure_ascii=False)

    assert _EMOJI_PATTERN.search(serialized) is None
    assert _RUPEE_GLYPH not in serialized

    lowered = serialized.lower()
    for forbidden in ("upi://", '"vpa"', "upi_vpa", "upi_id", "payee_vpa", "upi_uri"):
        assert forbidden not in lowered
