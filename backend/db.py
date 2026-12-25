from pathlib import Path
import sqlite3

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "pothik.db"

def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=5.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=5000;")
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn

def init_db() -> None:
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA busy_timeout=5000;")
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        existing_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(trip_rooms)").fetchall()
        }
        if existing_cols and "destination" not in existing_cols:
            conn.execute("DROP TABLE trip_rooms")
        existing_sos_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(sos_events)").fetchall()
        }
        if existing_sos_cols and "status" not in existing_sos_cols:
            conn.execute("DROP TABLE sos_events")
        conn.executescript("""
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
        );
        CREATE TABLE IF NOT EXISTS room_members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_code TEXT NOT NULL,
            name TEXT NOT NULL,
            origin_label TEXT NOT NULL,
            lat REAL,
            lng REAL,
            joined_at TEXT NOT NULL,
            FOREIGN KEY (room_code) REFERENCES trip_rooms(room_code)
        );
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_code TEXT NOT NULL,
            paid_by TEXT NOT NULL,
            category TEXT NOT NULL,
            amount REAL NOT NULL,
            note TEXT DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sos_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_code TEXT NOT NULL,
            member_name TEXT NOT NULL,
            lat REAL NOT NULL,
            lng REAL NOT NULL,
            accuracy_m REAL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'ACTIVE',
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS plan_selections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            destination_id TEXT NOT NULL,
            destination_name TEXT NOT NULL,
            origin TEXT DEFAULT 'Siliguri',
            room_code TEXT DEFAULT 'LOCAL-DRAFT',
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            home_city TEXT NOT NULL DEFAULT 'Siliguri',
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS user_sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS room_ops (
            op_id TEXT PRIMARY KEY,
            room_code TEXT NOT NULL,
            op_type TEXT NOT NULL,
            client_id TEXT NOT NULL,
            client_ts INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'applied',
            result_json TEXT,
            applied_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_room_ops_room_applied ON room_ops(room_code, applied_at);
        """)
        expense_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(expenses)").fetchall()
        }
        if "client_uuid" not in expense_cols:
            conn.execute("ALTER TABLE expenses ADD COLUMN client_uuid TEXT;")
        conn.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_expenses_client_uuid "
            "ON expenses(client_uuid) WHERE client_uuid IS NOT NULL;"
        )
        trip_room_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(trip_rooms)").fetchall()
        }
        if trip_room_cols and "stop_votes_json" not in trip_room_cols:
            conn.execute(
                "ALTER TABLE trip_rooms ADD COLUMN stop_votes_json TEXT NOT NULL DEFAULT '{}';"
            )
        conn.commit()
    finally:
        conn.close()
