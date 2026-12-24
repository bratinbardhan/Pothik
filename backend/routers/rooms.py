"""Trip rooms, offline sync-ops, expenses, checklists, emergency directory, and WebSocket router."""

from __future__ import annotations

import sqlite3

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
    return create_trip_room(
        destination=req.destination,
        origin=req.origin,
        days=req.days,
        age_group=req.age_group,
        season=req.season,
        members=[m.model_dump() for m in req.members],
        custom_room_code=req.custom_room_code,
    )


@router.get("/api/rooms/{room_code}")
def get_room_endpoint(room_code: str):
    room = get_trip_room(room_code)
    if not room:
        raise HTTPException(status_code=404, detail=f"Trip room '{room_code}' not found.")
    return room


@router.post("/api/rooms/{room_code}/join")
def join_room_endpoint(room_code: str, req: RoomJoinRequest):
    if not req.member_name.strip():
        raise HTTPException(status_code=400, detail="Member name is required.")
    room = join_trip_room(room_code=room_code, member_name=req.member_name, origin=req.origin)
    if not room:
        raise HTTPException(status_code=404, detail=f"Trip room '{room_code}' not found.")
    return room


@router.put("/api/rooms/{room_code}/checklist")
def update_room_checklist_endpoint(room_code: str, req: ChecklistUpdateRequest):
    room = update_room_checklist(room_code=room_code, checklist=req.checklist)
    if not room:
        raise HTTPException(status_code=404, detail=f"Trip room '{room_code}' not found.")
    return room


@router.post("/api/rooms/{room_code}/sync-ops", response_model=RoomSyncOpsResponse)
async def sync_room_ops_endpoint(room_code: str, payload: RoomSyncOpsRequest, request: Request):
    enforce_rate_limit(request, "sync_ops")
    if not payload.client_id.strip():
        raise HTTPException(status_code=400, detail="client_id is required.")
    try:
        result = sync_room_operations(
            room_code=room_code,
            client_id=payload.client_id,
            ops=[op.model_dump() for op in payload.ops],
        )
    except ValueError as exc:
        msg = str(exc)
        status_code = 404 if "not found" in msg.lower() else 400
        raise HTTPException(status_code=status_code, detail=msg)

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
