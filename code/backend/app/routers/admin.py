"""Admin: shop verification and the evaluation metrics dashboard."""

from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db, utcnow
from app.models import QueryLog, Shop, ShopDocument, User
from app.schemas import VerifyIn
from app.security import require_roles
from app.serializers import iso, page, shop_private_out
from app.services import metrics
from app.services.notify import notify

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_roles("admin"))])


@router.get("/shops")
def list_shops(
    status: Optional[str] = Query("pending", pattern="^(pending|approved|rejected|all)$"),
    page_no: int = Query(1, alias="page", ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    stmt = select(Shop)
    if status != "all":
        stmt = stmt.where(Shop.verification_status == status)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(Shop.created_at).offset((page_no - 1) * page_size).limit(page_size))
    return page([shop_private_out(s) for s in rows], total, page_no, page_size)


@router.get("/shops/{shop_id}/documents/{doc_id}")
def download_document(shop_id: int, doc_id: int, db: Session = Depends(get_db)):
    doc = db.get(ShopDocument, doc_id)
    if doc is None or doc.shop_id != shop_id:
        raise HTTPException(404, "Document not found")
    path = Path(settings.upload_dir) / "shop_documents" / doc.stored_name
    if not path.is_file():
        raise HTTPException(404, "File is missing on the server")
    return FileResponse(path, media_type=doc.content_type, filename=doc.original_name)


@router.post("/shops/{shop_id}/verify")
def verify_shop(shop_id: int, body: VerifyIn, admin: User = Depends(require_roles("admin")),
                db: Session = Depends(get_db)):
    shop = db.get(Shop, shop_id)
    if shop is None:
        raise HTTPException(404, "Shop not found")
    if body.approve and not shop.documents:
        raise HTTPException(409, "This shop hasn't uploaded any verification documents yet")
    if not body.approve and not body.note.strip():
        raise HTTPException(400, "Give a reason so the shop knows what to fix")
    shop.verification_status = "approved" if body.approve else "rejected"
    shop.verification_note = body.note.strip()
    shop.verified_at = utcnow() if body.approve else None
    notify(
        db,
        shop.staff_user_id,
        f"Your shop {shop.name} was approved and is now listed."
        if body.approve else f"Your shop {shop.name} was not approved: {shop.verification_note}",
        "/shop",
    )
    db.commit()
    return shop_private_out(shop)


@router.get("/metrics")
def get_metrics(days: int = Query(30, ge=1, le=365), db: Session = Depends(get_db)):
    """Proposal section 6 metrics. Definitions: see app/services/metrics.py."""
    return metrics.all_metrics(db, days)


@router.get("/queries")
def recent_queries(limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db)):
    rows = db.scalars(select(QueryLog).order_by(QueryLog.id.desc()).limit(limit))
    return [
        {
            "id": q.id,
            "query": q.query,
            "found": q.found,
            "rag_mode": q.rag_mode,
            "rag_error": q.rag_error,
            "total_ms": q.total_ms,
            "rag_latency_ms": q.rag_latency_ms,
            "detected_fault": q.detected_fault,
            "n_guides": q.n_guides,
            "n_shops": q.n_shops,
            "helpful": q.helpful,
            "clarity": q.clarity,
            "created_at": iso(q.created_at),
        }
        for q in rows
    ]
