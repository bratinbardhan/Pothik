from __future__ import annotations

from datetime import datetime, timedelta, timezone
from functools import lru_cache
from io import BytesIO
import json
from pathlib import Path
import re
import sqlite3
from typing import Any, Dict, List, Optional, Tuple
from xml.sax.saxutils import escape as xml_escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Flowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from budget_engine import list_expenses, settle_expenses
from collab_safety_engine import EMERGENCY_DIRECTORY
from constraint_validator import summarize_constraint_badges, validate_trip_constraints
from crew_engine import get_trip_room
from proactive_engine import evaluate_proactive_triggers
from route_engine import CORRIDOR_PROFILES

# Canonical 60-30-10 Print-Safe Editorial Palette
WHITE = colors.white
PARCHMENT = colors.HexColor("#F1ECE1")
PINE_SLATE = colors.HexColor("#132625")
PINE_MID = colors.HexColor("#1C3836")
MOSS_MUTED = colors.HexColor("#3B5250")
BORDER_RULE = colors.HexColor("#CFC8B8")

EMERALD = colors.HexColor("#1B5E3F")
EMERALD_BG = colors.HexColor("#EAF3EE")
MUGA_GOLD = colors.HexColor("#C97A1B")
MUGA_BG = colors.HexColor("#FBF3E7")
VERMILION = colors.HexColor("#B83227")
VERMILION_BG = colors.HexColor("#FAECEA")

IST_TZ = timezone(timedelta(hours=5, minutes=30))
SEED_PATH = Path(__file__).resolve().parent / "data" / "north_bengal_seed.json"

MONTH_NAMES = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)

_FORBIDDEN_PAYMENT_KEYS = frozenset(
    {"vpa", "upi", "upi_id", "upi_vpa", "payee_vpa", "upi_uri", "qr_payload"}
)

_EMOJI_RE = re.compile(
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
    "\uFE0E\uFE0F"
    "\u200D"
    "]+"
)

_CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+")

_TEXT_REPLACEMENTS: Tuple[Tuple[str, str], ...] = (
    ("\u20b9", "Rs. "),
    ("\u20ac", "EUR "),
    ("\u00a3", "GBP "),
    ("\u00a5", "JPY "),
    ("\u00b7", " | "),
    ("\u2022", " - "),
    ("\u2014", " - "),
    ("\u2013", " - "),
    ("\u2212", "-"),
    ("\u2192", " -> "),
    ("\u21d2", " -> "),
    ("\u2190", " <- "),
    ("\u00b0C", " C"),
    ("\u00b0c", " C"),
    ("\u00b0", " deg"),
    ("\u2018", "'"),
    ("\u2019", "'"),
    ("\u201c", '"'),
    ("\u201d", '"'),
    ("\u2026", "..."),
    ("\u00a0", " "),
)

_DEFAULT_PACKING_ITEMS: Tuple[Dict[str, str], ...] = (
    {
        "label": "Original Government Photo ID + 2 photocopies (Voter ID / Passport / DL for Sikkim)",
        "category": "Permits & IDs",
        "priority": "Mandatory",
        "status": "Pending",
    },
    {
        "label": "Small-denomination INR cash (Rs. 100 / Rs. 200 / Rs. 500) for weak-UPI hill stretches",
        "category": "Money & Transit",
        "priority": "Mandatory",
        "status": "Pending",
    },
    {
        "label": "Power bank, printed Field Dossier copy, and offline corridor map saved on device",
        "category": "Navigation & Power",
        "priority": "Mandatory",
        "status": "Pending",
    },
    {
        "label": "Layered warm jacket, rain shell, grip walking shoes, and basic motion-relief kit",
        "category": "Gear & Health",
        "priority": "Recommended",
        "status": "Pending",
    },
)

_SUPPLEMENTAL_EMERGENCY_CONTACTS: Tuple[Dict[str, str], ...] = (
    {
        "service": "Ambulance / EMRI (National)",
        "number": "108",
        "region": "Emergency medical dispatch across WB & Sikkim",
        "category": "Medical",
    },
    {
        "service": "Sikkim Police Control Room (NH10 / Gangtok)",
        "number": "03592-202022",
        "region": "Gangtok, Rangpo & state highway updates",
        "category": "Police",
    },
    {
        "service": "STNM Referral Hospital, Gangtok",
        "number": "03592-202049",
        "region": "State multi-specialty emergency care",
        "category": "Medical",
    },
    {
        "service": "Pelling / Gyalshing Police Desk",
        "number": "03595-250222",
        "region": "West Sikkim emergency assistance",
        "category": "Police",
    },
)


def _plain_pdf_text(value: Any) -> str:
    """Normalize text to ASCII, strip emojis, and replace INR symbol with 'Rs. '."""
    if value is None:
        return ""
    text = str(value)
    for src, dst in _TEXT_REPLACEMENTS:
        text = text.replace(src, dst)
    text = _EMOJI_RE.sub("", text)
    text = _CONTROL_RE.sub(" ", text)
    text = text.encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _safe_pdf_text(value: Any) -> str:
    """Sanitize text for ReportLab Paragraph XML (strip emojis, INR -> Rs., XML-escape)."""
    return xml_escape(_plain_pdf_text(value))


def _strip_forbidden_keys(obj: Any) -> Any:
    if isinstance(obj, dict):
        return {
            k: _strip_forbidden_keys(v)
            for k, v in obj.items()
            if str(k).strip().lower() not in _FORBIDDEN_PAYMENT_KEYS
        }
    if isinstance(obj, list):
        return [_strip_forbidden_keys(item) for item in obj]
    return obj


def _safe_int(value: Any, default: int = 0) -> int:
    if value is None or isinstance(value, bool):
        return default
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return default


def _safe_float(value: Any, default: Optional[float] = None) -> Optional[float]:
    if value is None or isinstance(value, bool):
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _fmt_inr(value: Any, decimals: int = 0, prefix: str = "INR") -> str:
    num = _safe_float(value, None)
    if num is None:
        return f"{prefix} 0"
    if decimals > 0:
        return f"{prefix} {num:,.{decimals}f}"
    return f"{prefix} {int(round(num)):,}"


def _fmt_duration(minutes: Any) -> str:
    mins = _safe_int(minutes, 0)
    if mins <= 0:
        return "Variable"
    if mins >= 60:
        return f"{mins // 60}h {mins % 60:02d}m"
    return f"{mins} min"


def _fmt_hour_ist(hour_value: Optional[float], default_label: str = "08:00 IST (default)") -> str:
    if hour_value is None:
        return default_label
    clamped = max(0.0, min(23.99, float(hour_value)))
    total_mins = min(23 * 60 + 59, int(round(clamped * 60)))
    return f"{total_mins // 60:02d}:{total_mins % 60:02d} IST"


@lru_cache(maxsize=1)
def _load_seed_data() -> Dict[str, Any]:
    if not SEED_PATH.exists():
        return {}
    try:
        raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
        return raw if isinstance(raw, dict) else {}
    except Exception:
        return {}


def _resolve_offline_routes(
    origin: str,
    destination: str,
    corridor_id: Optional[str],
    route_summary: Optional[Dict[str, Any]],
) -> Dict[str, Any]:
    """Assemble primary route and landslide bypass options strictly offline."""
    clean_orig = _plain_pdf_text(origin) or "Siliguri"
    clean_dest = _plain_pdf_text(destination) or "Darjeeling"
    dest_low = clean_dest.lower()
    cid_low = _plain_pdf_text(corridor_id).lower()

    catalog: List[Dict[str, Any]] = []

    for key, profiles in CORRIDOR_PROFILES.items():
        if key in dest_low:
            for prof in profiles:
                catalog.append(
                    {
                        "id": str(prof.get("id") or ""),
                        "name": str(prof.get("name") or ""),
                        "distance_km": _safe_float(prof.get("distance_km")),
                        "duration_min": _safe_int(prof.get("duration_min"), 0),
                        "risk_level": str(prof.get("landslide_risk") or "Moderate"),
                        "vehicle_note": str(prof.get("vehicle_note") or ""),
                        "highlights": [str(h) for h in (prof.get("highlights") or []) if h],
                    }
                )
            break

    if not catalog:
        seed = _load_seed_data()
        for corridor in seed.get("corridors", []) or []:
            c_dest = str(corridor.get("destination") or "").strip().lower()
            if not c_dest or (c_dest not in dest_low and not (len(dest_low) >= 4 and dest_low in c_dest)):
                continue
            base_km = _safe_float(corridor.get("distance_km_approx"), 0.0) or 0.0
            base_min = _safe_int(corridor.get("duration_min_approx"), 0)
            stops = [str(s.get("name")) for s in (corridor.get("en_route_stops") or []) if isinstance(s, dict) and s.get("name")]
            for idx, rt in enumerate(corridor.get("routes") or []):
                if not isinstance(rt, dict):
                    continue
                extra = _safe_int(rt.get("extra_minutes_vs_primary"), 0)
                dur = max(0, base_min + extra) if base_min else 0
                dist = round(base_km * (1.0 + (extra / max(base_min, 60)) * 0.65), 1) if base_km else None
                raw_label = re.sub(r"^(?:Primary|Alt\s*\d+)\s*:\s*", "", str(rt.get("label") or f"Route {idx + 1}"), flags=re.IGNORECASE).strip()
                catalog.append(
                    {
                        "id": f"{corridor.get('id', 'corridor')}-{rt.get('route_type', idx)}",
                        "name": raw_label,
                        "distance_km": dist,
                        "duration_min": dur,
                        "risk_level": str(rt.get("risk_level") or "Moderate"),
                        "vehicle_note": str(rt.get("vehicle_advice") or rt.get("road_notes") or ""),
                        "highlights": stops[:3],
                    }
                )
            break

    primary: Optional[Dict[str, Any]] = None
    alternates: List[Dict[str, Any]] = []

    if catalog:
        primary_idx = 0
        if cid_low:
            for idx, item in enumerate(catalog):
                if cid_low == item["id"].lower() or cid_low in item["id"].lower() or cid_low in item["name"].lower():
                    primary_idx = idx
                    break
        primary = dict(catalog[primary_idx])
        alternates = [dict(item) for idx, item in enumerate(catalog) if idx != primary_idx]

    if isinstance(route_summary, dict) and route_summary:
        clean_summary = _strip_forbidden_keys(route_summary)
        summary_name = (
            clean_summary.get("name")
            or clean_summary.get("route_name")
            or clean_summary.get("label")
            or (primary["name"] if primary else f"{clean_orig} to {clean_dest} Corridor")
        )
        summary_dist = (
            _safe_float(clean_summary.get("distance_km"))
            or _safe_float(clean_summary.get("distance_km_approx"))
            or (primary["distance_km"] if primary else None)
        )
        summary_dur = (
            _safe_int(clean_summary.get("duration_min"), 0)
            or _safe_int(clean_summary.get("duration_min_approx"), 0)
            or _safe_int(clean_summary.get("eta_mins"), 0)
            or _safe_int(clean_summary.get("route_eta_mins"), 0)
            or (primary["duration_min"] if primary else 0)
        )
        summary_risk = (
            clean_summary.get("landslide_risk")
            or clean_summary.get("risk_level")
            or clean_summary.get("risk")
            or (primary["risk_level"] if primary else "Moderate")
        )
        summary_vehicle = (
            clean_summary.get("vehicle_note")
            or clean_summary.get("vehicle_advice")
            or clean_summary.get("road_notes")
            or (primary["vehicle_note"] if primary else "Confirm local road clearance before departure.")
        )
        summary_highlights = (
            [str(h) for h in (clean_summary.get("highlights") or clean_summary.get("en_route_stops") or []) if h]
            if isinstance(clean_summary.get("highlights") or clean_summary.get("en_route_stops"), list)
            else (primary["highlights"] if primary else [])
        )
        primary = {
            "id": str(clean_summary.get("id") or corridor_id or (primary["id"] if primary else "")),
            "name": str(summary_name),
            "distance_km": summary_dist,
            "duration_min": summary_dur,
            "risk_level": str(summary_risk),
            "vehicle_note": str(summary_vehicle),
            "highlights": summary_highlights[:4],
        }

        caller_alts = clean_summary.get("alternates") or clean_summary.get("bypass_routes") or clean_summary.get("routes")
        if isinstance(caller_alts, list) and caller_alts:
            parsed_alts: List[Dict[str, Any]] = []
            for alt in caller_alts:
                if not isinstance(alt, dict):
                    continue
                alt_name = alt.get("name") or alt.get("label") or alt.get("route_name") or "Alternate Route"
                if str(alt_name).strip().lower() == str(primary["name"]).strip().lower():
                    continue
                parsed_alts.append(
                    {
                        "id": str(alt.get("id") or ""),
                        "name": str(alt_name),
                        "distance_km": _safe_float(alt.get("distance_km")),
                        "duration_min": _safe_int(alt.get("duration_min"), 0),
                        "risk_level": str(alt.get("landslide_risk") or alt.get("risk_level") or "Moderate"),
                        "vehicle_note": str(alt.get("vehicle_note") or alt.get("vehicle_advice") or alt.get("road_notes") or ""),
                    }
                )
            if parsed_alts:
                alternates = parsed_alts

    if primary is None:
        primary = {
            "id": corridor_id or "regional-corridor",
            "name": f"{clean_orig} to {clean_dest} Regional Corridor",
            "distance_km": None,
            "duration_min": 0,
            "risk_level": "Verify Locally",
            "vehicle_note": "No pre-cached polyline profile found. Confirm road conditions and timing at the local taxi stand before departure.",
            "highlights": [],
        }

    return {"primary": primary, "alternates": alternates[:4]}


def _build_emergency_directory() -> List[Dict[str, str]]:
    """Return static North Bengal & Sikkim emergency contacts aligned with collab_safety_engine."""
    entries: List[Dict[str, str]] = []
    seen: set[Tuple[str, str]] = set()

    for raw in list(EMERGENCY_DIRECTORY) + list(_SUPPLEMENTAL_EMERGENCY_CONTACTS):
        if not isinstance(raw, dict):
            continue
        service = str(raw.get("service") or raw.get("label") or "").strip()
        number = str(raw.get("number") or "").strip()
        region = str(raw.get("region") or raw.get("note") or "").strip()
        if not service or not number:
            continue
        key = (number, service.lower())
        if key in seen:
            continue
        seen.add(key)
        entries.append({"service": service, "number": number, "region": region})
    return entries


def _normalize_itinerary_days(itinerary: Any) -> List[Dict[str, Any]]:
    if not isinstance(itinerary, list):
        return []
    days_out: List[Dict[str, Any]] = []
    for idx, raw_day in enumerate(itinerary[:14]):
        if isinstance(raw_day, str):
            text = _plain_pdf_text(raw_day)
            if text:
                days_out.append({"day": idx + 1, "title": f"Day {idx + 1}", "lines": [text]})
            continue
        if not isinstance(raw_day, dict):
            continue
        clean_day = _strip_forbidden_keys(raw_day)
        day_num = clean_day.get("day") or (idx + 1)
        title = str(clean_day.get("title") or f"Day {day_num} Schedule")
        lines: List[str] = []

        raw_stops = clean_day.get("stops") or clean_day.get("activities") or clean_day.get("slots") or []
        if isinstance(raw_stops, list):
            for stop in raw_stops:
                if isinstance(stop, dict):
                    t_slot = str(stop.get("time") or stop.get("slot") or "").strip()
                    s_name = str(stop.get("title") or stop.get("name") or stop.get("activity") or "").strip()
                    s_note = str(stop.get("note") or stop.get("tip") or "").strip()
                    parts = []
                    if t_slot:
                        parts.append(f"{t_slot}:")
                    if s_name:
                        parts.append(s_name)
                    if s_note:
                        parts.append(f"- {s_note}" if s_name else s_note)
                    if parts:
                        lines.append(" ".join(parts))
                elif stop is not None and str(stop).strip():
                    lines.append(str(stop).strip())

        for slot_key, slot_label in (("morning", "Morning"), ("afternoon", "Afternoon"), ("evening", "Evening")):
            slot_val = clean_day.get(slot_key)
            if isinstance(slot_val, str) and slot_val.strip():
                lines.append(f"{slot_label}: {slot_val.strip()}")

        advisory = clean_day.get("advisory") or clean_day.get("note") or clean_day.get("notes")
        if isinstance(advisory, str) and advisory.strip():
            lines.append(f"Note: {advisory.strip()}")

        days_out.append({"day": day_num, "title": title, "lines": lines})
    return days_out


def _hydrate_room_data(room_code_raw: Optional[str]) -> Dict[str, Any]:
    """Hydrate room crew, checklist, expenses, and INR settlements safely from SQLite."""
    clean_code = _plain_pdf_text(room_code_raw).upper()
    if not clean_code or clean_code == "LOCAL-DRAFT":
        return {
            "room_code": "",
            "status": "none",
            "members": [],
            "permits": [],
            "checklist": [],
            "expenses": [],
            "settlement": {"total_spent_inr": 0.0, "equal_share_inr": 0.0, "balances": [], "settlements": []},
            "season": "",
            "age_group": "",
        }

    try:
        room = get_trip_room(clean_code)
    except sqlite3.Error:
        room = None

    if not room:
        return {
            "room_code": clean_code,
            "status": "not_found",
            "members": [],
            "permits": [],
            "checklist": [],
            "expenses": [],
            "settlement": {"total_spent_inr": 0.0, "equal_share_inr": 0.0, "balances": [], "settlements": []},
            "season": "",
            "age_group": "",
        }

    members = [
        {
            "name": str(m.get("name") or f"Traveler {idx + 1}"),
            "origin": str(m.get("origin") or room.get("origin") or "Siliguri"),
        }
        for idx, m in enumerate(room.get("members") or [])
        if isinstance(m, dict)
    ]
    member_names = [m["name"] for m in members]

    try:
        expenses = list_expenses(clean_code)
    except sqlite3.Error:
        expenses = []

    sanitized_expenses = [
        {
            "paid_by": str(exp.get("paid_by") or "Traveler"),
            "category": str(exp.get("category") or "General"),
            "amount": float(_safe_float(exp.get("amount"), 0.0) or 0.0),
            "note": str(exp.get("note") or ""),
        }
        for exp in expenses
        if isinstance(exp, dict)
    ]

    settlement = settle_expenses(sanitized_expenses, member_names)

    checklist_out: List[Dict[str, str]] = []
    for item in room.get("checklist") or []:
        if not isinstance(item, dict):
            continue
        checklist_out.append(
            {
                "label": str(item.get("label") or item.get("item") or "Checklist Item"),
                "category": str(item.get("category") or "General"),
                "priority": str(item.get("priority") or "Recommended"),
                "status": "Done" if bool(item.get("checked")) else "Pending",
            }
        )

    permits_out = [
        {
            "title": str(p.get("title") or "Regional Permit"),
            "requirement": str(p.get("requirement") or ""),
            "where": str(p.get("where") or ""),
        }
        for p in (room.get("permits") or [])
        if isinstance(p, dict)
    ]

    return {
        "room_code": clean_code,
        "status": "found",
        "members": members,
        "permits": permits_out,
        "checklist": checklist_out,
        "expenses": sanitized_expenses,
        "settlement": settlement,
        "season": str(room.get("season") or ""),
        "age_group": str(room.get("age_group") or ""),
    }


def assemble_field_dossier_data(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Deterministically assemble all 5 offline Field Dossier sections with zero network calls."""
    clean_payload = _strip_forbidden_keys(payload or {})
    origin = _plain_pdf_text(clean_payload.get("origin")) or "Siliguri"
    destination = _plain_pdf_text(clean_payload.get("destination")) or "Darjeeling"
    corridor_id = _plain_pdf_text(clean_payload.get("corridor_id")) or None
    days = max(1, min(21, _safe_int(clean_payload.get("days"), 3)))
    travelers = max(1, min(25, _safe_int(clean_payload.get("travelers"), 2)))
    age_group = _plain_pdf_text(clean_payload.get("age_group")) or "Mixed"

    budget_raw = _safe_float(clean_payload.get("budget_inr"), None)
    budget_inr = budget_raw if (budget_raw is not None and budget_raw > 0) else None

    dep_raw = _safe_float(clean_payload.get("departure_hour"), None)
    departure_hour = max(0.0, min(23.99, dep_raw)) if dep_raw is not None else None

    ist_now = datetime.now(IST_TZ)
    month_raw = clean_payload.get("travel_month")
    travel_month = max(1, min(12, _safe_int(month_raw, ist_now.month))) if month_raw is not None else ist_now.month
    generated_at_ist = ist_now.strftime("%d %b %Y, %I:%M %p IST")

    route_info = _resolve_offline_routes(
        origin=origin,
        destination=destination,
        corridor_id=corridor_id,
        route_summary=clean_payload.get("route_summary"),
    )
    primary_dur_min = _safe_int(route_info["primary"].get("duration_min"), 0)
    route_eta_arg: Optional[float] = float(primary_dur_min) if primary_dur_min > 0 else None

    raw_constraint = clean_payload.get("constraint_report")
    if isinstance(raw_constraint, dict) and raw_constraint:
        constraint_report = dict(raw_constraint)
        constraint_report.setdefault("status", "advisory")
        constraint_report.setdefault("summary", f"Constraint report attached for {origin} to {destination}.")
        constraint_report.setdefault("checks_passed", [])
        constraint_report.setdefault("warnings", [])
        constraint_report.setdefault("auto_adjustments", {})
        if not constraint_report.get("badges"):
            constraint_report["badges"] = summarize_constraint_badges(constraint_report)
    else:
        constraint_report = validate_trip_constraints(
            origin=origin,
            destination=destination,
            days=days,
            travelers=travelers,
            age_group=age_group,
            route_eta_mins=route_eta_arg,
            departure_hour=departure_hour,
            corridor_id=corridor_id,
            travel_month=travel_month,
        )
        constraint_report["badges"] = summarize_constraint_badges(constraint_report)

    raw_proactive = clean_payload.get("proactive_report")
    proactive_offline_default = False
    if isinstance(raw_proactive, dict) and raw_proactive:
        proactive_report = dict(raw_proactive)
        proactive_report.setdefault("status", "clear")
        proactive_report.setdefault("summary", f"Proactive advisory snapshot attached for {origin} to {destination}.")
        proactive_report.setdefault("triggers", [])
        proactive_report.setdefault("recommended_actions", [])
        if proactive_report.get("total_inr_delta_estimate") is None:
            proactive_report["total_inr_delta_estimate"] = sum(
                _safe_int(t.get("inr_delta_estimate"), 0)
                for t in (proactive_report.get("triggers") or [])
                if isinstance(t, dict)
            )
        proactive_report.setdefault("source", "provided")
    else:
        proactive_offline_default = True
        proactive_report = evaluate_proactive_triggers(
            origin=origin,
            destination=destination,
            corridor_id=corridor_id,
            days=days,
            travelers=travelers,
            age_group=age_group,
            route_eta_mins=route_eta_arg,
            departure_hour=departure_hour,
            travel_month=travel_month,
            forecast_override={},
        )

    room_data = _hydrate_room_data(clean_payload.get("room_code"))
    itinerary_days = _normalize_itinerary_days(clean_payload.get("itinerary"))
    emergency_directory = _build_emergency_directory()

    return {
        "brief": {
            "origin": origin,
            "destination": destination,
            "corridor_name": route_info["primary"]["name"],
            "corridor_id": corridor_id or route_info["primary"].get("id") or "",
            "days": days,
            "travelers": travelers,
            "age_group": age_group,
            "budget_inr": budget_inr,
            "departure_hour_label": _fmt_hour_ist(departure_hour),
            "travel_month": travel_month,
            "travel_month_label": MONTH_NAMES[travel_month - 1],
            "generated_at_ist": generated_at_ist,
            "room_code": room_data["room_code"] or "Standalone Brief",
        },
        "constraint_report": constraint_report,
        "route_info": route_info,
        "proactive_report": proactive_report,
        "proactive_offline_default": proactive_offline_default,
        "itinerary_days": itinerary_days,
        "room_data": room_data,
        "emergency_directory": emergency_directory,
    }


def _draw_pothik_crest(
    canvas,
    cx: float,
    cy: float,
    radius: float,
    ring_color,
    peak_color,
    sun_color,
    stroke_w: float = 1.15,
) -> None:
    canvas.saveState()
    canvas.setStrokeColor(ring_color)
    canvas.setLineWidth(stroke_w)
    canvas.circle(cx, cy, radius, stroke=1, fill=0)

    base_y = cy - radius * 0.34
    canvas.setStrokeColor(peak_color)
    canvas.setLineWidth(stroke_w * 0.95)
    p = canvas.beginPath()
    p.moveTo(cx - radius * 0.62, base_y)
    p.lineTo(cx - radius * 0.16, cy + radius * 0.38)
    p.lineTo(cx + radius * 0.12, cy - radius * 0.02)
    p.lineTo(cx + radius * 0.34, cy + radius * 0.24)
    p.lineTo(cx + radius * 0.64, base_y)
    p.close()
    canvas.drawPath(p, stroke=1, fill=0)

    canvas.setStrokeColor(sun_color)
    canvas.setLineWidth(stroke_w * 0.85)
    canvas.line(cx - radius * 0.64, base_y - radius * 0.14, cx + radius * 0.64, base_y - radius * 0.14)

    canvas.setFillColor(sun_color)
    canvas.circle(cx + radius * 0.36, cy + radius * 0.44, radius * 0.12, stroke=0, fill=1)
    canvas.restoreState()


class _DossierMasthead(Flowable):
    def __init__(self, width: float, origin: str, destination: str, days: int, travelers: int, generated_at_ist: str):
        super().__init__()
        self.width = width
        self.height = 25 * mm
        self.origin = _plain_pdf_text(origin) or "Siliguri"
        self.destination = _plain_pdf_text(destination) or "Darjeeling"
        self.days = max(1, int(days))
        self.travelers = max(1, int(travelers))
        self.generated_at_ist = _plain_pdf_text(generated_at_ist)

    def draw(self) -> None:
        c = self.canv
        w = self.width
        h = self.height
        c.saveState()

        c.setFillColor(PINE_SLATE)
        c.rect(0, 0, w, h, stroke=0, fill=1)

        c.setFillColor(MUGA_GOLD)
        c.rect(0, 0, w, 1.3 * mm, stroke=0, fill=1)

        crest_cx = 11 * mm
        crest_cy = h * 0.54
        c.setFillColor(PINE_MID)
        c.circle(crest_cx, crest_cy, 6.8 * mm, stroke=0, fill=1)
        _draw_pothik_crest(c, crest_cx, crest_cy, 6.2 * mm, MUGA_GOLD, WHITE, MUGA_GOLD, stroke_w=1.05)

        text_x = 21.5 * mm
        c.setFillColor(MUGA_GOLD)
        c.setFont("Helvetica-Bold", 6.8)
        c.drawString(text_x, h - 6.8 * mm, "POTHIK FIELD DOSSIER | OFFLINE-READY REGIONAL TRAVEL BRIEF")

        c.setFillColor(WHITE)
        c.setFont("Times-Bold", 17)
        title = f"{self.origin[:22]} -> {self.destination[:22]}"
        c.drawString(text_x, h - 14.5 * mm, title)

        c.setFillColor(colors.HexColor("#DFDBD0"))
        c.setFont("Helvetica", 7.8)
        day_lbl = "Day" if self.days == 1 else "Days"
        pax_lbl = "Traveler" if self.travelers == 1 else "Travelers"
        c.drawString(text_x, h - 19.8 * mm, f"{self.days} {day_lbl} | {self.travelers} {pax_lbl} | Generated {self.generated_at_ist}")

        c.restoreState()


def _make_page_chrome(origin: str, destination: str, days: int):
    clean_orig = _plain_pdf_text(origin) or "Siliguri"
    clean_dest = _plain_pdf_text(destination) or "Darjeeling"

    def _draw_page(canvas, doc, is_first: bool) -> None:
        page_w, page_h = A4
        canvas.saveState()

        # Pure white print-safe ground
        canvas.setFillColor(WHITE)
        canvas.rect(0, 0, page_w, page_h, stroke=0, fill=1)

        if not is_first:
            top_y = page_h - 11.5 * mm
            canvas.setFillColor(PINE_SLATE)
            canvas.setFont("Times-Bold", 10.5)
            canvas.drawString(14 * mm, top_y, "pothik. Field Dossier")
            canvas.setFillColor(MOSS_MUTED)
            canvas.setFont("Helvetica", 7.5)
            canvas.drawRightString(
                page_w - 14 * mm,
                top_y + 0.4 * mm,
                f"{clean_orig[:20]} -> {clean_dest[:20]} | {days}D",
            )
            canvas.setStrokeColor(BORDER_RULE)
            canvas.setLineWidth(0.6)
            canvas.line(14 * mm, top_y - 2.6 * mm, page_w - 14 * mm, top_y - 2.6 * mm)

        # Editorial footer on every page
        foot_rule_y = 13.5 * mm
        canvas.setStrokeColor(BORDER_RULE)
        canvas.setLineWidth(0.6)
        canvas.line(14 * mm, foot_rule_y, page_w - 14 * mm, foot_rule_y)

        canvas.setFillColor(MOSS_MUTED)
        canvas.setFont("Helvetica", 7.4)
        canvas.drawString(14 * mm, 8.8 * mm, "Pothik Field Dossier | Offline-Ready Regional Travel Brief")

        canvas.setFillColor(PINE_SLATE)
        canvas.setFont("Courier-Bold", 7.6)
        canvas.drawRightString(page_w - 14 * mm, 8.8 * mm, f"Page {doc.page}")

        canvas.restoreState()

    return (
        lambda canvas, doc: _draw_page(canvas, doc, True),
        lambda canvas, doc: _draw_page(canvas, doc, False),
    )


def _build_styles() -> Dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    return {
        "section_title": ParagraphStyle(
            "DossierSectionTitle",
            parent=base["Heading2"],
            fontName="Times-Bold",
            fontSize=12.0,
            leading=14.5,
            textColor=PINE_SLATE,
        ),
        "section_sub": ParagraphStyle(
            "DossierSectionSub",
            parent=base["Normal"],
            fontName="Courier",
            fontSize=7.2,
            leading=9.5,
            textColor=MOSS_MUTED,
            alignment=TA_RIGHT,
        ),
        "subhead": ParagraphStyle(
            "DossierSubhead",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.4,
            leading=11.0,
            textColor=PINE_SLATE,
        ),
        "body": ParagraphStyle(
            "DossierBody",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.2,
            leading=11.4,
            textColor=PINE_SLATE,
        ),
        "muted": ParagraphStyle(
            "DossierMuted",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=7.6,
            leading=10.4,
            textColor=MOSS_MUTED,
        ),
        "label": ParagraphStyle(
            "DossierLabel",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=6.9,
            leading=9.2,
            textColor=MOSS_MUTED,
        ),
        "th": ParagraphStyle(
            "DossierTableHead",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=7.3,
            leading=9.5,
            textColor=PINE_SLATE,
        ),
        "th_right": ParagraphStyle(
            "DossierTableHeadRight",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=7.3,
            leading=9.5,
            textColor=PINE_SLATE,
            alignment=TA_RIGHT,
        ),
        "mono": ParagraphStyle(
            "DossierMono",
            parent=base["Normal"],
            fontName="Courier",
            fontSize=7.6,
            leading=10.2,
            textColor=PINE_SLATE,
        ),
        "mono_bold": ParagraphStyle(
            "DossierMonoBold",
            parent=base["Normal"],
            fontName="Courier-Bold",
            fontSize=7.8,
            leading=10.4,
            textColor=PINE_SLATE,
        ),
        "mono_right": ParagraphStyle(
            "DossierMonoRight",
            parent=base["Normal"],
            fontName="Courier-Bold",
            fontSize=7.8,
            leading=10.4,
            textColor=PINE_SLATE,
            alignment=TA_RIGHT,
        ),
        "seal_verified": ParagraphStyle(
            "DossierSealVerified",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.6,
            leading=11.0,
            textColor=EMERALD,
            alignment=TA_LEFT,
        ),
        "seal_advisory": ParagraphStyle(
            "DossierSealAdvisory",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.6,
            leading=11.0,
            textColor=MUGA_GOLD,
            alignment=TA_LEFT,
        ),
        "seal_alert": ParagraphStyle(
            "DossierSealAlert",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.6,
            leading=11.0,
            textColor=VERMILION,
            alignment=TA_LEFT,
        ),
        "sev_verified": ParagraphStyle(
            "DossierSevVerified",
            parent=base["Normal"],
            fontName="Courier-Bold",
            fontSize=7.3,
            leading=9.5,
            textColor=EMERALD,
        ),
        "sev_advisory": ParagraphStyle(
            "DossierSevAdvisory",
            parent=base["Normal"],
            fontName="Courier-Bold",
            fontSize=7.3,
            leading=9.5,
            textColor=MUGA_GOLD,
        ),
        "sev_alert": ParagraphStyle(
            "DossierSevAlert",
            parent=base["Normal"],
            fontName="Courier-Bold",
            fontSize=7.3,
            leading=9.5,
            textColor=VERMILION,
        ),
    }


def _section_header(title: str, subtitle: str, styles: Dict[str, ParagraphStyle], width: float) -> Table:
    tbl = Table(
        [[Paragraph(_safe_pdf_text(title), styles["section_title"]), Paragraph(_safe_pdf_text(subtitle), styles["section_sub"])]],
        colWidths=[width * 0.72, width * 0.28],
    )
    tbl.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
                ("LINEBELOW", (0, 0), (-1, 0), 1.0, PINE_SLATE),
            ]
        )
    )
    return tbl


def _verification_seal_meta(status: str) -> Tuple[str, Any, Any, str]:
    low = str(status or "").strip().lower()
    if low == "violation":
        return "Schedule Alert", VERMILION, VERMILION_BG, "seal_alert"
    if low == "advisory":
        return "Field Advisory", MUGA_GOLD, MUGA_BG, "seal_advisory"
    return "Field Verified", EMERALD, EMERALD_BG, "seal_verified"


def _severity_style_key(severity: str) -> Tuple[str, str]:
    low = str(severity or "").strip().lower()
    if low in ("violation", "alert", "high"):
        return "ALERT", "sev_alert"
    if low in ("advisory", "moderate"):
        return "ADVISORY", "sev_advisory"
    return "CLEAR", "sev_verified"


def _risk_style_key(risk_text: str) -> str:
    low = str(risk_text or "").strip().lower()
    if "high" in low:
        return "sev_alert"
    if "moderate" in low:
        return "sev_advisory"
    return "sev_verified"


def generate_field_dossier_pdf(payload: Dict[str, Any]) -> bytes:
    """Generate a high-trust printable A4 Field Dossier PDF offline using ReportLab."""
    data = assemble_field_dossier_data(payload)
    brief = data["brief"]
    constraint_report = data["constraint_report"]
    route_info = data["route_info"]
    proactive_report = data["proactive_report"]
    proactive_offline_default = bool(data["proactive_offline_default"])
    itinerary_days = data["itinerary_days"]
    room_data = data["room_data"]
    emergency_directory = data["emergency_directory"]

    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=16 * mm,
        bottomMargin=18 * mm,
        title=f"Pothik Field Dossier - {_plain_pdf_text(brief['destination'])}",
        author="Pothik Offline Brief Engine",
    )
    usable_w = A4[0] - doc.leftMargin - doc.rightMargin
    styles = _build_styles()
    story: List[Any] = []

    # ------------------------------------------------------------------
    # Section 1: Trip Brief & Field Verification Banner
    # ------------------------------------------------------------------
    story.append(
        _DossierMasthead(
            width=usable_w,
            origin=brief["origin"],
            destination=brief["destination"],
            days=brief["days"],
            travelers=brief["travelers"],
            generated_at_ist=brief["generated_at_ist"],
        )
    )
    story.append(Spacer(1, 3.5 * mm))
    story.append(_section_header("1. Trip Brief & Field Verification", "OFFLINE SNAPSHOT", styles, usable_w))
    story.append(Spacer(1, 2 * mm))

    nights = max(0, int(brief["days"]) - 1)
    budget_label = _fmt_inr(brief["budget_inr"], decimals=0, prefix="INR") if brief["budget_inr"] is not None else "Not specified"
    brief_rows = [
        [
            Paragraph("ROUTE", styles["label"]),
            Paragraph(f"<b>{_safe_pdf_text(brief['origin'])} -&gt; {_safe_pdf_text(brief['destination'])}</b>", styles["body"]),
            Paragraph("CORRIDOR", styles["label"]),
            Paragraph(_safe_pdf_text(brief["corridor_name"]), styles["body"]),
        ],
        [
            Paragraph("DURATION", styles["label"]),
            Paragraph(_safe_pdf_text(f"{brief['days']} Days / {nights} Nights"), styles["body"]),
            Paragraph("GROUP / AGE", styles["label"]),
            Paragraph(_safe_pdf_text(f"{brief['travelers']} Travelers | {brief['age_group']}"), styles["body"]),
        ],
        [
            Paragraph("DEPARTURE", styles["label"]),
            Paragraph(_safe_pdf_text(brief["departure_hour_label"]), styles["mono"]),
            Paragraph("TRAVEL MONTH", styles["label"]),
            Paragraph(_safe_pdf_text(brief["travel_month_label"]), styles["body"]),
        ],
        [
            Paragraph("BUDGET TARGET", styles["label"]),
            Paragraph(_safe_pdf_text(budget_label), styles["mono_bold"]),
            Paragraph("ROOM / REF", styles["label"]),
            Paragraph(_safe_pdf_text(brief["room_code"]), styles["mono"]),
        ],
    ]
    brief_tbl = Table(brief_rows, colWidths=[usable_w * 0.17, usable_w * 0.33, usable_w * 0.17, usable_w * 0.33])
    brief_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), PARCHMENT),
                ("BACKGROUND", (2, 0), (2, -1), PARCHMENT),
                ("BACKGROUND", (1, 0), (1, -1), WHITE),
                ("BACKGROUND", (3, 0), (3, -1), WHITE),
                ("BOX", (0, 0), (-1, -1), 0.75, BORDER_RULE),
                ("INNERGRID", (0, 0), (-1, -1), 0.45, BORDER_RULE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5.5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5.5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(brief_tbl)
    story.append(Spacer(1, 2.5 * mm))

    seal_label, seal_color, seal_bg, seal_style_key = _verification_seal_meta(constraint_report.get("status", "verified"))
    badges = [_plain_pdf_text(b) for b in (constraint_report.get("badges") or []) if _plain_pdf_text(b)]
    summary_text = _safe_pdf_text(constraint_report.get("summary") or "Regional rule check complete.")
    if str(proactive_report.get("status") or "").lower() == "alert":
        summary_text += " <b>Proactive Alert Active</b> - review Section 3 before departure."
    badge_line = f"<br/><i>{_safe_pdf_text(' | '.join(badges[:5]))}</i>" if badges else ""

    seal_tbl = Table(
        [
            [
                Paragraph(_safe_pdf_text(seal_label.upper()), styles[seal_style_key]),
                Paragraph(f"{summary_text}{badge_line}", styles["body"]),
            ]
        ],
        colWidths=[usable_w * 0.23, usable_w * 0.77],
    )
    seal_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, 0), seal_bg),
                ("BACKGROUND", (1, 0), (1, 0), WHITE),
                ("BOX", (0, 0), (-1, -1), 0.75, seal_color),
                ("LINEBEFORE", (0, 0), (0, -1), 3.0, seal_color),
                ("LINEBEFORE", (1, 0), (1, -1), 0.45, BORDER_RULE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(seal_tbl)
    story.append(Spacer(1, 3.5 * mm))

    # ------------------------------------------------------------------
    # Section 2: Regional Constraints, Permits & Border Handoffs (F22)
    # ------------------------------------------------------------------
    story.append(_section_header("2. Regional Constraints, Permits & Border Handoffs", "F22 RULE ENGINE", styles, usable_w))
    story.append(Spacer(1, 2 * mm))

    warnings = [w for w in (constraint_report.get("warnings") or []) if isinstance(w, dict)]
    if warnings:
        warn_rows = [
            [
                Paragraph("LEVEL", styles["th"]),
                Paragraph("RULE &amp; FIELD REASON", styles["th"]),
                Paragraph("REMEDIATION &amp; BUFFER", styles["th"]),
            ]
        ]
        for warn in warnings:
            sev_lbl, sev_style = _severity_style_key(warn.get("severity", "advisory"))
            w_title = _safe_pdf_text(warn.get("title") or warn.get("code") or "Regional Check")
            w_reason = _safe_pdf_text(warn.get("reason") or "")
            w_rem = _safe_pdf_text(warn.get("remediation") or "")
            w_buf = _safe_int(warn.get("time_buffer_mins"), 0)
            buf_txt = f" <b>[+{w_buf}m buffer]</b>" if w_buf > 0 else ""
            warn_rows.append(
                [
                    Paragraph(sev_lbl, styles[sev_style]),
                    Paragraph(f"<b>{w_title}</b><br/>{w_reason}", styles["body"]),
                    Paragraph(f"{w_rem}{buf_txt}", styles["body"]),
                ]
            )
        warn_tbl = Table(
            warn_rows,
            colWidths=[usable_w * 0.13, usable_w * 0.48, usable_w * 0.39],
            repeatRows=1,
        )
        warn_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), PARCHMENT),
                    ("LINEBELOW", (0, 0), (-1, 0), 0.9, PINE_SLATE),
                    ("BACKGROUND", (0, 1), (-1, -1), WHITE),
                    ("BOX", (0, 0), (-1, -1), 0.65, BORDER_RULE),
                    ("INNERGRID", (0, 1), (-1, -1), 0.4, BORDER_RULE),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(warn_tbl)
    else:
        ok_box = Table(
            [[Paragraph("[OK] No active permit, checkpost, altitude, or dusk violations detected for this brief.", styles["body"])]],
            colWidths=[usable_w],
        )
        ok_box.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), EMERALD_BG),
                    ("BOX", (0, 0), (-1, -1), 0.65, EMERALD),
                    ("LINEBEFORE", (0, 0), (0, -1), 2.5, EMERALD),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
                ]
            )
        )
        story.append(ok_box)

    auto_adj = constraint_report.get("auto_adjustments") if isinstance(constraint_report.get("auto_adjustments"), dict) else {}
    adj_parts: List[str] = []
    if auto_adj.get("recommended_departure_hour"):
        adj_parts.append(f"<b>Suggested Start:</b> {_safe_pdf_text(auto_adj['recommended_departure_hour'])}")
    if _safe_int(auto_adj.get("extra_buffer_mins"), 0) > 0:
        adj_parts.append(f"<b>Total Added Buffer:</b> +{_safe_int(auto_adj['extra_buffer_mins'], 0)} mins")
    if auto_adj.get("suggested_staging_hub"):
        adj_parts.append(f"<b>Acclimatization Staging Hub:</b> {_safe_pdf_text(auto_adj['suggested_staging_hub'])}")
    adj_notes = [_safe_pdf_text(n) for n in (auto_adj.get("notes") or []) if _plain_pdf_text(n)]
    if adj_notes:
        adj_parts.append("<b>Adjustments:</b> " + "; ".join(adj_notes[:5]))
    if adj_parts:
        story.append(Spacer(1, 2 * mm))
        adj_tbl = Table(
            [[Paragraph("<b>AUTO-ADJUSTMENT GUIDANCE</b><br/>" + "<br/>".join(adj_parts), styles["body"])]],
            colWidths=[usable_w],
        )
        adj_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), PARCHMENT),
                    ("BOX", (0, 0), (-1, -1), 0.6, BORDER_RULE),
                    ("LINEBEFORE", (0, 0), (0, -1), 2.5, MUGA_GOLD),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
                ]
            )
        )
        story.append(adj_tbl)

    checks_passed = [_safe_pdf_text(c) for c in (constraint_report.get("checks_passed") or []) if _plain_pdf_text(c)]
    if checks_passed:
        story.append(Spacer(1, 2 * mm))
        passed_html = "<b>PASSED CHECKS:</b> " + " &nbsp;|&nbsp; ".join(f"[OK] {item}" for item in checks_passed[:8])
        passed_tbl = Table([[Paragraph(passed_html, styles["muted"])]], colWidths=[usable_w])
        passed_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), WHITE),
                    ("BOX", (0, 0), (-1, -1), 0.5, BORDER_RULE),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                    ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
                ]
            )
        )
        story.append(passed_tbl)

    story.append(Spacer(1, 3.5 * mm))

    # ------------------------------------------------------------------
    # Section 3: Active Corridor, Landslide Bypasses & Weather Advisories (F24)
    # ------------------------------------------------------------------
    story.append(_section_header("3. Active Corridor, Landslide Bypasses & Weather Advisories", "F24 CORRIDOR BRIEF", styles, usable_w))
    story.append(Spacer(1, 2 * mm))

    primary = route_info["primary"]
    prim_dist = f"{primary['distance_km']:.1f} km" if primary.get("distance_km") else "Regional est."
    prim_eta = _fmt_duration(primary.get("duration_min"))
    prim_risk = str(primary.get("risk_level") or "Moderate")
    prim_risk_style = _risk_style_key(prim_risk)
    highlights_txt = ", ".join(_plain_pdf_text(h) for h in (primary.get("highlights") or [])[:4] if _plain_pdf_text(h))

    prim_lines = [
        f"<b>Primary Corridor:</b> {_safe_pdf_text(primary['name'])}",
        f"<b>Distance &amp; ETA:</b> {_safe_pdf_text(prim_dist)} | {_safe_pdf_text(prim_eta)} &nbsp;&nbsp;|&nbsp;&nbsp; <b>Risk:</b> {_safe_pdf_text(prim_risk)}",
    ]
    if primary.get("vehicle_note"):
        prim_lines.append(f"<b>Vehicle Note:</b> {_safe_pdf_text(primary['vehicle_note'])}")
    if highlights_txt:
        prim_lines.append(f"<b>Key Stops:</b> {_safe_pdf_text(highlights_txt)}")

    prim_tbl = Table(
        [
            [
                Paragraph("<br/>".join(prim_lines), styles["body"]),
                Paragraph(f"RISK<br/>{_safe_pdf_text(prim_risk.upper())}", styles[prim_risk_style]),
            ]
        ],
        colWidths=[usable_w * 0.80, usable_w * 0.20],
    )
    prim_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), WHITE),
                ("BACKGROUND", (1, 0), (1, 0), PARCHMENT),
                ("BOX", (0, 0), (-1, -1), 0.7, BORDER_RULE),
                ("LINEBEFORE", (1, 0), (1, -1), 0.45, BORDER_RULE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
            ]
        )
    )
    story.append(prim_tbl)

    alternates = route_info.get("alternates") or []
    if alternates:
        story.append(Spacer(1, 2 * mm))
        alt_rows = [
            [
                Paragraph("LANDSLIDE BYPASS / ALTERNATE", styles["th"]),
                Paragraph("DIST / ETA", styles["th"]),
                Paragraph("RISK", styles["th"]),
                Paragraph("ROAD &amp; VEHICLE NOTE", styles["th"]),
            ]
        ]
        for alt in alternates:
            a_dist = f"{alt['distance_km']:.1f} km" if alt.get("distance_km") else "-"
            a_eta = _fmt_duration(alt.get("duration_min"))
            a_risk = str(alt.get("risk_level") or "Moderate")
            a_risk_style = _risk_style_key(a_risk)
            alt_rows.append(
                [
                    Paragraph(f"<b>{_safe_pdf_text(alt['name'])}</b>", styles["body"]),
                    Paragraph(_safe_pdf_text(f"{a_dist} / {a_eta}"), styles["mono"]),
                    Paragraph(_safe_pdf_text(a_risk), styles[a_risk_style]),
                    Paragraph(_safe_pdf_text(alt.get("vehicle_note") or "Alternate hill corridor."), styles["muted"]),
                ]
            )
        alt_tbl = Table(
            alt_rows,
            colWidths=[usable_w * 0.30, usable_w * 0.17, usable_w * 0.15, usable_w * 0.38],
            repeatRows=1,
        )
        alt_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), PARCHMENT),
                    ("LINEBELOW", (0, 0), (-1, 0), 0.9, PINE_SLATE),
                    ("BACKGROUND", (0, 1), (-1, -1), WHITE),
                    ("BOX", (0, 0), (-1, -1), 0.6, BORDER_RULE),
                    ("INNERGRID", (0, 1), (-1, -1), 0.4, BORDER_RULE),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                    ("TOPPADDING", (0, 0), (-1, -1), 3.8),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3.8),
                ]
            )
        )
        story.append(alt_tbl)

    story.append(Spacer(1, 2.2 * mm))
    if proactive_offline_default:
        weather_basis = "Snapshot Basis: Offline baseline evaluation (no live weather lookup performed during PDF export)."
    else:
        src_val = str(proactive_report.get("source") or "provided").lower()
        if src_val == "forecast":
            weather_basis = "Snapshot Basis: Forecast advisory snapshot attached at export."
        elif src_val == "fallback":
            weather_basis = "Snapshot Basis: Offline fallback baseline (live weather unavailable)."
        else:
            weather_basis = "Snapshot Basis: Caller-provided weather and delay advisory snapshot."
    story.append(Paragraph(f"<i>{_safe_pdf_text(weather_basis)}</i>", styles["muted"]))
    story.append(Spacer(1, 1.4 * mm))

    triggers = [t for t in (proactive_report.get("triggers") or []) if isinstance(t, dict)]
    if triggers:
        trig_rows = [
            [
                Paragraph("LEVEL", styles["th"]),
                Paragraph("ADVISORY &amp; REASON", styles["th"]),
                Paragraph("ACTION / BYPASS PREVIEW", styles["th"]),
                Paragraph("EST. DELTA", styles["th_right"]),
            ]
        ]
        for trig in triggers:
            t_lbl, t_style = _severity_style_key(trig.get("severity", "advisory"))
            t_title = _safe_pdf_text(trig.get("title") or trig.get("code") or "Advisory")
            t_reason = _safe_pdf_text(trig.get("reason") or "")
            rem_lines = [_safe_pdf_text(trig.get("remediation") or "")]
            if trig.get("bypass_corridor"):
                rem_lines.append(f"<b>Bypass:</b> {_safe_pdf_text(trig['bypass_corridor'])}")
            if trig.get("suggested_window"):
                rem_lines.append(f"<b>Window:</b> {_safe_pdf_text(trig['suggested_window'])}")
            if trig.get("recommended_departure_shift"):
                rem_lines.append(f"<b>Shift Start:</b> {_safe_pdf_text(trig['recommended_departure_shift'])}")
            if _safe_int(trig.get("time_buffer_mins"), 0) > 0:
                rem_lines.append(f"<b>Buffer:</b> +{_safe_int(trig['time_buffer_mins'], 0)} min")
            delta_val = _safe_int(trig.get("inr_delta_estimate"), 0)
            trig_rows.append(
                [
                    Paragraph(t_lbl, styles[t_style]),
                    Paragraph(f"<b>{t_title}</b><br/>{t_reason}", styles["body"]),
                    Paragraph("<br/>".join(x for x in rem_lines if x), styles["body"]),
                    Paragraph(_safe_pdf_text(_fmt_inr(delta_val, decimals=0, prefix="INR")), styles["mono_right"]),
                ]
            )
        total_delta = _safe_int(proactive_report.get("total_inr_delta_estimate"), 0)
        trig_rows.append(
            [
                Paragraph("TOTAL", styles["th"]),
                Paragraph("<b>Combined Contingency Estimate (Confirm Manually)</b>", styles["body"]),
                Paragraph("", styles["body"]),
                Paragraph(_safe_pdf_text(_fmt_inr(total_delta, decimals=0, prefix="INR")), styles["mono_right"]),
            ]
        )
        trig_tbl = Table(
            trig_rows,
            colWidths=[usable_w * 0.13, usable_w * 0.37, usable_w * 0.34, usable_w * 0.16],
            repeatRows=1,
        )
        trig_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), PARCHMENT),
                    ("LINEBELOW", (0, 0), (-1, 0), 0.9, PINE_SLATE),
                    ("BACKGROUND", (0, 1), (-1, -2), WHITE),
                    ("BACKGROUND", (0, -1), (-1, -1), PARCHMENT),
                    ("BOX", (0, 0), (-1, -1), 0.65, BORDER_RULE),
                    ("INNERGRID", (0, 1), (-1, -1), 0.4, BORDER_RULE),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(trig_tbl)
    else:
        calm_tbl = Table(
            [[Paragraph("[OK] " + _safe_pdf_text(proactive_report.get("summary") or "No proactive weather or dusk triggers active."), styles["body"])]],
            colWidths=[usable_w],
        )
        calm_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), WHITE),
                    ("BOX", (0, 0), (-1, -1), 0.6, BORDER_RULE),
                    ("LINEBEFORE", (0, 0), (0, -1), 2.5, EMERALD),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(calm_tbl)

    story.append(Spacer(1, 3.5 * mm))

    # ------------------------------------------------------------------
    # Section 4: Day-by-Day Field Schedule & Crew Ledger
    # ------------------------------------------------------------------
    story.append(_section_header("4. Day-by-Day Field Schedule & Crew Ledger", "SCHEDULE & SPLIT", styles, usable_w))
    story.append(Spacer(1, 2 * mm))

    if itinerary_days:
        it_rows = [
            [
                Paragraph("DAY", styles["th"]),
                Paragraph("PLANNED STOPS, TIMINGS &amp; FIELD NOTES", styles["th"]),
            ]
        ]
        for day_item in itinerary_days:
            d_label = _safe_pdf_text(f"Day {day_item['day']}")
            d_title = _safe_pdf_text(day_item["title"])
            body_lines = [f"- {_safe_pdf_text(ln)}" for ln in day_item.get("lines") or [] if _plain_pdf_text(ln)]
            if not body_lines:
                body_lines = ["Flexible local exploration and tea stops."]
            it_rows.append(
                [
                    Paragraph(f"<b>{d_label}</b>", styles["mono_bold"]),
                    Paragraph(f"<b>{d_title}</b><br/>" + "<br/>".join(body_lines), styles["body"]),
                ]
            )
        it_tbl = Table(it_rows, colWidths=[usable_w * 0.13, usable_w * 0.87], repeatRows=1)
        it_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), PARCHMENT),
                    ("LINEBELOW", (0, 0), (-1, 0), 0.9, PINE_SLATE),
                    ("BACKGROUND", (0, 1), (-1, -1), WHITE),
                    ("BOX", (0, 0), (-1, -1), 0.6, BORDER_RULE),
                    ("INNERGRID", (0, 1), (-1, -1), 0.4, BORDER_RULE),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5.5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5.5),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(it_tbl)
    else:
        story.append(
            Paragraph(
                "No day-by-day stops attached. Confirm final local timings with your driver before departure.",
                styles["muted"],
            )
        )

    story.append(Spacer(1, 2.5 * mm))

    # Crew Roster
    if room_data["status"] == "found":
        roster_str = ", ".join(
            f"{m['name']} ({m['origin']})" for m in (room_data.get("members") or [])
        ) or "No members listed"
        crew_rows = [
            [
                Paragraph("ROOM CODE", styles["label"]),
                Paragraph(_safe_pdf_text(room_data["room_code"]), styles["mono_bold"]),
                Paragraph("SEASON / GROUP", styles["label"]),
                Paragraph(_safe_pdf_text(f"{room_data['season'] or 'Standard'} | {room_data['age_group'] or brief['age_group']}"), styles["body"]),
            ],
            [
                Paragraph("CREW ROSTER", styles["label"]),
                Paragraph(_safe_pdf_text(roster_str), styles["body"]),
                Paragraph("", styles["label"]),
                Paragraph("", styles["body"]),
            ],
        ]
        crew_tbl = Table(crew_rows, colWidths=[usable_w * 0.17, usable_w * 0.33, usable_w * 0.17, usable_w * 0.33])
        crew_tbl.setStyle(
            TableStyle(
                [
                    ("SPAN", (1, 1), (3, 1)),
                    ("BACKGROUND", (0, 0), (0, -1), PARCHMENT),
                    ("BACKGROUND", (2, 0), (2, 0), PARCHMENT),
                    ("BACKGROUND", (1, 0), (1, 0), WHITE),
                    ("BACKGROUND", (3, 0), (3, 0), WHITE),
                    ("BACKGROUND", (1, 1), (3, 1), WHITE),
                    ("BOX", (0, 0), (-1, -1), 0.6, BORDER_RULE),
                    ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER_RULE),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5.5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5.5),
                    ("TOPPADDING", (0, 0), (-1, -1), 3.8),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3.8),
                ]
            )
        )
        story.append(crew_tbl)
    elif room_data["status"] == "not_found":
        story.append(
            Paragraph(
                f"<i>Room reference {_safe_pdf_text(room_data['room_code'])} was not found locally; displaying standalone brief without synced crew ledger.</i>",
                styles["muted"],
            )
        )
    else:
        story.append(
            Paragraph(
                "<i>No shared room code linked to this export; showing standard offline packing list below.</i>",
                styles["muted"],
            )
        )

    # Checklist Table (plain ASCII [Done] / [Pending] markers, zero emojis)
    story.append(Spacer(1, 2.2 * mm))
    checklist_items = room_data["checklist"] if (room_data["status"] == "found" and room_data["checklist"]) else list(_DEFAULT_PACKING_ITEMS)
    done_count = sum(1 for item in checklist_items if item["status"] == "Done")
    story.append(
        Paragraph(
            f"<b>Packing &amp; Permit Checklist</b> ({done_count} of {len(checklist_items)} complete)",
            styles["subhead"],
        )
    )
    story.append(Spacer(1, 1.2 * mm))

    chk_rows = [
        [
            Paragraph("STATUS", styles["th"]),
            Paragraph("ITEM", styles["th"]),
            Paragraph("CATEGORY / PRIORITY", styles["th"]),
        ]
    ]
    for item in checklist_items[:18]:
        is_done = item["status"] == "Done"
        marker = "[Done]" if is_done else "[Pending]"
        marker_style = styles["sev_verified"] if is_done else styles["mono"]
        chk_rows.append(
            [
                Paragraph(marker, marker_style),
                Paragraph(_safe_pdf_text(item["label"]), styles["body"]),
                Paragraph(_safe_pdf_text(f"{item['category']} | {item['priority']}"), styles["muted"]),
            ]
        )
    chk_tbl = Table(chk_rows, colWidths=[usable_w * 0.14, usable_w * 0.58, usable_w * 0.28], repeatRows=1)
    chk_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), PARCHMENT),
                ("LINEBELOW", (0, 0), (-1, 0), 0.9, PINE_SLATE),
                ("BACKGROUND", (0, 1), (-1, -1), WHITE),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER_RULE),
                ("INNERGRID", (0, 1), (-1, -1), 0.4, BORDER_RULE),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 3.4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.4),
            ]
        )
    )
    story.append(chk_tbl)

    # Expenses & Greedy INR Settlement Transfers (Zero VPAs)
    if room_data["status"] == "found":
        story.append(Spacer(1, 2.5 * mm))
        story.append(Paragraph("<b>Crew Expense Ledger &amp; Settlement Transfers</b> (Zero-VPA Privacy)", styles["subhead"]))
        story.append(Spacer(1, 1.2 * mm))
        expenses = room_data["expenses"]
        settlement = room_data["settlement"]
        if expenses:
            exp_rows = [
                [
                    Paragraph("PAID BY", styles["th"]),
                    Paragraph("CATEGORY", styles["th"]),
                    Paragraph("NOTE", styles["th"]),
                    Paragraph("AMOUNT", styles["th_right"]),
                ]
            ]
            for exp in expenses[:20]:
                exp_rows.append(
                    [
                        Paragraph(_safe_pdf_text(exp["paid_by"]), styles["body"]),
                        Paragraph(_safe_pdf_text(exp["category"]), styles["muted"]),
                        Paragraph(_safe_pdf_text(exp["note"] or "-"), styles["body"]),
                        Paragraph(_safe_pdf_text(_fmt_inr(exp["amount"], decimals=2, prefix="Rs.")), styles["mono_right"]),
                    ]
                )
            exp_rows.append(
                [
                    Paragraph("<b>TOTAL LOGGED</b>", styles["body"]),
                    Paragraph(_safe_pdf_text(f"Equal share: {_fmt_inr(settlement.get('equal_share_inr', 0), decimals=2, prefix='Rs.')}"), styles["muted"]),
                    Paragraph("", styles["body"]),
                    Paragraph(_safe_pdf_text(_fmt_inr(settlement.get("total_spent_inr", 0), decimals=2, prefix="Rs.")), styles["mono_right"]),
                ]
            )
            exp_tbl = Table(
                exp_rows,
                colWidths=[usable_w * 0.22, usable_w * 0.24, usable_w * 0.34, usable_w * 0.20],
                repeatRows=1,
            )
            exp_tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), PARCHMENT),
                        ("LINEBELOW", (0, 0), (-1, 0), 0.9, PINE_SLATE),
                        ("BACKGROUND", (0, 1), (-1, -2), WHITE),
                        ("BACKGROUND", (0, -1), (-1, -1), PARCHMENT),
                        ("BOX", (0, 0), (-1, -1), 0.6, BORDER_RULE),
                        ("INNERGRID", (0, 1), (-1, -1), 0.4, BORDER_RULE),
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                        ("LEFTPADDING", (0, 0), (-1, -1), 5),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                        ("TOPPADDING", (0, 0), (-1, -1), 3.4),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.4),
                    ]
                )
            )
            story.append(exp_tbl)
            story.append(Spacer(1, 1.8 * mm))

            transfers = settlement.get("settlements") or []
            if transfers:
                tx_lines = [
                    f"- {_safe_pdf_text(tx['from'])} -&gt; {_safe_pdf_text(tx['to'])}: Rs. {float(tx['amount_inr']):.2f}"
                    for tx in transfers
                    if isinstance(tx, dict)
                ]
                tx_html = "<b>SETTLEMENT TRANSFERS (NO UPI VPA STORED OR PRINTED):</b><br/>" + "<br/>".join(tx_lines)
            else:
                tx_html = "<b>SETTLEMENT TRANSFERS:</b> All crew balances are settled."
            tx_tbl = Table([[Paragraph(tx_html, styles["body"])]], colWidths=[usable_w])
            tx_tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, -1), PARCHMENT),
                        ("BOX", (0, 0), (-1, -1), 0.6, BORDER_RULE),
                        ("LEFTPADDING", (0, 0), (-1, -1), 6.5),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 6.5),
                        ("TOPPADDING", (0, 0), (-1, -1), 4),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            story.append(tx_tbl)
        else:
            story.append(Paragraph("No group expenses logged yet for this room.", styles["muted"]))

    story.append(Spacer(1, 3.5 * mm))

    # ------------------------------------------------------------------
    # Section 5: Offline Emergency & Hill Dead-Zone Protocol
    # ------------------------------------------------------------------
    story.append(_section_header("5. Offline Emergency & Hill Dead-Zone Protocol", "STATIC DIRECTORY", styles, usable_w))
    story.append(Spacer(1, 2 * mm))

    em_rows = [
        [
            Paragraph("SERVICE / CONTROL ROOM", styles["th"]),
            Paragraph("NUMBER", styles["th"]),
            Paragraph("COVERAGE &amp; NOTES", styles["th"]),
        ]
    ]
    for entry in emergency_directory:
        em_rows.append(
            [
                Paragraph(f"<b>{_safe_pdf_text(entry['service'])}</b>", styles["body"]),
                Paragraph(_safe_pdf_text(entry["number"]), styles["mono_bold"]),
                Paragraph(_safe_pdf_text(entry["region"]), styles["muted"]),
            ]
        )
    em_tbl = Table(em_rows, colWidths=[usable_w * 0.39, usable_w * 0.19, usable_w * 0.42], repeatRows=1)
    em_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), PARCHMENT),
                ("LINEBELOW", (0, 0), (-1, 0), 0.9, PINE_SLATE),
                ("BACKGROUND", (0, 1), (-1, -1), WHITE),
                ("BOX", (0, 0), (-1, -1), 0.65, BORDER_RULE),
                ("INNERGRID", (0, 1), (-1, -1), 0.4, BORDER_RULE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 3.4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.4),
            ]
        )
    )
    story.append(em_tbl)
    story.append(Spacer(1, 2.2 * mm))

    protocol_html = (
        "<b>HILL DEAD-ZONE &amp; OFFLINE SOS PROTOCOL</b><br/>"
        "- Expect cellular data dropouts along NH10 Teesta gorge, Sevoke-Melli bends, Peshok forest ridge, Lava, and upper Sikkim valleys.<br/>"
        "- Voice/SMS calls to <b>112</b> often route over emergency roaming even when mobile data and UPI fail; carry small-denomination INR cash.<br/>"
        "- Before ascending: share vehicle plate number, departure window, and expected check-in time with a trusted contact outside the valley.<br/>"
        "- During landslide or heavy-rain halts: move away from loose cliff cuttings and riverbanks, wait at police checkpost bays "
        "(Sevoke, Rangpo, Melli, Kurseong), and confirm road openings via SDMA (<b>1070</b>) or local district police.<br/>"
        "- Sikkim permit reminder: keep original Voter ID, Passport, or Driving License with passport photos ready (Aadhaar alone is not accepted for protected zones)."
    )
    protocol_tbl = Table([[Paragraph(protocol_html, styles["body"])]], colWidths=[usable_w])
    protocol_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), VERMILION_BG),
                ("BOX", (0, 0), (-1, -1), 0.7, VERMILION),
                ("LINEBEFORE", (0, 0), (0, -1), 3.0, VERMILION),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
            ]
        )
    )
    story.append(KeepTogether([protocol_tbl]))

    on_first, on_later = _make_page_chrome(
        origin=brief["origin"],
        destination=brief["destination"],
        days=brief["days"],
    )
    doc.build(story, onFirstPage=on_first, onLaterPages=on_later)
    pdf_bytes = buf.getvalue()
    buf.close()
    return pdf_bytes
