from __future__ import annotations
import json
import random
import sqlite3
import string
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from db import get_connection
from collab_safety_engine import solve_fair_meetup

SIKKIM_PERMIT_KEYWORDS = (
    "sikkim",
    "gangtok",
    "tsomgo",
    "nathula",
    "lachung",
    "lachen",
    "yumthang",
    "gurudongmar",
    "zuluk",
    "pelling",
)

HIGH_ALTITUDE_KEYWORDS = (
    "darjeeling",
    "sandakphu",
    "gangtok",
    "tsomgo",
    "nathula",
    "lachung",
    "lachen",
    "zuluk",
    "pelling",
    "lava",
    "rishop",
    "kalimpong",
    "kurseong",
)

DOOARS_FOREST_KEYWORDS = (
    "dooars",
    "lataguri",
    "gorumara",
    "jaldapara",
    "buxa",
    "chilapata",
    "murti",
)


def ensure_crew_tables() -> None:
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        existing_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(trip_rooms)").fetchall()
        }
        if existing_cols and "destination" not in existing_cols:
            conn.execute("DROP TABLE trip_rooms")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS trip_rooms (
                room_code TEXT PRIMARY KEY,
                destination TEXT NOT NULL,
                origin TEXT NOT NULL DEFAULT 'Siliguri',
                days INTEGER NOT NULL DEFAULT 3,
                age_group TEXT NOT NULL DEFAULT 'Youth',
                season TEXT NOT NULL DEFAULT 'Winter / Cool',
                members_json TEXT NOT NULL,
                checklist_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def _make_room_code(destination: str) -> str:
    prefix_letters = "".join(ch for ch in (destination or "PTH").upper() if ch.isalpha())[:3]
    if len(prefix_letters) < 3:
        prefix_letters = (prefix_letters + "PTH")[:3]
    digits = "".join(random.choices(string.digits, k=4))
    return f"{prefix_letters}-{digits}"


def generate_smart_checklist(
    destination: str = "Darjeeling",
    days: int = 3,
    age_group: str = "Youth",
    season: str = "Winter / Cool",
) -> Dict[str, Any]:
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    dest_lower = clean_dest.lower()
    safe_days = max(1, int(days))
    age_lower = (age_group or "Youth").strip().lower()
    season_lower = (season or "Winter / Cool").strip().lower()

    needs_sikkim_permit = any(k in dest_lower for k in SIKKIM_PERMIT_KEYWORDS)
    is_high_altitude = any(k in dest_lower for k in HIGH_ALTITUDE_KEYWORDS)
    is_forest = any(k in dest_lower for k in DOOARS_FOREST_KEYWORDS)
    is_monsoon = "monsoon" in season_lower or "rain" in season_lower
    is_winter = "winter" in season_lower or "cold" in season_lower or "cool" in season_lower
    has_seniors = "senior" in age_lower or "family" in age_lower or "mixed" in age_lower

    items: List[Dict[str, Any]] = [
        {
            "id": "doc-govt-id",
            "category": "Permits & IDs",
            "label": "Original Government Photo ID + 2 photocopies per traveler",
            "priority": "Mandatory",
            "checked": False,
        },
        {
            "id": "doc-offline-map",
            "category": "Navigation & Power",
            "label": "Offline map download, Pothik brief, and 10,000mAh power bank",
            "priority": "Mandatory",
            "checked": False,
        },
        {
            "id": "cash-notes",
            "category": "Money & Local Transit",
            "label": "Small-denomination INR cash (ATMs are sparse on upper hill stretches)",
            "priority": "Mandatory",
            "checked": False,
        },
        {
            "id": "med-motion",
            "category": "Health & Safety",
            "label": "Motion sickness tablets, ORS sachets, and basic first-aid pouch",
            "priority": "Recommended",
            "checked": False,
        },
    ]

    permits: List[Dict[str, str]] = []

    if needs_sikkim_permit:
        permits.append({
            "title": "Sikkim Protected / Restricted Area Permit (PAP / RAP)",
            "requirement": "Carry Original Voter ID, Passport, or Driving License + 4 passport-size photos per person (verify latest checkpost rules; Aadhaar is typically not accepted for Nathula or North Sikkim permits).",
            "where": "Processed via registered Gangtok travel agency or tourism checkpost 1 day prior.",
        })
        items.append({
            "id": "doc-sikkim-photos",
            "category": "Permits & IDs",
            "label": "4 passport-size photographs + Voter ID / Passport for Sikkim permits",
            "priority": "Mandatory",
            "checked": False,
        })
    elif is_forest:
        permits.append({
            "title": "Dooars Forest Entry & Safari Slot Permit",
            "requirement": "Carry matching Government Photo ID used during WBFDC / forest counter booking.",
            "where": "Lataguri Nature Interpretation Centre or respective forest range gate before 6:00 AM / 2:30 PM shift.",
        })
        items.append({
            "id": "forest-repellent",
            "category": "Clothing & Gear",
            "label": "Earth-toned full-sleeve clothing, insect repellent, and binoculars",
            "priority": "Recommended",
            "checked": False,
        })
    else:
        permits.append({
            "title": "Standard Hill Checkpost & Hotel Verification",
            "requirement": "Original Photo ID for every adult traveler for homestay/hotel registration and local checkposts.",
            "where": "Presented at check-in and regional forest/viewpoint counters if applicable.",
        })

    if is_high_altitude or is_winter:
        items.extend([
            {
                "id": "gear-layers",
                "category": "Clothing & Gear",
                "label": f"Thermal base layer, fleece, windproof jacket, and woolen cap ({safe_days} days)",
                "priority": "Mandatory",
                "checked": False,
            },
            {
                "id": "gear-grip-shoes",
                "category": "Clothing & Gear",
                "label": "High-grip walking shoes for damp hill slopes and misty stone steps",
                "priority": "Mandatory",
                "checked": False,
            },
        ])

    if is_monsoon:
        items.extend([
            {
                "id": "rain-poncho",
                "category": "Weather Protection",
                "label": "Compact rain poncho, waterproof phone pouch, and dry bag for electronics",
                "priority": "Mandatory",
                "checked": False,
            },
            {
                "id": "rain-leech",
                "category": "Health & Safety",
                "label": "High socks and salt/repellent sachet for damp trail stretches",
                "priority": "Recommended",
                "checked": False,
            },
        ])
    else:
        items.append({
            "id": "weather-uv",
            "category": "Weather Protection",
            "label": "Sunglasses, lip balm, and SPF 30+ sunscreen for high-altitude UV glare",
            "priority": "Recommended",
            "checked": False,
        })

    if has_seniors:
        items.append({
            "id": "senior-kit",
            "category": "Health & Safety",
            "label": "Personal prescription meds (2 extra days buffer), warm flask, and knee support",
            "priority": "Mandatory",
            "checked": False,
        })

    return {
        "destination": clean_dest,
        "days": safe_days,
        "age_group": age_group,
        "season": season,
        "permits": permits,
        "items": items,
    }


def _row_to_room_dict(row: sqlite3.Row) -> Dict[str, Any]:
    members = json.loads(row["members_json"]) if row["members_json"] else []
    checklist = json.loads(row["checklist_json"]) if row["checklist_json"] else []
    generated = generate_smart_checklist(
        destination=row["destination"],
        days=int(row["days"]),
        age_group=row["age_group"],
        season=row["season"],
    )
    return {
        "room_code": row["room_code"],
        "destination": row["destination"],
        "origin": row["origin"],
        "days": int(row["days"]),
        "age_group": row["age_group"],
        "season": row["season"],
        "members": members,
        "checklist": checklist,
        "permits": generated["permits"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def create_trip_room(
    destination: str,
    origin: str = "Siliguri",
    days: int = 3,
    age_group: str = "Youth",
    season: str = "Winter / Cool",
    members: Optional[List[Dict[str, str]]] = None,
    custom_room_code: Optional[str] = None,
) -> Dict[str, Any]:
    ensure_crew_tables()
    clean_dest = (destination or "Darjeeling").strip() or "Darjeeling"
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    safe_days = max(1, int(days))
    safe_members = [
        {
            "name": (m.get("name") or "").strip() or f"Traveler {idx + 1}",
            "origin": (m.get("origin") or clean_origin).strip() or clean_origin,
        }
        for idx, m in enumerate(members or [])
        if (m.get("name") or "").strip()
    ]
    if not safe_members:
        safe_members = [{"name": "You", "origin": clean_origin}]

    generated = generate_smart_checklist(clean_dest, safe_days, age_group, season)
    now = datetime.now(timezone.utc).isoformat()

    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        code = (custom_room_code or "").strip().upper()
        if not code or code == "LOCAL-DRAFT":
            for _ in range(10):
                candidate = _make_room_code(clean_dest)
                exists = conn.execute(
                    "SELECT 1 FROM trip_rooms WHERE room_code = ?",
                    (candidate,),
                ).fetchone()
                if not exists:
                    code = candidate
                    break
            if not code:
                code = _make_room_code(clean_dest)

        conn.execute(
            """
            INSERT INTO trip_rooms (
                room_code, destination, origin, days, age_group, season,
                members_json, checklist_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(room_code) DO UPDATE SET
                destination = excluded.destination,
                origin = excluded.origin,
                days = excluded.days,
                age_group = excluded.age_group,
                season = excluded.season,
                members_json = excluded.members_json,
                checklist_json = excluded.checklist_json,
                updated_at = excluded.updated_at
            """,
            (
                code,
                clean_dest,
                clean_origin,
                safe_days,
                age_group,
                season,
                json.dumps(safe_members),
                json.dumps(generated["items"]),
                now,
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        return _row_to_room_dict(row)
    finally:
        conn.close()


def get_trip_room(room_code: str) -> Optional[Dict[str, Any]]:
    ensure_crew_tables()
    code = (room_code or "").strip().upper()
    if not code:
        return None
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        row = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        return _row_to_room_dict(row) if row else None
    finally:
        conn.close()


def join_trip_room(room_code: str, member_name: str, origin: str = "Siliguri") -> Optional[Dict[str, Any]]:
    ensure_crew_tables()
    code = (room_code or "").strip().upper()
    clean_name = (member_name or "").strip()
    clean_origin = (origin or "Siliguri").strip() or "Siliguri"
    if not code or not clean_name:
        return None

    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        row = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        if not row:
            return None
        members = json.loads(row["members_json"]) if row["members_json"] else []
        if not any(str(m.get("name", "")).strip().lower() == clean_name.lower() for m in members):
            members.append({"name": clean_name, "origin": clean_origin})
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE trip_rooms SET members_json = ?, updated_at = ? WHERE room_code = ?",
            (json.dumps(members), now, code),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        return _row_to_room_dict(updated)
    finally:
        conn.close()


def update_room_checklist(room_code: str, checklist: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    ensure_crew_tables()
    code = (room_code or "").strip().upper()
    if not code:
        return None
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        row = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        if not row:
            return None
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE trip_rooms SET checklist_json = ?, updated_at = ? WHERE room_code = ?",
            (json.dumps(checklist), now, code),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM trip_rooms WHERE room_code = ?", (code,)).fetchone()
        return _row_to_room_dict(updated)
    finally:
        conn.close()
