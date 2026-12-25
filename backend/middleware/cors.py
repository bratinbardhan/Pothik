"""Hybrid CORS resolver supporting Vercel Web/PWA and Capacitor native origins."""

from __future__ import annotations

import os
from typing import List

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

VERCEL_ORIGIN_REGEX = r"https://.*\.vercel\.app"

DEFAULT_CORS_ORIGINS: List[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://pothik-planner.vercel.app",
    "https://localhost",
    "capacitor://localhost",
]


def _resolve_cors_origins() -> List[str]:
    origins = list(DEFAULT_CORS_ORIGINS)
    seen = set(origins)
    raw_env = os.getenv("ALLOWED_ORIGINS", "")
    for item in raw_env.split(","):
        candidate = item.strip().rstrip("/")
        # Never permit wildcard '*' alongside allow_credentials=True.
        if not candidate or candidate == "*":
            continue
        if candidate not in seen:
            origins.append(candidate)
            seen.add(candidate)
    return origins


def configure_cors(app: FastAPI) -> List[str]:
    """Attach CORSMiddleware with explicit origins and return the resolved allowlist."""
    allow_origins = _resolve_cors_origins()
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allow_origins,
        allow_origin_regex=VERCEL_ORIGIN_REGEX,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "Accept",
            "Origin",
            "X-Requested-With",
            "X-Request-ID",
        ],
    )
    return allow_origins
