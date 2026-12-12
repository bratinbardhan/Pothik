from __future__ import annotations

import hashlib
import hmac
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from db import get_connection

SESSION_TTL_DAYS = 30


def ensure_auth_tables() -> None:
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                home_city TEXT NOT NULL DEFAULT 'Siliguri',
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS user_sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def _hash_password(password: str, salt: Optional[str] = None) -> str:
    use_salt = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), use_salt.encode("utf-8"), 120_000)
    return f"{use_salt}${dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    if "$" not in stored_hash:
        return False
    salt, _ = stored_hash.split("$", 1)
    candidate = _hash_password(password, salt=salt)
    return hmac.compare_digest(candidate, stored_hash)


def _public_user(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": int(row["id"]),
        "name": row["name"],
        "email": row["email"],
        "home_city": row["home_city"],
        "created_at": row["created_at"],
    }


def _issue_session(conn: sqlite3.Connection, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc).isoformat()
    conn.execute(
        "INSERT INTO user_sessions (token, user_id, created_at) VALUES (?, ?, ?)",
        (token, user_id, now),
    )
    return token


def _is_valid_email(clean_email: str) -> bool:
    local_part, sep, domain_part = clean_email.partition("@")
    if not sep or not local_part or " " in clean_email:
        return False
    if "." not in domain_part or domain_part.startswith(".") or domain_part.endswith("."):
        return False
    return len(domain_part.split(".")[-1]) >= 2


def signup_user(name: str, email: str, password: str, home_city: str = "Siliguri") -> Dict[str, Any]:
    ensure_auth_tables()
    clean_name = (name or "").strip()
    clean_email = (email or "").strip().lower()
    clean_city = (home_city or "Siliguri").strip() or "Siliguri"
    raw_password = password or ""

    if len(clean_name) < 2:
        raise ValueError("Please enter your full name (at least 2 characters).")
    if not _is_valid_email(clean_email):
        raise ValueError("Please enter a valid email address.")
    if not raw_password.strip() or len(raw_password) < 6:
        raise ValueError("Password must be at least 6 characters long.")

    pw_hash = _hash_password(raw_password)
    now = datetime.now(timezone.utc).isoformat()

    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        existing = conn.execute("SELECT id FROM users WHERE LOWER(email) = ?", (clean_email,)).fetchone()
        if existing:
            raise ValueError("An account with this email already exists. Please log in.")
        try:
            cur = conn.execute(
                "INSERT INTO users (name, email, home_city, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
                (clean_name, clean_email, clean_city, pw_hash, now),
            )
        except sqlite3.IntegrityError:
            raise ValueError("An account with this email already exists. Please log in.")
        user_id = int(cur.lastrowid)
        token = _issue_session(conn, user_id)
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return {"token": token, "user": _public_user(row)}
    finally:
        conn.close()


def login_user(email: str, password: str) -> Dict[str, Any]:
    ensure_auth_tables()
    clean_email = (email or "").strip().lower()
    raw_password = password or ""
    if not clean_email or not raw_password:
        raise ValueError("Invalid email or password.")
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        row = conn.execute("SELECT * FROM users WHERE LOWER(email) = ?", (clean_email,)).fetchone()
        if not row or not _verify_password(raw_password, row["password_hash"]):
            raise ValueError("Invalid email or password.")
        token = _issue_session(conn, int(row["id"]))
        conn.commit()
        return {"token": token, "user": _public_user(row)}
    finally:
        conn.close()


def get_user_by_token(token: str) -> Optional[Dict[str, Any]]:
    ensure_auth_tables()
    clean_token = (token or "").strip()
    if not clean_token:
        return None
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        row = conn.execute(
            """
            SELECT u.*, s.created_at AS session_created_at
            FROM users u
            INNER JOIN user_sessions s ON s.user_id = u.id
            WHERE s.token = ?
            """,
            (clean_token,),
        ).fetchone()
        if not row:
            return None

        session_ts = str(row["session_created_at"] or "").strip()
        if session_ts:
            try:
                created_dt = datetime.fromisoformat(session_ts)
                if created_dt.tzinfo is None:
                    created_dt = created_dt.replace(tzinfo=timezone.utc)
                if datetime.now(timezone.utc) - created_dt > timedelta(days=SESSION_TTL_DAYS):
                    conn.execute("DELETE FROM user_sessions WHERE token = ?", (clean_token,))
                    conn.commit()
                    return None
            except ValueError:
                pass

        return _public_user(row)
    finally:
        conn.close()


def logout_token(token: str) -> None:
    ensure_auth_tables()
    clean_token = (token or "").strip()
    if not clean_token:
        return
    conn = get_connection()
    try:
        conn.row_factory = sqlite3.Row
        conn.execute("DELETE FROM user_sessions WHERE token = ?", (clean_token,))
        conn.commit()
    finally:
        conn.close()
