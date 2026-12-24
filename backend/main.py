from contextlib import asynccontextmanager
from pathlib import Path
import json
import logging
import re
import sqlite3
from typing import Optional
from fastapi import FastAPI, Header, HTTPException, Response, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from db import init_db, get_connection
from schemas import (
    VibePlanRequest,
    BudgetOptionsRequest,
    GroupMemberInput,
    BudgetRecalculateRequest,
    ExpenseCreateRequest,
    TrendingPickRecordRequest,
    RouteRequest,
    ReplanRequest,
    ProactiveCheckRequest,
    ProactiveCheckResponse,
    RoomMemberPayload,
    RoomCreateRequest,
    RoomJoinRequest,
    RoomSyncOpsRequest,
    RoomSyncOpsResponse,
    ChecklistUpdateRequest,
    ChecklistGenerateRequest,
    MeetupOriginInput,
    MeetupRequest,
    ItineraryLogisticsRequest,
    PdfExportRequest,
    FieldDossierRequest,
    SignupRequest,
    LoginRequest,
)
from auth_engine import ensure_auth_tables, signup_user, login_user, get_user_by_token, logout_token
from geo_live_engine import search_places, reverse_geocode
from planner_engine import parse_vibe_prompt, generate_trip_options, plan_by_budget, plan_by_vibe
from budget_engine import (
    calculate_group_budget,
    create_expense,
    delete_expense as delete_expense_record,
    list_expenses as list_room_expenses,
    settle_expenses,
)
from trending_engine import get_trending_picks, record_selection, ensure_plan_selections_table
from route_engine import build_itinerary_details, compute_corridor_routes, get_enroute_hub, replan_mid_trip
from crew_engine import (
    ensure_crew_tables,
    generate_smart_checklist,
    create_trip_room,
    get_trip_room,
    join_trip_room,
    update_room_checklist,
    solve_fair_meetup,
    sync_room_operations,
)
from collab_safety_engine import (
    EMERGENCY_DIRECTORY,
    ensure_sos_table,
    fetch_nearby_safety,
    log_sos_event,
    resolve_sos_events,
    ws_manager,
)
from logistics_pdf_engine import get_weather_and_packing
from pdf_engine import build_trip_pass_pdf
from field_dossier_engine import generate_field_dossier_pdf
from proactive_engine import evaluate_proactive_triggers

logger = logging.getLogger(__name__)
BASE_DIR = Path(__file__).resolve().parent
SEED_PATH = BASE_DIR / "data" / "north_bengal_seed.json"


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        init_db()
    except Exception:
        logger.exception("Database initialization failed during startup.")
        raise
    for ensure_fn in (
        ensure_auth_tables,
        ensure_plan_selections_table,
        ensure_crew_tables,
        ensure_sos_table,
    ):
        try:
            ensure_fn()
        except Exception:
            logger.exception("Optional startup table verification failed in %s.", ensure_fn.__name__)
    yield


app = FastAPI(title="Pothik API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"],
)


def load_seed() -> dict:
    if not SEED_PATH.exists():
        return {
            "destinations": [],
            "corridors": [],
            "stays_and_dining": [],
            "transport_options": [],
            "emergency_directory": {},
            "essentials_pois": [],
        }
    with SEED_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


@app.get("/api/health")
def health_check():
    seed_path = Path(__file__).resolve().parent / "data" / "north_bengal_seed.json"
    seed_count = 0
    if seed_path.exists():
        try:
            seed_data = json.loads(seed_path.read_text(encoding="utf-8"))
            seed_count = len(seed_data.get("destinations", []))
        except Exception:
            seed_count = 0

    tables = []
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
        ).fetchall()
        tables = [str(r["name"]) for r in rows]
    finally:
        conn.close()

    return {
        "status": "ok",
        "service": "pothik-api",
        "seed_destinations": seed_count,
        "tables": tables,
    }


@app.get("/api/geo/search")
def geo_search(
    q: str = "",
    limit: int = 5,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
):
    return {"query": q, "results": search_places(q, limit=limit, lat=lat, lng=lng)}


@app.get("/api/geo/reverse")
def geo_reverse(lat: float, lng: float):
    try:
        return reverse_geocode(lat, lng)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/destinations")
def get_destinations():
    return {"destinations": load_seed().get("destinations", [])}


@app.get("/api/corridors")
def get_corridors():
    return {"corridors": load_seed().get("corridors", [])}


@app.get("/api/stays-dining")
def get_stays_dining():
    return {"stays_and_dining": load_seed().get("stays_and_dining", [])}


@app.get("/api/transport")
def get_transport():
    return {"transport_options": load_seed().get("transport_options", [])}


@app.get("/api/emergency-directory")
def emergency_directory():
    return {"contacts": EMERGENCY_DIRECTORY}


def _extract_bearer(authorization: Optional[str]) -> str:
    if not authorization:
        return ""
    stripped = authorization.strip()
    if stripped.lower() == "bearer":
        return ""
    parts = stripped.split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return stripped


@app.post("/api/auth/signup")
def auth_signup(req: SignupRequest):
    try:
        return signup_user(
            name=req.name,
            email=req.email,
            password=req.password,
            home_city=req.home_city,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/auth/login")
def auth_login(req: LoginRequest):
    try:
        return login_user(email=req.email, password=req.password)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@app.get("/api/auth/me")
def auth_me(authorization: Optional[str] = Header(default=None)):
    user = get_user_by_token(_extract_bearer(authorization))
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    return {"user": user}


@app.post("/api/auth/logout")
def auth_logout(authorization: Optional[str] = Header(default=None)):
    logout_token(_extract_bearer(authorization))
    return {"logged_out": True}


@app.post("/api/plan/vibe")
def plan_from_vibe(req: VibePlanRequest):
    return plan_by_vibe(
        prompt=req.prompt,
        origin=req.origin,
        origin_lat=req.origin_lat,
        origin_lng=req.origin_lng,
        days=req.days,
        travelers=req.travelers,
        budget_inr=req.budget_inr,
        age_group=req.age_group,
        food_pref=req.food_pref,
        budget_per_person_inr=req.budget_per_person_inr,
        total_budget_inr=req.total_budget_inr,
        strict_budget=req.strict_budget,
        seed=load_seed(),
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )


@app.post("/api/plan/budget-options")
def plan_from_budget(req: BudgetOptionsRequest):
    result = plan_by_budget(
        budget_inr=req.budget_inr,
        travelers=req.travelers,
        days=req.days,
        age_group=req.age_group,
        origin=req.origin,
        food_pref=req.food_pref,
        vibe=req.vibe,
        origin_lat=req.origin_lat,
        origin_lng=req.origin_lng,
        preferred_destination=req.preferred_destination,
        destination=req.destination,
        dest_lat=req.dest_lat,
        dest_lng=req.dest_lng,
        strict_budget=req.strict_budget,
        budget_per_person_inr=req.budget_per_person_inr,
        total_budget_inr=req.total_budget_inr,
        seed=load_seed(),
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )
    return {"query": req.model_dump(), **result}


@app.post("/api/budget/recalculate")
def recalculate_budget(req: BudgetRecalculateRequest):
    return calculate_group_budget(
        members=[m.model_dump() for m in req.members],
        days=req.days,
        base_daily_stay_inr=req.base_daily_stay_inr,
        base_daily_food_per_person_inr=req.base_daily_food_per_person_inr,
        base_daily_transport_inr=req.base_daily_transport_inr,
        base_activities_per_person_inr=req.base_activities_per_person_inr,
        distance_km=req.distance_km,
        destination=req.destination,
        budget_per_person_inr=req.budget_per_person_inr,
        total_budget_inr=req.total_budget_inr,
        tier=req.tier,
    )


@app.post("/api/expenses")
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


@app.get("/api/expenses/{room_code}")
def list_expenses(room_code: str):
    return {"expenses": list_room_expenses(room_code)}


@app.delete("/api/expenses/{expense_id}")
def delete_expense(expense_id: int):
    delete_expense_record(expense_id)
    return {"deleted": True, "id": expense_id}


@app.get("/api/expenses/{room_code}/settlement")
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


@app.get("/api/trending-picks")
def trending_picks(
    origin: str = "Siliguri",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
):
    return get_trending_picks(origin=origin, lat=lat, lng=lng)


@app.post("/api/trending-picks/record")
def record_trending_pick_endpoint(req: TrendingPickRecordRequest):
    if not req.destination_name.strip():
        raise HTTPException(status_code=400, detail="destination_name is required.")
    return record_selection(
        destination_id=req.destination_id,
        destination_name=req.destination_name,
        origin=req.origin,
        room_code=(req.room_code or "").strip().upper() or "LOCAL-DRAFT",
    )


@app.post("/api/routes/plan")
def plan_corridor_routes(req: RouteRequest):
    return compute_corridor_routes(
        origin=req.origin,
        destination=req.destination,
        blocked_corridor_id=req.blocked_corridor_id,
        origin_lat=req.origin_lat,
        origin_lng=req.origin_lng,
        dest_lat=req.dest_lat,
        dest_lng=req.dest_lng,
        age_group=req.age_group,
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )


@app.get("/api/routes/enroute")
def enroute_hub(
    destination: str = "Darjeeling",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
):
    return get_enroute_hub(destination=destination, lat=lat, lng=lng)


@app.post("/api/routes/replan")
def replan_route(req: ReplanRequest):
    return replan_mid_trip(
        destination=req.destination,
        origin=req.origin,
        disruption=req.disruption,
        disruption_type=req.disruption_type,
        days_left=req.days_left,
        remaining_days=req.remaining_days,
        current_route_name=req.current_route_name,
        travelers=req.travelers,
        requested_changes=req.requested_changes,
        target_budget_inr=req.target_budget_inr,
        custom_note=req.custom_note,
        current_days_plan=req.current_days_plan,
        current_total_inr=req.current_total_inr,
        age_group=req.age_group,
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )


@app.post("/api/routes/proactive-check", response_model=ProactiveCheckResponse)
def proactive_route_check(req: ProactiveCheckRequest):
    return evaluate_proactive_triggers(
        origin=req.origin,
        destination=req.destination,
        corridor_id=req.corridor_id,
        days=req.days,
        travelers=req.travelers,
        age_group=req.age_group,
        route_eta_mins=req.route_eta_mins,
        departure_hour=req.departure_hour,
        eta_delay_mins=req.eta_delay_mins,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        forecast_override=req.forecast_override,
    )


@app.post("/api/checklist/generate")
def generate_checklist_endpoint(req: ChecklistGenerateRequest):
    return generate_smart_checklist(
        destination=req.destination,
        days=req.days,
        age_group=req.age_group,
        season=req.season,
    )


@app.post("/api/rooms/create")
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


@app.get("/api/rooms/{room_code}")
def get_room_endpoint(room_code: str):
    room = get_trip_room(room_code)
    if not room:
        raise HTTPException(status_code=404, detail=f"Trip room '{room_code}' not found.")
    return room


@app.post("/api/rooms/{room_code}/join")
def join_room_endpoint(room_code: str, req: RoomJoinRequest):
    if not req.member_name.strip():
        raise HTTPException(status_code=400, detail="Member name is required.")
    room = join_trip_room(room_code=room_code, member_name=req.member_name, origin=req.origin)
    if not room:
        raise HTTPException(status_code=404, detail=f"Trip room '{room_code}' not found.")
    return room


@app.put("/api/rooms/{room_code}/checklist")
def update_room_checklist_endpoint(room_code: str, req: ChecklistUpdateRequest):
    room = update_room_checklist(room_code=room_code, checklist=req.checklist)
    if not room:
        raise HTTPException(status_code=404, detail=f"Trip room '{room_code}' not found.")
    return room


@app.post("/api/rooms/{room_code}/sync-ops", response_model=RoomSyncOpsResponse)
async def sync_room_ops_endpoint(room_code: str, payload: RoomSyncOpsRequest):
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


@app.get("/api/nearby-safety")
def nearby_safety(lat: float = 26.7271, lng: float = 88.3953, radius_m: int = 6000):
    return fetch_nearby_safety(lat=lat, lng=lng, radius_m=radius_m)


@app.post("/api/meetup")
def fair_meetup_endpoint(req: MeetupRequest):
    return solve_fair_meetup(
        origins=[o.model_dump() for o in req.origins],
        mode=req.mode,
    )


@app.get("/api/weather-pack")
def weather_pack_endpoint(
    destination: str = "Darjeeling",
    days: int = 3,
    age_group: str = "Youth",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
):
    return get_weather_and_packing(
        destination=destination,
        days=days,
        age_group=age_group,
        lat=lat,
        lng=lng,
    )


@app.post("/api/itinerary/details")
def itinerary_details_endpoint(req: ItineraryLogisticsRequest):
    return build_itinerary_details(
        origin=req.origin,
        destination=req.destination,
        days=req.days,
        budget_inr=req.budget_inr,
        food_pref=req.food_pref,
        stay_and_dine_only=req.stay_and_dine_only,
        origin_lat=req.origin_lat,
        origin_lng=req.origin_lng,
        dest_lat=req.dest_lat,
        dest_lng=req.dest_lng,
        travelers=req.travelers,
        age_group=req.age_group,
        departure_hour=req.departure_hour,
        travel_month=req.travel_month,
        travel_weekday=req.travel_weekday,
        lead_time_hours=req.lead_time_hours,
        include_return_transit=req.include_return_transit,
        excursions=req.excursions,
    )


@app.post("/api/export-pdf")
def export_pdf_endpoint(req: PdfExportRequest):
    payload_dict = req.model_dump() if hasattr(req, "model_dump") else req.dict()
    pdf_bytes = build_trip_pass_pdf(payload_dict)
    safe_dest = re.sub(r"[^A-Za-z0-9_-]+", "_", (req.destination or "Trip").strip()).strip("_") or "Trip"
    safe_days = max(1, int(req.days or 1))
    filename = f"Pothik_{safe_dest}_{safe_days}D_TripPass.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/api/dossier/export")
def export_field_dossier_endpoint(req: FieldDossierRequest):
    payload_dict = req.model_dump() if hasattr(req, "model_dump") else req.dict()
    pdf_bytes = generate_field_dossier_pdf(payload_dict)
    safe_slug = (
        re.sub(r"[^a-z0-9]+", "-", (req.destination or "trip").strip().lower()).strip("-")
        or "trip"
    )[:48]
    filename = f"pothik-field-dossier-{safe_slug}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Pothik-Dossier-Version": "v2.5",
        },
    )


@app.websocket("/ws/rooms/{room_code}")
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
                await ws_manager.broadcast(code, {
                    "type": "SOS_TRIGGERED",
                    "event_id": event_id,
                    "room_code": code,
                    "member_name": member_name,
                    "lat": lat,
                    "lng": lng,
                    "accuracy_m": accuracy,
                })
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


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
