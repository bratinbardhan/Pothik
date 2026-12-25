from __future__ import annotations

from pathlib import Path
import sys
from typing import Any, Dict, List

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import db  # noqa: E402
import main  # noqa: E402


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    test_db_path = tmp_path / "test_stop_voting.db"
    monkeypatch.setattr(db, "DB_PATH", test_db_path)
    db.init_db()
    return test_db_path


@pytest.fixture()
def client(isolated_db: Path) -> TestClient:
    with TestClient(main.app) as test_client:
        yield test_client


def _create_room(client: TestClient, code: str = "GTK-5501") -> Dict[str, Any]:
    resp = client.post(
        "/api/rooms/create",
        json={
            "destination": "Gangtok",
            "origin": "Siliguri",
            "days": 4,
            "age_group": "Youth",
            "season": "Winter / Cool",
            "members": [
                {"name": "Rohan", "origin": "Siliguri"},
                {"name": "Meera", "origin": "NJP"},
            ],
            "custom_room_code": code,
        },
    )
    assert resp.status_code == 200
    return resp.json()


def test_stop_vote_persists_in_sync_and_get_room(client: TestClient) -> None:
    room = _create_room(client, "GTK-5501")
    code = room["room_code"]

    resp = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={
            "client_id": "phone-rohan",
            "ops": [
                {
                    "op_id": "op-vote-1",
                    "op_type": "STOP_VOTE",
                    "client_ts": 1735100001000,
                    "payload": {
                        "stop_id": "tiger-hill-sunrise",
                        "label": "Tiger Hill Sunrise",
                        "voter": "Rohan",
                        "vote": "in",
                    },
                }
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["applied_op_ids"] == ["op-vote-1"]
    assert data["rejected_ops"] == []
    votes = data["room_state"]["stop_votes"]
    assert votes["tiger-hill-sunrise::rohan"]["vote"] == "in"
    assert votes["tiger-hill-sunrise::rohan"]["label"] == "Tiger Hill Sunrise"

    fetched = client.get(f"/api/rooms/{code}")
    assert fetched.status_code == 200
    assert fetched.json()["stop_votes"]["tiger-hill-sunrise::rohan"]["vote"] == "in"


def test_stop_vote_replay_is_idempotent_without_extra_broadcast(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    room = _create_room(client, "DAR-5502")
    code = room["room_code"]
    broadcasts: List[Dict[str, Any]] = []

    async def _fake_broadcast(
        room_code: str,
        message: Dict[str, Any],
        exclude: Any = None,
    ) -> None:
        broadcasts.append({"room_code": room_code, "message": message, "exclude": exclude})

    monkeypatch.setattr(main.ws_manager, "broadcast", _fake_broadcast)

    body = {
        "client_id": "phone-meera",
        "ops": [
            {
                "op_id": "op-vote-idem-1",
                "op_type": "STOP_VOTE",
                "client_ts": 1735100002000,
                "payload": {
                    "stop_id": "rangpo-tea-halt",
                    "label": "Rangpo Tea Halt",
                    "voter": "Meera",
                    "vote": "skip",
                },
            }
        ],
    }

    first = client.post(f"/api/rooms/{code}/sync-ops", json=body)
    assert first.status_code == 200
    assert first.json()["applied_op_ids"] == ["op-vote-idem-1"]
    assert len(broadcasts) == 1
    assert broadcasts[0]["message"]["client_id"] == "phone-meera"

    second = client.post(f"/api/rooms/{code}/sync-ops", json=body)
    assert second.status_code == 200
    assert second.json()["applied_op_ids"] == []
    assert second.json()["duplicate_op_ids"] == ["op-vote-idem-1"]
    assert len(broadcasts) == 1


def test_concurrent_two_phone_stop_votes_merge_and_reject_invalid(
    client: TestClient,
) -> None:
    room = _create_room(client, "KLG-5503")
    code = room["room_code"]

    resp_a = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={
            "client_id": "phone-a",
            "ops": [
                {
                    "op_id": "op-a-in",
                    "op_type": "STOP_VOTE",
                    "client_ts": 1735100010000,
                    "payload": {
                        "stop_id": "tiger-hill-sunrise",
                        "label": "Tiger Hill Sunrise",
                        "voter": "Rohan",
                        "vote": "in",
                    },
                },
                {
                    "op_id": "op-a-invalid",
                    "op_type": "STOP_VOTE",
                    "client_ts": 1735100011000,
                    "payload": {
                        "stop_id": "tiger-hill-sunrise",
                        "label": "Tiger Hill Sunrise",
                        "voter": "Rohan",
                        "vote": "maybe",
                    },
                },
            ],
        },
    )
    assert resp_a.status_code == 200
    assert resp_a.json()["applied_op_ids"] == ["op-a-in"]
    assert len(resp_a.json()["rejected_ops"]) == 1

    resp_b = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={
            "client_id": "phone-b",
            "ops": [
                {
                    "op_id": "op-b-skip",
                    "op_type": "STOP_VOTE",
                    "client_ts": 1735100012000,
                    "payload": {
                        "stop_id": "tiger-hill-sunrise",
                        "label": "Tiger Hill Sunrise",
                        "voter": "Meera",
                        "vote": "skip",
                    },
                }
            ],
        },
    )
    assert resp_b.status_code == 200
    merged = resp_b.json()["room_state"]["stop_votes"]
    assert merged["tiger-hill-sunrise::rohan"]["vote"] == "in"
    assert merged["tiger-hill-sunrise::meera"]["vote"] == "skip"

    resp_a_change = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={
            "client_id": "phone-a",
            "ops": [
                {
                    "op_id": "op-a-switch",
                    "op_type": "STOP_VOTE",
                    "client_ts": 1735100013000,
                    "payload": {
                        "stop_id": "tiger-hill-sunrise",
                        "label": "Tiger Hill Sunrise",
                        "voter": "Rohan",
                        "vote": "skip",
                    },
                }
            ],
        },
    )
    assert resp_a_change.status_code == 200
    after_switch = resp_a_change.json()["room_state"]["stop_votes"]
    assert after_switch["tiger-hill-sunrise::rohan"]["vote"] == "skip"
    assert after_switch["tiger-hill-sunrise::meera"]["vote"] == "skip"


def test_checklist_add_and_toggle_work_together_in_one_batch(
    client: TestClient,
) -> None:
    room = _create_room(client, "MRK-5504")
    code = room["room_code"]

    resp = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={
            "client_id": "phone-chk",
            "ops": [
                {
                    "op_id": "op-chk-add-1",
                    "op_type": "CHECKLIST_ADD",
                    "client_ts": 1735100020000,
                    "payload": {
                        "item_id": "passport-photos",
                        "label": "2 Passport-Size Photos",
                        "category": "Permits & IDs",
                        "priority": "Mandatory",
                        "checked": False,
                    },
                },
                {
                    "op_id": "op-chk-tog-1",
                    "op_type": "CHECKLIST_TOGGLE",
                    "client_ts": 1735100021000,
                    "payload": {
                        "item_id": "passport-photos",
                        "checked": True,
                    },
                },
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["applied_op_ids"] == ["op-chk-add-1", "op-chk-tog-1"]
    assert data["room_state"]["checklist_state"]["passport-photos"] is True


def test_sqlite_trip_rooms_has_stop_votes_json_and_zero_vpa_columns(
    isolated_db: Path,
) -> None:
    forbidden = {"vpa", "upi_vpa", "upi_id", "payee_vpa", "upi_uri"}
    conn = db.get_connection()
    try:
        cols = {
            str(row["name"]).lower()
            for row in conn.execute("PRAGMA table_info(trip_rooms)").fetchall()
        }
        assert "stop_votes_json" in cols
        assert cols.isdisjoint(forbidden)

        all_tables = [
            str(row["name"])
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        ]
        for table in all_tables:
            table_cols = {
                str(r["name"]).lower()
                for r in conn.execute(f"PRAGMA table_info({table})").fetchall()
            }
            assert table_cols.isdisjoint(forbidden), f"Forbidden column in {table}"
    finally:
        conn.close()
