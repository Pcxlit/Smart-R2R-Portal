"""Sustainability dashboard, reference data for the frontend, and health."""

from fastapi import APIRouter, Depends
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import Device, DocumentationGuide, RepairRequest, Shop, SustainabilityLog
from app.services import status_flow
from app.services.rag_client import RagClient, get_rag_client
from app.services.taxonomy import FAULT_CATEGORIES, fault_label

router = APIRouter(tags=["public"])


@router.get("/api/impact")
def impact(db: Session = Depends(get_db)):
    """Repairs completed and e-waste avoided (proposal 4.1, sustainability dashboard)."""
    completed, kg = db.execute(
        select(func.count(SustainabilityLog.id), func.coalesce(func.sum(SustainabilityLog.ewaste_diverted_kg), 0))
    ).one()
    logs = db.execute(select(SustainabilityLog.created_at, SustainabilityLog.fault_category,
                             SustainabilityLog.ewaste_diverted_kg)).all()
    by_month: dict[str, dict] = {}
    by_fault: dict[str, dict] = {}
    for created_at, fault, amount in logs:
        month = created_at.strftime("%Y-%m")
        m = by_month.setdefault(month, {"month": month, "repairs": 0, "ewaste_kg": 0.0})
        m["repairs"] += 1
        m["ewaste_kg"] += amount
        f = by_fault.setdefault(fault, {"fault_category": fault, "label": fault_label(fault), "repairs": 0})
        f["repairs"] += 1
    open_requests = db.scalar(
        select(func.count(RepairRequest.id)).where(RepairRequest.status.not_in(status_flow.CLOSED))
    )
    return {
        "repairs_completed": completed,
        "ewaste_diverted_kg": round(float(kg), 1),
        "kg_per_repair_assumption": settings.ewaste_kg_per_laptop,
        "open_requests": open_requests,
        "verified_shops": db.scalar(select(func.count(Shop.id)).where(Shop.verification_status == "approved")),
        "guides_available": db.scalar(select(func.count(DocumentationGuide.id))),
        "devices_profiled": db.scalar(select(func.count(Device.id))),
        "by_month": [
            {**m, "ewaste_kg": round(m["ewaste_kg"], 1)} for m in sorted(by_month.values(), key=lambda x: x["month"])
        ],
        "by_fault": sorted(by_fault.values(), key=lambda x: -x["repairs"]),
    }


@router.get("/api/meta")
def meta():
    """Fault categories, request states (with definitions) and settings the UI needs."""
    return {
        "fault_categories": [{"id": k, "label": v[0]} for k, v in FAULT_CATEGORIES.items()],
        "statuses": [{"id": k, "label": v[0], "definition": v[1]} for k, v in status_flow.STATUSES.items()],
        "shop_transitions": {k: sorted(v) for k, v in status_flow.SHOP_TRANSITIONS.items()},
        "owner_cancellable": sorted(status_flow.OWNER_CANCELLABLE),
        "stale_hours": settings.stale_hours,
        "currency": "INR",
    }


@router.get("/health")
@router.get("/api/health")
def health(check_rag: bool = False, db: Session = Depends(get_db), rag: RagClient = Depends(get_rag_client)):
    db.execute(text("SELECT 1"))
    result = {"status": "ok", "database": "ok"}
    if check_rag:
        result["rag"] = "reachable" if rag.is_reachable() else "unreachable"
    return result
