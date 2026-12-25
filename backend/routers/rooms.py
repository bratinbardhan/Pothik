"""Trip rooms, offline sync-ops, expenses, checklists, emergency directory, and WebSocket router."""

from __future__ import annotations

from datetime import datetime, timezone
import json
import sqlite3
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect

from budget_engine import (
    create_expense,
    delete_expense as delete_expense_record,
    list_expenses as list_room_expenses,
    settle_expenses,
)
from collab_safety_engine import (
    EMERGENCY_DIRECTORY,
    log_sos_event,
    resolve_sos_events,
    ws_manager,
)
from crew_engine import (
    create_trip_room,
    generate_smart_checklist,
    get_trip_room,
    join_trip_room,
    sync_room_operations,
    update_room_checklist,
)
from db import get_connection
from middleware.rate_limit import enforce_rate_limit
from schemas import (
    ChecklistGenerateRequest,
    ChecklistUpdateRequest,
    ExpenseCreateRequest,
    RoomCreateRequest,
    RoomJoinRequest,
    RoomSyncOpsRequest,
    RoomSyncOpsResponse,
)

router = APIRouter()

_EXTENDED_OP_TYPES = frozenset({"CHECKLIST_ADD", "STOP_VOTE"})


def _ensure_stop_votes_column(conn: sqlite3.Connection) -> None:
    cols = {
        row["name"]
        for row in conn.execute("PRAGMA table_info(trip_rooms)").fetchall()
    }
    if cols and "stop_votes_json" not in cols:
        conn.execute(
            "ALTER TABLE trip_rooms ADD COLUMN stop_votes_json TEXT NOT NULL DEFAULT '{}';"
        )


def _client_ts_to_iso_utc(client_ts: int) -> str:
    try:
        if int(client_ts) > 0:
            return datetime.fromtimestamp(float(client_ts) / 1000.0, tz=timezone.utc).isoformat()
    except (OverflowError, OSError, TypeError, ValueError):
        pass
    return datetime.now(timezone.utc).isoformat()


def _sanitize_stop_votes_map(raw: Any) -> Dict[str, Dict[str, str]]:
    if not isinstance(raw, dict):
        return {}
    cleaned: Dict[str, Dict[str, str]] = {}
    for key, entry in raw.items():
        if not isinstance(key, str) or not isinstance(entry, dict):
            continue
        stop_id = str(entry.get("stop_id") or "").strip()
        voter = str(entry.get("voter") or "").strip()
        vote = str(entry.get("vote") or "").strip().lower()
        if not stop_id or not voter or vote not in ("in", "skip"):
            continue
        label = str(entry.get("label") or stop_id).strip() or stop_id
        record: Dict[str, str] = {
            "stop_id": stop_id,
            "label": label,
            "voter": voter,
            "vote": vote,
        }
        updated_at = entry.get("updated_at")
        if isinstance(updated_at, str) and updated_at.strip():
            record["updated_at"] = updated_at.strip()
        cleaned[key] = record
    return cleaned


def _load_stop_votes(room_code: str) -> Dict[str, Dict[str, str]]:
    code = (room_code or "").strip().upper()
    if not code:
        return {}
    conn = get_connection()
    try:
        _ensure_stop_votes_column(conn)
        row = conn.execute(
            "SELECT stop_votes_json FROM trip_rooms WHERE UPPER(room_code) = ?",
            (code,),
        ).fetchone()
        if row is None or not row["stop_votes_json"]:
            return {}
        try:
            parsed = json.loads(row["stop_votes_json"])
        except (TypeError, ValueError):
            return {}
        return _sanitize_stop_votes_map(parsed)
    finally:
        conn.close()


def _derive_checklist_state(checklist: Any) -> Dict[str, bool]:
    if not isinstance(checklist, list):
        return {}
    state: Dict[str, bool] = {}
    for item in checklist:
        if not isinstance(item, dict):
            continue
        key = str(item.get("id") or item.get("label") or "").strip()
        if key:
            state[key] = bool(item.get("checked", False))
    return state


def _attach_room_extras(room: Dict[str, Any]) -> Dict[str, Any]:
    enriched = dict(room)
    enriched["stop_votes"] = _load_stop_votes(str(room.get("room_code") or ""))
    if "checklist_state" not in enriched:
        enriched["checklist_state"] = _derive_checklist_state(enriched.get("checklist"))
    return enriched


def _find_vote_key(
    stop_votes: Dict[str, Dict[str, str]],
    stop_id: str,
    voter: str,
) -> Optional[str]:
    stop_low = stop_id.lower()
    voter_low = voter.lower()
    for key, entry in stop_votes.items():
        if (
            str(entry.get("stop_id") or "").strip().lower() == stop_low
            and str(entry.get("voter") or "").strip().lower() == voter_low
        ):
            return key
    return None


def _apply_extended_sync_ops(
    room_code: str,
    client_id: str,
    ops: List[Dict[str, Any]],
) -> Dict[str, Any]:
    code = (room_code or "").strip().upper()
    if not code:
        raise ValueError("Trip room code is required.")
    clean_client_id = str(client_id or "").strip()
    if not clean_client_id:
        raise ValueError("client_id is required.")

    applied_op_ids: List[str] = []
    duplicate_op_ids: List[str] = []
    rejected_ops: List[Dict[str, Any]] = []
    results: List[Dict[str, Any]] = []

    conn = get_connection()
    conn.isolation_level = None
    try:
        conn.execute("BEGIN IMMEDIATE;")
        _ensure_stop_votes_column(conn)
        room_row = conn.execute(
            "SELECT room_code, checklist_json, stop_votes_json "
            "FROM trip_rooms WHERE UPPER(room_code) = ?",
            (code,),
        ).fetchone()
        if room_row is None:
            conn.execute("ROLLBACK;")
            raise ValueError(f"Trip room '{code}' not found.")

        canonical_code = str(room_row["room_code"])
        indexed_ops: List[Tuple[int, Dict[str, Any]]] = sorted(
            enumerate(ops),
            key=lambda pair: (
                int(pair[1].get("client_ts", 0))
                if not isinstance(pair[1].get("client_ts", 0), bool)
                and isinstance(pair[1].get("client_ts", 0), (int, float))
                else 0,
                pair[0],
            ),
        )

        for idx, raw_op in indexed_ops:
            op_id = str(raw_op.get("op_id") or "").strip()
            op_type = str(raw_op.get("op_type") or "").strip().upper()
            payload = raw_op.get("payload") if isinstance(raw_op.get("payload"), dict) else {}
            raw_ts = raw_op.get("client_ts", 0)
            client_ts = (
                int(raw_ts)
                if (not isinstance(raw_ts, bool) and isinstance(raw_ts, (int, float)))
                else 0
            )
            created_at_iso = _client_ts_to_iso_utc(client_ts)

            if not op_id:
                rej = {
                    "op_id": op_id,
                    "op_type": op_type,
                    "status": "rejected",
                    "detail": "Operation op_id must be a non-empty string.",
                    "server_id": None,
                    "client_uuid": None,
                }
                rejected_ops.append(rej)
                results.append(rej)
                continue

            existing_op = conn.execute(
                "SELECT op_id, room_code FROM room_ops WHERE op_id = ?",
                (op_id,),
            ).fetchone()
            if existing_op is not None:
                if str(existing_op["room_code"]).upper() != canonical_code.upper():
                    rej = {
                        "op_id": op_id,
                        "op_type": op_type,
                        "status": "rejected",
                        "detail": "op_id already belongs to a different room.",
                        "server_id": None,
                        "client_uuid": None,
                    }
                    rejected_ops.append(rej)
                    results.append(rej)
                    continue
                duplicate_op_ids.append(op_id)
                results.append(
                    {
                        "op_id": op_id,
                        "op_type": op_type,
                        "status": "duplicate",
                        "detail": "Operation already processed.",
                        "server_id": None,
                        "client_uuid": None,
                    }
                )
                continue

            sp_name = f"sp_ext_op_{idx}"
            conn.execute(f"SAVEPOINT {sp_name};")
            try:
                meta: Dict[str, Any] = {}
                if op_type == "STOP_VOTE":
                    stop_id = str(payload.get("stop_id") or payload.get("stopId") or "").strip()
                    voter = str(
                        payload.get("voter")
                        or payload.get("member_name")
                        or payload.get("name")
                        or ""
                    ).strip()
                    vote = str(payload.get("vote") or "").strip().lower()
                    if not stop_id:
                        raise ValueError("STOP_VOTE requires a non-empty stop_id.")
                    if not voter:
                        raise ValueError("STOP_VOTE requires a non-empty voter name.")
                    if vote not in ("in", "skip"):
                        raise ValueError("STOP_VOTE vote must be 'in' or 'skip'.")
                    label = str(payload.get("label") or stop_id).strip() or stop_id

                    cur_row = conn.execute(
                        "SELECT stop_votes_json FROM trip_rooms WHERE room_code = ?",
                        (canonical_code,),
                    ).fetchone()
                    raw_votes_text = cur_row["stop_votes_json"] if cur_row else "{}"
                    try:
                        parsed_votes = json.loads(raw_votes_text) if raw_votes_text else {}
                    except (TypeError, ValueError):
                        parsed_votes = {}
                    votes_map = _sanitize_stop_votes_map(parsed_votes)

                    existing_key = _find_vote_key(votes_map, stop_id, voter)
                    target_key = existing_key or f"{stop_id}::{voter.lower()}"
                    votes_map[target_key] = {
                        "stop_id": stop_id,
                        "label": label,
                        "voter": voter,
                        "vote": vote,
                        "updated_at": created_at_iso,
                    }
                    conn.execute(
                        "UPDATE trip_rooms SET stop_votes_json = ?, updated_at = ? WHERE room_code = ?",
                        (json.dumps(votes_map), created_at_iso, canonical_code),
                    )
                    meta = {"stop_id": stop_id, "voter": voter, "vote": vote}

                elif op_type == "CHECKLIST_ADD":
                    raw_item_id = payload.get("item_id")
                    if raw_item_id is None or str(raw_item_id).strip() == "":
                        raw_item_id = payload.get("id")
                    if raw_item_id is None or str(raw_item_id).strip() == "":
                        raw_item_id = payload.get("label")
                    item_id = str(raw_item_id or "").strip()
                    if not item_id:
                        raise ValueError("CHECKLIST_ADD requires a non-empty item_id or label.")
                    label = str(payload.get("label") or item_id).strip() or item_id
                    category = str(payload.get("category") or "Crew Checklist").strip() or "Crew Checklist"
                    priority = str(payload.get("priority") or "Recommended").strip() or "Recommended"
                    raw_checked = payload.get("checked", False)
                    if not isinstance(raw_checked, bool):
                        raise ValueError("CHECKLIST_ADD checked value must be a boolean.")

                    cur_row = conn.execute(
                        "SELECT checklist_json FROM trip_rooms WHERE room_code = ?",
                        (canonical_code,),
                    ).fetchone()
                    raw_chk_text = cur_row["checklist_json"] if cur_row else "[]"
                    try:
                        checklist = json.loads(raw_chk_text) if raw_chk_text else []
                    except (TypeError, ValueError):
                        checklist = []
                    if not isinstance(checklist, list):
                        checklist = []

                    item_low = item_id.lower()
                    already_exists = any(
                        isinstance(entry, dict)
                        and (
                            str(entry.get("id") or "").strip().lower() == item_low
                            or str(entry.get("label") or "").strip().lower() == label.lower()
                        )
                        for entry in checklist
                    )
                    if not already_exists:
                        checklist.append(
                            {
                                "id": item_id,
                                "category": category,
                                "label": label,
                                "priority": priority,
                                "checked": raw_checked,
                            }
                        )
                        conn.execute(
                            "UPDATE trip_rooms SET checklist_json = ?, updated_at = ? WHERE room_code = ?",
                            (json.dumps(checklist), created_at_iso, canonical_code),
                        )
                    meta = {"item_id": item_id, "label": label}

                applied_at = datetime.now(timezone.utc).isoformat()
                conn.execute(
                    "INSERT INTO room_ops ("
                    "op_id, room_code, op_type, client_id, client_ts, status, result_json, applied_at"
                    ") VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        op_id,
                        canonical_code,
                        op_type,
                        clean_client_id,
                        client_ts,
                        "applied",
                        json.dumps(meta),
                        applied_at,
                    ),
                )
                conn.execute(f"RELEASE SAVEPOINT {sp_name};")
                applied_op_ids.append(op_id)
                results.append(
                    {
                        "op_id": op_id,
                        "op_type": op_type,
                        "status": "applied",
                        "detail": None,
                        "server_id": None,
                        "client_uuid": None,
                    }
                )
            except (ValueError, sqlite3.Error) as exc:
                conn.execute(f"ROLLBACK TO SAVEPOINT {sp_name};")
                conn.execute(f"RELEASE SAVEPOINT {sp_name};")
                rej = {
                    "op_id": op_id,
                    "op_type": op_type,
                    "status": "rejected",
                    "detail": str(exc),
                    "server_id": None,
                    "client_uuid": None,
                }
                rejected_ops.append(rej)
                results.append(rej)

        conn.execute("COMMIT;")
        return {
            "room_code": canonical_code,
            "applied_op_ids": applied_op_ids,
            "duplicate_op_ids": duplicate_op_ids,
            "rejected_ops": rejected_ops,
            "results": results,
        }
    except Exception:
        if conn.in_transaction:
            conn.execute("ROLLBACK;")
        raise
    finally:
        conn.close()


@router.get("/api/emergency-directory")
def emergency_directory():
    return {"contacts": EMERGENCY_DIRECTORY}


@router.post("/api/expenses")
def add_expense(req: ExpenseCreateRequest):
    try:
        return create_expense(
            room_code=req.room_code,
            paid_by=req.paid_by,
            category=req.category,
            amount=req.amount,
            note=req.note,
            client_uuid=req.client_uuid,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/api/expenses/{room_code}")
def list_expenses(room_code: str):
    return {"expenses": list_room_expenses(room_code)}


@router.delete("/api/expenses/{expense_id}")
def delete_expense(expense_id: int):
    delete_expense_record(expense_id)
    return {"deleted": True, "id": expense_id}


@router.get("/api/expenses/{room_code}/settlement")
def get_expense_settlement(room_code: str, members: str = ""):
    clean_room = (room_code or "").strip().upper() or "LOCAL-DRAFT"
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT id, room_code, paid_by, category, amount, note, created_at FROM expenses WHERE UPPER(room_code) = ?",
            (clean_room,),
        ).fetchall()
    finally:
        conn.close()
    member_list = [m.strip() for m in members.split(",") if m.strip()]
    return settle_expenses([dict(r) for r in rows], member_list)


@router.post("/api/checklist/generate")
def generate_checklist_endpoint(req: ChecklistGenerateRequest):
    return generate_smart_checklist(
        destination=req.destination,
        days=req.days,
        age_group=req.age_group,
        season=req.season,
    )


@router.post("/api/rooms/create")
def create_room_endpoint(req: RoomCreateRequest):
    room = create_trip_room(
        destination=req.destination,
        origin=req.origin,
        days=req.days,
        age_group=req.age_group,
        season=req.season,
        members=[m.model_dump() for m in req.members],
        custom_room_code=req.custom_room_code,
    )
    return _attach_room_extras(room)


@router.get("/api/rooms/{room_code}")
def get_room_endpoint(room_code: str):
    room = get_trip_room(room_code)
    if not room:
        raise HTTPException(status_code=404, detail=f"Trip room '{room_code}' not found.")
    return _attach_room_extras(room)


@router.post("/api/rooms/{room_code}/join")
def join_room_endpoint(room_code: str, req: RoomJoinRequest):
    if not req.member_name.strip():
        raise HTTPException(status_code=400, detail="Member name is required.")
    room = join_trip_room(room_code=room_code, member_name=req.member_name, origin=req.origin)
    if not room:
        raise HTTPException(status_code=404, detail=f"Trip room '{room_code}' not found.")
    return _attach_room_extras(room)


@router.put("/api/rooms/{room_code}/checklist")
def update_room_checklist_endpoint(room_code: str, req: ChecklistUpdateRequest):
    room = update_room_checklist(room_code=room_code, checklist=req.checklist)
    if not room:
        raise HTTPException(status_code=404, detail=f"Trip room '{room_code}' not found.")
    return _attach_room_extras(room)


@router.post("/api/rooms/{room_code}/sync-ops", response_model=RoomSyncOpsResponse)
async def sync_room_ops_endpoint(room_code: str, payload: RoomSyncOpsRequest, request: Request):
    enforce_rate_limit(request, "sync_ops")
    if not payload.client_id.strip():
        raise HTTPException(status_code=400, detail="client_id is required.")

    raw_ops = [op.model_dump() for op in payload.ops]
    checklist_add_ops = [op for op in raw_ops if op["op_type"] == "CHECKLIST_ADD"]
    stop_vote_ops = [op for op in raw_ops if op["op_type"] == "STOP_VOTE"]
    core_ops = [op for op in raw_ops if op["op_type"] not in _EXTENDED_OP_TYPES]

    applied_op_ids: List[str] = []
    duplicate_op_ids: List[str] = []
    rejected_ops: List[Dict[str, Any]] = []
    results: List[Dict[str, Any]] = []

    try:
        if checklist_add_ops:
            add_res = _apply_extended_sync_ops(room_code, payload.client_id, checklist_add_ops)
            applied_op_ids.extend(add_res["applied_op_ids"])
            duplicate_op_ids.extend(add_res["duplicate_op_ids"])
            rejected_ops.extend(add_res["rejected_ops"])
            results.extend(add_res["results"])

        core_res = sync_room_operations(
            room_code=room_code,
            client_id=payload.client_id,
            ops=core_ops,
        )
        applied_op_ids.extend(core_res["applied_op_ids"])
        duplicate_op_ids.extend(core_res["duplicate_op_ids"])
        rejected_ops.extend(core_res["rejected_ops"])
        results.extend(core_res["results"])

        if stop_vote_ops:
            vote_res = _apply_extended_sync_ops(room_code, payload.client_id, stop_vote_ops)
            applied_op_ids.extend(vote_res["applied_op_ids"])
            duplicate_op_ids.extend(vote_res["duplicate_op_ids"])
            rejected_ops.extend(vote_res["rejected_ops"])
            results.extend(vote_res["results"])
    except ValueError as exc:
        msg = str(exc)
        status_code = 404 if "not found" in msg.lower() else 400
        raise HTTPException(status_code=status_code, detail=msg)

    canonical_code = core_res["room_code"]
    enriched_state = _attach_room_extras(core_res["room_state"])
    result = {
        "room_code": canonical_code,
        "client_id": core_res["client_id"],
        "applied_op_ids": applied_op_ids,
        "duplicate_op_ids": duplicate_op_ids,
        "rejected_ops": rejected_ops,
        "results": results,
        "room_state": enriched_state,
    }

    if len(result["applied_op_ids"]) > 0:
        await ws_manager.broadcast(
            result["room_code"],
            {
                "type": "ROOM_STATE_SYNC",
                "client_id": result["client_id"],
                "applied_op_ids": result["applied_op_ids"],
                "room_state": result["room_state"],
            },
        )
    return result


@router.websocket("/ws/rooms/{room_code}")
async def room_websocket(websocket: WebSocket, room_code: str):
    code = (room_code or "LOCAL-DRAFT").strip().upper() or "LOCAL-DRAFT"
    peers = await ws_manager.connect(code, websocket)
    await ws_manager.broadcast(code, {"type": "ROOM_PRESENCE", "room_code": code, "connected_peers": peers})
    try:
        while True:
            payload = await websocket.receive_json()
            if not isinstance(payload, dict):
                continue
            msg_type = str(payload.get("type") or "").upper()
            if msg_type == "SOS_TRIGGERED":
                try:
                    lat = float(payload.get("lat", 26.7271))
                    lng = float(payload.get("lng", 88.3953))
                    accuracy = float(payload.get("accuracy_m") or 0.0)
                except (TypeError, ValueError):
                    continue
                member_name = str(payload.get("member_name") or "Crew Member").strip() or "Crew Member"
                event_id = log_sos_event(code, member_name, lat, lng, accuracy)
                await ws_manager.broadcast(
                    code,
                    {
                        "type": "SOS_TRIGGERED",
                        "event_id": event_id,
                        "room_code": code,
                        "member_name": member_name,
                        "lat": lat,
                        "lng": lng,
                        "accuracy_m": accuracy,
                    },
                )
            elif msg_type == "SOS_RESOLVED":
                resolve_sos_events(code)
                await ws_manager.broadcast(code, {"type": "SOS_RESOLVED", "room_code": code})
            elif msg_type == "ROOM_STATE_SYNC":
                await ws_manager.broadcast(code, {**payload, "room_code": code}, exclude=websocket)
            elif msg_type == "REPLAN_APPLIED":
                await ws_manager.broadcast(code, {**payload, "room_code": code}, exclude=websocket)
    except (WebSocketDisconnect, Exception):
        remaining = ws_manager.disconnect(code, websocket)
        await ws_manager.broadcast(code, {"type": "ROOM_PRESENCE", "room_code": code, "connected_peers": remaining})
