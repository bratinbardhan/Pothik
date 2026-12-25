"""Health and SQLite WAL readiness router."""

from __future__ import annotations

import json
import logging
from pathlib import Path
import sqlite3
from typing import Tuple

from fastapi import APIRouter, HTTPException

from db import get_connection

logger = logging.getLogger(__name__)

APP_VERSION = "3.0.0"
V3_FEATURES: Tuple[str, ...] = (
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
)
# Backward-compatible export kept for main.py __all__.
V2_FEATURES: Tuple[str, ...] = V3_FEATURES[:5]

SEED_PATH = Path(__file__).resolve().parent.parent / "data" / "north_bengal_seed.json"

router = APIRouter()


@router.get("/api/health")
def health_check():
    seed_count = 0
    if SEED_PATH.exists():
        try:
            seed_data = json.loads(SEED_PATH.read_text(encoding="utf-8"))
            seed_count = len(seed_data.get("destinations", []))
        except Exception:
            seed_count = 0

    tables = []
    journal_mode = "unknown"
    conn = None
    try:
        conn = get_connection()
        conn.row_factory = sqlite3.Row
        ping_row = conn.execute("SELECT 1").fetchone()
        if not ping_row or int(ping_row[0]) != 1:
            raise HTTPException(status_code=503, detail="Database readiness check failed.")
        mode_row = conn.execute("PRAGMA journal_mode;").fetchone()
        journal_mode = str(mode_row[0]).lower() if mode_row else "unknown"
        rows = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
        ).fetchall()
        tables = [str(r["name"]) for r in rows]
    except sqlite3.Error:
        logger.exception("SQLite readiness check failed in /api/health.")
        raise HTTPException(status_code=503, detail="Database readiness check failed.")
    finally:
        if conn is not None:
            conn.close()

    return {
        "status": "ok",
        "service": "pothik-api",
        "version": APP_VERSION,
        "journal_mode": journal_mode,
        "seed_destinations": seed_count,
        "tables": tables,
        "features": list(V3_FEATURES),
    }
