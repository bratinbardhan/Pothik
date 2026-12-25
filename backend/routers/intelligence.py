"""Deterministic regional intelligence router for F28 Permits, F29 Fares, and F30 AMS."""

from __future__ import annotations

from fastapi import APIRouter

from engines.ams_engine import evaluate_ams_assessment
from engines.fare_benchmark_engine import evaluate_fare_benchmark, list_fare_routes
from engines.intelligence_models import (
    AmsAssessmentRequest,
    AmsAssessmentResponse,
    FareBenchmarkRequest,
    FareBenchmarkResponse,
    FareRouteCatalogResponse,
    PermitEvaluationRequest,
    PermitEvaluationResponse,
    PermitZoneCatalogResponse,
)
from engines.permit_engine import evaluate_permit_requirements, list_permit_zones

router = APIRouter(prefix="/api/intelligence", tags=["intelligence"])


@router.get("/fares/routes", response_model=FareRouteCatalogResponse)
def get_fare_routes() -> FareRouteCatalogResponse:
    """List verified North Bengal, Dooars, and Sikkim syndicate fare corridors."""
    return list_fare_routes()


@router.post("/fares", response_model=FareBenchmarkResponse)
def post_fare_benchmark(req: FareBenchmarkRequest) -> FareBenchmarkResponse:
    """Evaluate deterministic INR syndicate fare bands and WB-SK handoff splits."""
    return evaluate_fare_benchmark(req)


@router.post("/ams", response_model=AmsAssessmentResponse)
def post_ams_assessment(req: AmsAssessmentRequest) -> AmsAssessmentResponse:
    """Evaluate deterministic elevation progression, oxygen drop, and AMS risk flags."""
    return evaluate_ams_assessment(req)


@router.get("/permits/zones", response_model=PermitZoneCatalogResponse)
def get_permit_zones() -> PermitZoneCatalogResponse:
    """List verified North Bengal, Dooars, and Sikkim permit zones."""
    return list_permit_zones()


@router.post("/permits", response_model=PermitEvaluationResponse)
def post_permit_evaluation(req: PermitEvaluationRequest) -> PermitEvaluationResponse:
    """Evaluate deterministic permit rules, ID requirements, closures, and checkpost steps."""
    return evaluate_permit_requirements(req)
