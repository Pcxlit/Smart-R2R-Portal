"""Documentation hub (guides) and reparability profiles (devices)."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Device, DocumentationGuide, Part, Shop
from app.serializers import guide_out, page, part_out
from app.services import reparability
from app.services.taxonomy import FAULT_CATEGORIES

guides_router = APIRouter(prefix="/api/guides", tags=["documentation hub"])
devices_router = APIRouter(prefix="/api/devices", tags=["reparability"])


@guides_router.get("")
def list_guides(
    q: Optional[str] = None,
    fault: Optional[str] = None,
    difficulty: Optional[str] = None,
    device_id: Optional[int] = None,
    page_no: int = Query(1, alias="page", ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    stmt = select(DocumentationGuide)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(DocumentationGuide.title.ilike(like), DocumentationGuide.device_category.ilike(like)))
    if fault:
        if fault not in FAULT_CATEGORIES:
            raise HTTPException(400, "Unknown fault category")
        stmt = stmt.where(DocumentationGuide.fault_category == fault)
    if difficulty:
        stmt = stmt.where(func.lower(DocumentationGuide.difficulty) == difficulty.lower())
    if device_id is not None:
        stmt = stmt.where(DocumentationGuide.device_id == device_id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(DocumentationGuide.title).offset((page_no - 1) * page_size).limit(page_size))
    return page([guide_out(g) for g in rows], total, page_no, page_size)


@guides_router.get("/difficulties")
def difficulties(db: Session = Depends(get_db)):
    return sorted(set(db.scalars(select(DocumentationGuide.difficulty).distinct())))


@guides_router.get("/{guide_id}")
def get_guide(guide_id: int, db: Session = Depends(get_db)):
    g = db.get(DocumentationGuide, guide_id)
    if g is None:
        raise HTTPException(404, "Guide not found")
    return guide_out(g, with_body=True)


@devices_router.get("")
def list_devices(
    q: Optional[str] = None,
    brand: Optional[str] = None,
    sort: str = Query("name", pattern="^(name|score)$"),
    page_no: int = Query(1, alias="page", ge=1),
    page_size: int = Query(30, ge=1, le=100),
    db: Session = Depends(get_db),
):
    guide_count = (
        select(DocumentationGuide.device_id, func.count(DocumentationGuide.id).label("n"))
        .group_by(DocumentationGuide.device_id)
        .subquery()
    )
    stmt = select(Device, func.coalesce(guide_count.c.n, 0)).outerjoin(
        guide_count, guide_count.c.device_id == Device.id
    )
    if q:
        stmt = stmt.where(Device.name.ilike(f"%{q.strip()}%"))
    if brand:
        stmt = stmt.where(Device.brand.ilike(brand))
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    order = (Device.reparability_score.desc().nulls_last(), Device.name) if sort == "score" else (Device.name,)
    rows = db.execute(stmt.order_by(*order).offset((page_no - 1) * page_size).limit(page_size)).all()
    items = [
        {"id": d.id, "name": d.name, "brand": d.brand, "reparability_score": d.reparability_score, "guide_count": n}
        for d, n in rows
    ]
    return page(items, total, page_no, page_size)


@devices_router.get("/brands")
def brands(db: Session = Depends(get_db)):
    return sorted(set(db.scalars(select(Device.brand).distinct())))


@devices_router.get("/{device_id}")
def device_profile(device_id: int, db: Session = Depends(get_db)):
    """Reparability profile: score with breakdown, available guides and
    parts in stock at verified shops."""
    device = db.get(Device, device_id)
    if device is None:
        raise HTTPException(404, "Device not found")
    score = reparability.compute(db, device)
    guides = db.scalars(
        select(DocumentationGuide).where(DocumentationGuide.device_id == device.id).order_by(DocumentationGuide.title)
    )
    parts = db.scalars(
        select(Part).join(Shop, Shop.id == Part.shop_id)
        .where(Part.device_id == device.id, Part.quantity > 0, Shop.verification_status == "approved")
        .order_by(Part.price_inr)
    )
    return {
        "id": device.id,
        "name": device.name,
        "brand": device.brand,
        "reparability": score,
        "guides": [guide_out(g) for g in guides],
        "parts": [part_out(p) for p in parts],
    }
