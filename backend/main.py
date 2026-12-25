"""Slim FastAPI application assembler for the Pothik Travel OS backend."""

from __future__ import annotations

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI

from auth_engine import ensure_auth_tables
from collab_safety_engine import ensure_sos_table, ws_manager
from crew_engine import ensure_crew_tables
from db import init_db
from middleware.cors import DEFAULT_CORS_ORIGINS, _resolve_cors_origins, configure_cors
from middleware.rate_limit import (
    RATE_LIMITS,
    RATE_LIMIT_MAX_BUCKETS,
    RATE_LIMIT_WINDOW_S,
    _enforce_rate_limit,
    reset_rate_limits,
)
from middleware.request_id import RequestIdMiddleware
from middleware.security_headers import SECURITY_HEADERS, SecurityHeadersMiddleware
from routers import (
    dossier_router,
    health_router,
    intelligence_router,
    rooms_router,
    routes_router,
    trips_router,
)
from routers.health import APP_VERSION, V2_FEATURES
from trending_engine import ensure_plan_selections_table

logger = logging.getLogger(__name__)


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


app = FastAPI(title="Pothik API", version=APP_VERSION, lifespan=lifespan)

# Register innermost -> outermost so SecurityHeadersMiddleware and RequestIdMiddleware
# wrap CORSMiddleware and attach headers to preflight OPTIONS, errors, and PDFs.
CORS_ALLOW_ORIGINS = configure_cors(app)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RequestIdMiddleware)

app.include_router(health_router)
app.include_router(trips_router)
app.include_router(routes_router)
app.include_router(rooms_router)
app.include_router(dossier_router)
app.include_router(intelligence_router)

__all__ = [
    "APP_VERSION",
    "CORS_ALLOW_ORIGINS",
    "DEFAULT_CORS_ORIGINS",
    "RATE_LIMITS",
    "RATE_LIMIT_MAX_BUCKETS",
    "RATE_LIMIT_WINDOW_S",
    "SECURITY_HEADERS",
    "RequestIdMiddleware",
    "SecurityHeadersMiddleware",
    "V2_FEATURES",
    "_enforce_rate_limit",
    "_resolve_cors_origins",
    "app",
    "reset_rate_limits",
    "ws_manager",
]

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
