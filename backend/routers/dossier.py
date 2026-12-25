"""Printable Trip Pass PDF and offline Field Dossier PDF export router."""

from __future__ import annotations

import re

from fastapi import APIRouter, Request, Response

from field_dossier_engine import generate_field_dossier_pdf
from middleware.rate_limit import enforce_rate_limit
from pdf_engine import build_trip_pass_pdf
from schemas import FieldDossierRequest, PdfExportRequest

router = APIRouter()


@router.post("/api/export-pdf")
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


@router.post("/api/dossier/export")
def export_field_dossier_endpoint(req: FieldDossierRequest, request: Request):
    enforce_rate_limit(request, "dossier_export")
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
