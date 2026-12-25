"""Pothik FastAPI route router exports."""

from __future__ import annotations

from routers.dossier import router as dossier_router
from routers.health import router as health_router
from routers.intelligence import router as intelligence_router
from routers.rooms import router as rooms_router
from routers.routes import router as routes_router
from routers.trips import router as trips_router

__all__ = [
    "dossier_router",
    "health_router",
    "intelligence_router",
    "rooms_router",
    "routes_router",
    "trips_router",
]
