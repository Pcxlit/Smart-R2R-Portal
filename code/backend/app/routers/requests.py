"""Repair requests and tracking: owner submits -> tracking ID -> shop moves
it through the states in services/status_flow.py -> completed requests
create a sustainability log and can be reviewed."""

import secrets
from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db, utcnow
from app.models import Device, QueryLog, RepairRequest, Review, Shop, StatusHistory, SustainabilityLog, User
from app.schemas import CancelIn, RequestIn, ReviewIn, StatusUpdateIn
from app.security import get_current_user, require_roles
from app.serializers import page, public_track_out, request_out
from app.services import status_flow
from app.services.notify import notify

router = APIRouter(prefix="/api/requests", tags=["repair requests"])
track_router = APIRouter(prefix="/api/track", tags=["repair requests"])

_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I/L


def _new_tracking_id(db: Session) -> str:
    while True:
        tid = "RF-" + "".join(secrets.choice(_ALPHABET) for _ in range(6))
        if not db.scalar(select(RepairRequest.id).where(RepairRequest.tracking_id == tid)):
            return tid


def _get(db: Session, tracking_id: str) -> RepairRequest:
    req = db.scalar(select(RepairRequest).where(RepairRequest.tracking_id == tracking_id.upper()))
    if req is None:
        raise HTTPException(404, "No repair request with that tracking ID")
    return req


def _can_view(user: User, req: RepairRequest) -> bool:
    return (
        user.role == "admin"
        or user.id == req.owner_id
        or (user.role == "shop_staff" and req.shop.staff_user_id == user.id)
    )


def _filter_status(stmt, state: Optional[str]):
    if state == "open":
        return stmt.where(RepairRequest.status.not_in(status_flow.CLOSED))
    if state == "closed":
        return stmt.where(RepairRequest.status.in_(status_flow.CLOSED))
    if state:
        if state not in status_flow.STATUSES:
            raise HTTPException(400, "Unknown status filter")
        return stmt.where(RepairRequest.status == state)
    return stmt


@router.post("", status_code=201)
def create_request(body: RequestIn, user: User = Depends(require_roles("owner")), db: Session = Depends(get_db)):
    shop = db.get(Shop, body.shop_id)
    if shop is None or shop.verification_status != "approved":
        raise HTTPException(404, "Shop not found or not verified")
    if body.device_id is not None and db.get(Device, body.device_id) is None:
        raise HTTPException(404, "Device not found")
    if body.query_id is not None and db.get(QueryLog, body.query_id) is None:
        raise HTTPException(404, "Assistant query not found")

    now = utcnow()
    req = RepairRequest(
        tracking_id=_new_tracking_id(db),
        owner_id=user.id,
        shop_id=shop.id,
        device_id=body.device_id,
        device_name=body.device_name.strip(),
        fault_category=body.fault_category,
        description=body.description.strip(),
        status="submitted",
        query_log_id=body.query_id,
        created_at=now,
        last_updated=now,
    )
    req.history.append(StatusHistory(status="submitted", note="Request submitted", changed_by_id=user.id,
                                     created_at=now))
    db.add(req)
    db.flush()
    notify(db, shop.staff_user_id, f"New repair request {req.tracking_id}: {req.device_name}",
           f"/shop/jobs/{req.tracking_id}")
    db.commit()
    return request_out(req, user)


@router.get("/mine")
def my_requests(
    state: Optional[str] = Query(None, description="open | closed | a specific status"),
    page_no: int = Query(1, alias="page", ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    stmt = _filter_status(select(RepairRequest).where(RepairRequest.owner_id == user.id), state)
    return _paged(db, stmt, page_no, page_size, user)


@router.get("/shop")
def shop_jobs(
    state: Optional[str] = Query(None, description="open | closed | a specific status"),
    stale_only: bool = False,
    page_no: int = Query(1, alias="page", ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: User = Depends(require_roles("shop_staff")),
    db: Session = Depends(get_db),
):
    """The shop's job queue. `stale_only` lists open jobs not updated within STALE_HOURS."""
    shop = db.scalar(select(Shop).where(Shop.staff_user_id == user.id))
    if shop is None:
        raise HTTPException(404, "You haven't registered a shop yet")
    stmt = _filter_status(select(RepairRequest).where(RepairRequest.shop_id == shop.id), state)
    if stale_only:
        cutoff = utcnow() - timedelta(hours=settings.stale_hours)
        stmt = stmt.where(RepairRequest.status.not_in(status_flow.CLOSED), RepairRequest.last_updated < cutoff)
    return _paged(db, stmt, page_no, page_size, user)


def _paged(db: Session, stmt, page_no: int, page_size: int, user: User) -> dict:
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(
        stmt.order_by(RepairRequest.last_updated.desc()).offset((page_no - 1) * page_size).limit(page_size)
    )
    return page([request_out(r, user) for r in rows], total, page_no, page_size)


@router.get("/{tracking_id}")
def get_request(tracking_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    req = _get(db, tracking_id)
    if not _can_view(user, req):
        raise HTTPException(404, "No repair request with that tracking ID")
    return request_out(req, user)


@router.patch("/{tracking_id}/status")
def update_status(
    tracking_id: str,
    body: StatusUpdateIn,
    user: User = Depends(require_roles("shop_staff")),
    db: Session = Depends(get_db),
):
    """Shop moves the job forward and/or updates the cost. Send only costs
    (no status) to update the quote without changing the state."""
    req = _get(db, tracking_id)
    if req.shop.staff_user_id != user.id:
        raise HTTPException(404, "No repair request with that tracking ID")
    if req.status in status_flow.CLOSED:
        raise HTTPException(409, f"This request is already {status_flow.label(req.status).lower()}")

    new_status = body.status if body.status and body.status != req.status else None
    if new_status and not status_flow.shop_can_move(req.status, new_status):
        allowed = ", ".join(sorted(status_flow.SHOP_TRANSITIONS.get(req.status, set())))
        raise HTTPException(409, f"Can't move from {req.status} to {new_status}. Allowed: {allowed}")
    if not new_status and body.estimated_cost is None and body.final_cost is None and not body.note:
        raise HTTPException(400, "Nothing to update")

    if body.estimated_cost is not None:
        req.estimated_cost = body.estimated_cost
    if body.final_cost is not None:
        req.final_cost = body.final_cost
    if new_status == "completed":
        if req.final_cost is None:
            req.final_cost = req.estimated_cost
        if req.final_cost is None:
            raise HTTPException(400, "Set the final cost before completing the repair")

    now = utcnow()
    if new_status:
        req.status = new_status
    req.last_updated = now
    req.history.append(StatusHistory(
        status=req.status,
        note=body.note.strip() or ("Status updated" if new_status else "Cost updated"),
        estimated_cost=req.estimated_cost,
        final_cost=req.final_cost,
        changed_by_id=user.id,
        created_at=now,
    ))

    if req.status in status_flow.CLOSED:
        req.closed_at = now
    if new_status == "completed":
        db.add(SustainabilityLog(
            request_id=req.id,
            ewaste_diverted_kg=settings.ewaste_kg_per_laptop,
            fault_category=req.fault_category,
            created_at=now,
        ))

    if new_status:
        message = f"{req.tracking_id} ({req.device_name}) is now: {status_flow.label(req.status)}"
    else:
        cost = req.final_cost if req.final_cost is not None else req.estimated_cost
        message = f"{req.tracking_id}: cost updated to ₹{cost}" if cost is not None \
            else f"{req.tracking_id}: new note from the shop"
    notify(db, req.owner_id, message, f"/repairs/{req.tracking_id}")
    db.commit()
    return request_out(req, user)


@router.post("/{tracking_id}/cancel")
def cancel(tracking_id: str, body: CancelIn, user: User = Depends(require_roles("owner")),
           db: Session = Depends(get_db)):
    req = _get(db, tracking_id)
    if req.owner_id != user.id:
        raise HTTPException(404, "No repair request with that tracking ID")
    if req.status not in status_flow.OWNER_CANCELLABLE:
        raise HTTPException(409, "This request can no longer be cancelled; contact the shop")
    now = utcnow()
    req.status = "cancelled"
    req.last_updated = req.closed_at = now
    req.history.append(StatusHistory(status="cancelled", note=body.note.strip() or "Cancelled by owner",
                                     changed_by_id=user.id, created_at=now))
    notify(db, req.shop.staff_user_id, f"{req.tracking_id} was cancelled by the owner",
           f"/shop/jobs/{req.tracking_id}")
    db.commit()
    return request_out(req, user)


@router.post("/{tracking_id}/review", status_code=201)
def review(tracking_id: str, body: ReviewIn, user: User = Depends(require_roles("owner")),
           db: Session = Depends(get_db)):
    req = _get(db, tracking_id)
    if req.owner_id != user.id:
        raise HTTPException(404, "No repair request with that tracking ID")
    if req.status != "completed":
        raise HTTPException(409, "You can review a shop once the repair is completed")
    if req.review is not None:
        raise HTTPException(409, "You've already reviewed this repair")
    db.add(Review(request_id=req.id, shop_id=req.shop_id, owner_id=user.id,
                  rating=body.rating, comment=body.comment.strip()))
    db.flush()
    avg, count = db.execute(
        select(func.avg(Review.rating), func.count(Review.id)).where(Review.shop_id == req.shop_id)
    ).one()
    req.shop.rating = float(avg or 0)
    req.shop.review_count = count
    notify(db, req.shop.staff_user_id, f"New {body.rating}★ review for {req.tracking_id}",
           f"/shop/jobs/{req.tracking_id}")
    db.commit()
    db.refresh(req)
    return request_out(req, user)


@track_router.get("/{tracking_id}")
def public_track(tracking_id: str, db: Session = Depends(get_db)):
    """Status page anyone with the tracking ID can open (no login, no personal details)."""
    return public_track_out(_get(db, tracking_id))
