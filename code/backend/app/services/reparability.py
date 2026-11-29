"""Reparability score for a device, 0-10, from data the platform has.

    Documentation  0-4  how many different fault types have a guide (5+ = full marks)
    Ease           0-3  average guide difficulty (Very easy = 3 ... Very difficult = 0.3)
    Tools          0-1  fewer specialist tools per guide is better (<=3 = full, 8+ = 0)
    Parts          0-2  distinct parts in stock at verified shops (3+ = full marks)

The breakdown is returned with the score so users can see why a device
scored the way it did.
"""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import utcnow
from app.models import Device, DocumentationGuide, Part, Shop
from app.services.taxonomy import DIFFICULTY_EASE

MAX = {"documentation": 4.0, "ease": 3.0, "tools": 1.0, "parts": 2.0}


def parts_in_stock(db: Session, device_id: int) -> int:
    return db.scalar(
        select(func.count(Part.id))
        .join(Shop, Shop.id == Part.shop_id)
        .where(Part.device_id == device_id, Part.quantity > 0, Shop.verification_status == "approved")
    ) or 0


def compute(db: Session, device: Device, save: bool = True) -> dict:
    guides = list(db.scalars(select(DocumentationGuide).where(DocumentationGuide.device_id == device.id)))
    faults = {g.fault_category for g in guides}
    eases = [DIFFICULTY_EASE[g.difficulty.lower()] for g in guides if g.difficulty.lower() in DIFFICULTY_EASE]
    tool_counts = [len([t for t in g.tools.split(",") if t.strip()]) for g in guides]
    n_parts = parts_in_stock(db, device.id)

    documentation = MAX["documentation"] * min(len(faults) / 5, 1.0)
    ease = MAX["ease"] * (sum(eases) / len(eases)) if eases else 0.0
    if tool_counts:
        avg_tools = sum(tool_counts) / len(tool_counts)
        tools = MAX["tools"] * min(max((8 - avg_tools) / 5, 0.0), 1.0)
    else:
        avg_tools, tools = None, 0.0
    parts = MAX["parts"] * min(n_parts / 3, 1.0)

    breakdown = {
        "documentation": round(documentation, 2),
        "ease": round(ease, 2),
        "tools": round(tools, 2),
        "parts": round(parts, 2),
    }
    score = round(sum(breakdown.values()), 1) if guides else None

    device.reparability_score = score
    device.score_updated_at = utcnow()
    if save:
        db.commit()

    return {
        "score": score,
        "max_score": 10,
        "breakdown": breakdown,
        "breakdown_max": MAX,
        "guide_count": len(guides),
        "fault_types_covered": sorted(faults),
        "average_tools_per_guide": round(avg_tools, 1) if avg_tools is not None else None,
        "parts_in_stock": n_parts,
        "insufficient_data": not guides,
    }


def recompute_all(db: Session) -> None:
    for device in db.scalars(select(Device)).all():
        compute(db, device, save=False)
    db.commit()
