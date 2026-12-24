from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sys
from typing import Any, Dict, List

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import budget_engine  # noqa: E402
import crew_engine  # noqa: E402
import db  # noqa: E402
import main  # noqa: E402
from schemas import RoomSyncOpsResponse  # noqa: E402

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


def _assert_no_emojis(data: Any) -> None:
    serialized = json.dumps(data, ensure_ascii=False)
    assert _EMOJI_PATTERN.search(serialized) is None, f"Emoji detected in payload: {serialized}"


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    test_db_path = tmp_path / "test_pothik.db"
    monkeypatch.setattr(db, "DB_PATH", test_db_path)
    db.init_db()
    return test_db_path


@pytest.fixture()
def client(isolated_db: Path) -> TestClient:
    with TestClient(main.app) as test_client:
        yield test_client


def _create_room(client: TestClient, code: str = "DAR-2026") -> Dict[str, Any]:
    resp = client.post(
        "/api/rooms/create",
        json={
            "destination": "Darjeeling",
            "origin": "Siliguri",
            "days": 3,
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


def test_wal_mode_schema_and_idempotent_init(isolated_db: Path) -> None:
    # Run init_db() twice to confirm migration idempotency.
    db.init_db()
    conn = db.get_connection()
    try:
        journal_mode = str(conn.execute("PRAGMA journal_mode;").fetchone()[0]).lower()
        assert journal_mode == "wal"

        busy_timeout = int(conn.execute("PRAGMA busy_timeout;").fetchone()[0])
        assert busy_timeout >= 5000

        tables = {
            str(row["name"])
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        }
        assert "room_ops" in tables
        for core_table in (
            "trip_rooms",
            "room_members",
            "expenses",
            "sos_events",
            "plan_selections",
            "users",
            "user_sessions",
        ):
            assert core_table in tables

        expense_cols = {
            str(row["name"])
            for row in conn.execute("PRAGMA table_info(expenses)").fetchall()
        }
        assert "client_uuid" in expense_cols

        expense_indexes = {
            str(row["name"])
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='expenses'"
            ).fetchall()
        }
        assert "idx_expenses_client_uuid" in expense_indexes

        op_indexes = {
            str(row["name"])
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='room_ops'"
            ).fetchall()
        }
        assert "idx_room_ops_room_applied" in op_indexes
    finally:
        conn.close()


def test_replay_five_ops_batch_is_fully_idempotent(client: TestClient) -> None:
    room = _create_room(client, "DAR-1001")
    code = room["room_code"]
    batch_ops = [
        {
            "op_id": "op-join-1",
            "op_type": "MEMBER_JOIN",
            "client_ts": 1735000001000,
            "payload": {"member_name": "Kabir", "origin": "Bagdogra", "lat": 26.6812, "lng": 88.3286},
        },
        {
            "op_id": "op-exp-1",
            "op_type": "EXPENSE_ADD",
            "client_ts": 1735000002000,
            "payload": {
                "client_uuid": "uuid-exp-fuel-1",
                "paid_by": "Rohan",
                "category": "Transport",
                "amount": 1200.0,
                "note": "Shared cab to Darjeeling",
            },
        },
        {
            "op_id": "op-exp-2",
            "op_type": "EXPENSE_ADD",
            "client_ts": 1735000003000,
            "payload": {
                "client_uuid": "uuid-exp-tea-2",
                "paid_by": "Meera",
                "category": "Food",
                "amount": 450.0,
                "note": "Momos and tea halt",
            },
        },
        {
            "op_id": "op-chk-1",
            "op_type": "CHECKLIST_TOGGLE",
            "client_ts": 1735000004000,
            "payload": {"item_id": "rain_poncho", "checked": True},
        },
        {
            "op_id": "op-sos-1",
            "op_type": "SOS_OFFLINE_PING",
            "client_ts": 1735000005000,
            "payload": {
                "member_name": "Kabir",
                "lat": 27.041,
                "lng": 88.2663,
                "accuracy_m": 12.5,
                "note": "Low signal near viewpoint",
            },
        },
    ]
    expected_ids = [op["op_id"] for op in batch_ops]

    first = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={"client_id": "phone-alpha", "ops": batch_ops},
    )
    assert first.status_code == 200
    first_data = RoomSyncOpsResponse.model_validate(first.json()).model_dump()
    assert first_data["applied_op_ids"] == expected_ids
    assert first_data["duplicate_op_ids"] == []
    assert first_data["rejected_ops"] == []
    assert len(first_data["room_state"]["expenses"]) == 2
    assert len(first_data["room_state"]["room_members"]) == 1
    assert any(m["name"] == "Kabir" for m in first_data["room_state"]["members"])
    assert first_data["room_state"]["checklist_state"]["rain_poncho"] is True
    assert len(first_data["room_state"]["sos_events"]) == 1
    assert first_data["room_state"]["sos_events"][0]["note"] == "Low signal near viewpoint"
    expected_sos_iso = datetime.fromtimestamp(1735000005000 / 1000.0, tz=timezone.utc).isoformat()
    assert first_data["room_state"]["sos_events"][0]["created_at"] == expected_sos_iso
    _assert_no_emojis(first_data)

    # Replay the exact same batch.
    second = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={"client_id": "phone-alpha", "ops": batch_ops},
    )
    assert second.status_code == 200
    second_data = RoomSyncOpsResponse.model_validate(second.json()).model_dump()
    assert second_data["applied_op_ids"] == []
    assert second_data["duplicate_op_ids"] == expected_ids
    assert second_data["rejected_ops"] == []
    assert len(second_data["room_state"]["expenses"]) == 2
    assert len(second_data["room_state"]["room_members"]) == 1
    assert sum(1 for m in second_data["room_state"]["members"] if m["name"] == "Kabir") == 1
    assert len(second_data["room_state"]["sos_events"]) == 1

    # Verify directly in SQLite that zero duplicates were written.
    conn = db.get_connection()
    try:
        assert conn.execute("SELECT COUNT(*) FROM expenses WHERE UPPER(room_code) = ?", (code,)).fetchone()[0] == 2
        assert conn.execute("SELECT COUNT(*) FROM room_members WHERE UPPER(room_code) = ?", (code,)).fetchone()[0] == 1
        assert conn.execute("SELECT COUNT(*) FROM sos_events WHERE UPPER(room_code) = ?", (code,)).fetchone()[0] == 1
        assert conn.execute("SELECT COUNT(*) FROM room_ops WHERE UPPER(room_code) = ?", (code,)).fetchone()[0] == 5
    finally:
        conn.close()


def test_offline_expense_add_then_delete_by_client_uuid_only(client: TestClient) -> None:
    room = _create_room(client, "KLG-1002")
    code = room["room_code"]

    # Send DELETE before ADD in list order; causal client_ts sorting must apply ADD first then DELETE.
    resp = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={
            "client_id": "phone-beta",
            "ops": [
                {
                    "op_id": "op-del-only-uuid",
                    "op_type": "EXPENSE_DELETE",
                    "client_ts": 1735000010000,
                    "payload": {"client_uuid": "uuid-temp-snacks-99"},
                },
                {
                    "op_id": "op-add-only-uuid",
                    "op_type": "EXPENSE_ADD",
                    "client_ts": 1735000005000,
                    "payload": {
                        "client_uuid": "uuid-temp-snacks-99",
                        "paid_by": "Rohan",
                        "category": "Food",
                        "amount": 600.0,
                        "note": "Entered offline then removed",
                    },
                },
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["applied_op_ids"] == ["op-add-only-uuid", "op-del-only-uuid"]
    assert data["rejected_ops"] == []
    assert data["room_state"]["expenses"] == []
    assert data["room_state"]["settlement"]["total_spent_inr"] == 0.0
    assert data["room_state"]["settlement"]["settlements"] == []


def test_concurrent_two_phone_checklist_field_level_merge(client: TestClient) -> None:
    room = _create_room(client, "GTK-1003")
    code = room["room_code"]

    resp_a = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={
            "client_id": "phone-a",
            "ops": [
                {
                    "op_id": "op-phone-a-poncho",
                    "op_type": "CHECKLIST_TOGGLE",
                    "client_ts": 1735000020000,
                    "payload": {"item_id": "rain_poncho", "checked": True},
                }
            ],
        },
    )
    resp_b = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={
            "client_id": "phone-b",
            "ops": [
                {
                    "op_id": "op-phone-b-voter",
                    "op_type": "CHECKLIST_TOGGLE",
                    "client_ts": 1735000021000,
                    "payload": {"item_id": "voter_id", "checked": True},
                }
            ],
        },
    )
    assert resp_a.status_code == 200
    assert resp_b.status_code == 200

    merged_state = resp_b.json()["room_state"]["checklist_state"]
    assert merged_state["rain_poncho"] is True
    assert merged_state["voter_id"] is True

    persisted_room = client.get(f"/api/rooms/{code}")
    assert persisted_room.status_code == 200
    checklist_by_id = {item["id"]: item["checked"] for item in persisted_room.json()["checklist"]}
    assert checklist_by_id["rain_poncho"] is True
    assert checklist_by_id["voter_id"] is True


def test_partial_batch_applies_valid_op_and_rejects_malformed_op(client: TestClient) -> None:
    room = _create_room(client, "MRK-1004")
    code = room["room_code"]

    resp = client.post(
        f"/api/rooms/{code}/sync-ops",
        json={
            "client_id": "phone-gamma",
            "ops": [
                {
                    "op_id": "op-valid-exp",
                    "op_type": "EXPENSE_ADD",
                    "client_ts": 1735000030000,
                    "payload": {
                        "client_uuid": "uuid-valid-lunch",
                        "paid_by": "Meera",
                        "category": "Food",
                        "amount": 320.0,
                        "note": "Thukpa lunch",
                    },
                },
                {
                    "op_id": "op-bad-negative",
                    "op_type": "EXPENSE_ADD",
                    "client_ts": 1735000031000,
                    "payload": {
                        "client_uuid": "uuid-bad-neg",
                        "paid_by": "Rohan",
                        "category": "Food",
                        "amount": -50.0,
                        "note": "Malformed amount",
                    },
                },
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["applied_op_ids"] == ["op-valid-exp"]
    assert data["duplicate_op_ids"] == []
    assert len(data["rejected_ops"]) == 1
    assert data["rejected_ops"][0]["op_id"] == "op-bad-negative"
    assert data["rejected_ops"][0]["status"] == "rejected"
    assert data["rejected_ops"][0]["detail"]
    assert len(data["room_state"]["expenses"]) == 1
    assert data["room_state"]["expenses"][0]["client_uuid"] == "uuid-valid-lunch"
    _assert_no_emojis(data)

    # Rejected ops must not be inserted into room_ops.
    conn = db.get_connection()
    try:
        op_ids = {
            str(r["op_id"])
            for r in conn.execute("SELECT op_id FROM room_ops WHERE UPPER(room_code) = ?", (code,)).fetchall()
        }
        assert op_ids == {"op-valid-exp"}
    finally:
        conn.close()


def test_websocket_broadcast_discipline_and_echo_metadata(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    room = _create_room(client, "PLG-1005")
    code = room["room_code"]

    broadcasts: List[Dict[str, Any]] = []

    async def _fake_broadcast(room_code: str, message: Dict[str, Any], exclude: Any = None) -> None:
        broadcasts.append({"room_code": room_code, "message": message, "exclude": exclude})

    monkeypatch.setattr(main.ws_manager, "broadcast", _fake_broadcast)

    payload = {
        "client_id": "phone-ws-1",
        "ops": [
            {
                "op_id": "op-ws-chk-1",
                "op_type": "CHECKLIST_TOGGLE",
                "client_ts": 1735000040000,
                "payload": {"item_id": "doc-govt-id", "checked": True},
            }
        ],
    }

    first = client.post(f"/api/rooms/{code}/sync-ops", json=payload)
    assert first.status_code == 200
    assert len(broadcasts) == 1
    msg = broadcasts[0]["message"]
    assert broadcasts[0]["room_code"] == code
    assert msg["type"] == "ROOM_STATE_SYNC"
    assert msg["client_id"] == "phone-ws-1"
    assert msg["applied_op_ids"] == ["op-ws-chk-1"]
    assert isinstance(msg["room_state"], dict)

    # Replay as duplicates: zero additional broadcasts.
    second = client.post(f"/api/rooms/{code}/sync-ops", json=payload)
    assert second.status_code == 200
    assert second.json()["duplicate_op_ids"] == ["op-ws-chk-1"]
    assert len(broadcasts) == 1


def test_unknown_room_code_returns_404(client: TestClient) -> None:
    resp = client.post(
        "/api/rooms/NOPE-9999/sync-ops",
        json={"client_id": "phone-missing", "ops": []},
    )
    assert resp.status_code == 404
    assert "not found" in resp.json()["detail"].lower()

    with pytest.raises(ValueError, match="not found"):
        crew_engine.sync_room_operations("NOPE-9999", "phone-missing", [])


def test_legacy_expense_endpoints_backward_compatible(client: TestClient) -> None:
    create_resp = client.post(
        "/api/expenses",
        json={
            "room_code": "LEG-1006",
            "paid_by": "Rohan",
            "category": "Stay",
            "amount": 1800.0,
            "note": "Legacy client entry",
        },
    )
    assert create_resp.status_code == 200
    created = create_resp.json()
    assert isinstance(created["id"], int)
    assert created["room_code"] == "LEG-1006"
    assert created["paid_by"] == "Rohan"
    assert created["amount"] == 1800.0
    assert created["client_uuid"] is None

    list_resp = client.get("/api/expenses/LEG-1006")
    assert list_resp.status_code == 200
    assert len(list_resp.json()["expenses"]) == 1

    del_resp = client.delete(f"/api/expenses/{created['id']}")
    assert del_resp.status_code == 200
    assert del_resp.json() == {"deleted": True, "id": created["id"]}

    after_resp = client.get("/api/expenses/LEG-1006")
    assert after_resp.status_code == 200
    assert after_resp.json()["expenses"] == []


def test_cross_room_expense_delete_is_blocked(client: TestClient) -> None:
    room_a = _create_room(client, "RMA-1007")
    room_b = _create_room(client, "RMB-1008")

    exp_a = budget_engine.create_expense(
        room_code=room_a["room_code"],
        paid_by="Rohan",
        category="Transport",
        amount=900.0,
        note="Room A cab",
        client_uuid="uuid-room-a-only",
    )

    # Attempt deleting room A's expense from room B via sync-ops.
    sync_resp = client.post(
        f"/api/rooms/{room_b['room_code']}/sync-ops",
        json={
            "client_id": "phone-room-b",
            "ops": [
                {
                    "op_id": "op-cross-room-del",
                    "op_type": "EXPENSE_DELETE",
                    "client_ts": 1735000050000,
                    "payload": {"expense_id": exp_a["id"], "client_uuid": "uuid-room-a-only"},
                }
            ],
        },
    )
    assert sync_resp.status_code == 200

    # Room A's expense must remain intact.
    room_a_expenses = client.get(f"/api/expenses/{room_a['room_code']}").json()["expenses"]
    assert len(room_a_expenses) == 1
    assert room_a_expenses[0]["id"] == exp_a["id"]
