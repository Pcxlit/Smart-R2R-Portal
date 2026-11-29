"""Turn database rows into JSON-ready dicts. Kept in one place so every
endpoint returns the same shape for the same object (and nothing private,
like password hashes or other users' details, leaks out)."""

from datetime import datetime, timezone
from typing import Optional

from app.config import settings
from app.database import utcnow
from app.models import DocumentationGuide, Part, RepairRequest, Shop, User
from app.services import status_flow
from app.services.taxonomy import fault_label


def iso(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")


def page(items: list, total: int, page_no: int, page_size: int) -> dict:
    return {"items": items, "total": total, "page": page_no, "page_size": page_size}


def user_out(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "phone": user.phone,
        "shop_id": user.shop.id if user.role == "shop_staff" and user.shop else None,
        "created_at": iso(user.created_at),
    }


def shop_out(shop: Shop, price: Optional[int] = None, distance_km: Optional[float] = None) -> dict:
    return {
        "id": shop.id,
        "name": shop.name,
        "description": shop.description,
        "address": shop.address,
        "city": shop.city,
        "latitude": shop.latitude,
        "longitude": shop.longitude,
        "phone": shop.phone,
        "email": shop.email,
        "opening_hours": shop.opening_hours,
        "base_price": shop.base_price,
        "rating": round(shop.rating, 2),
        "review_count": shop.review_count,
        "verified": shop.verification_status == "approved",
        "verification_status": shop.verification_status,
        "services": [
            {
                "fault_category": s.fault_category,
                "label": fault_label(s.fault_category),
                "price_inr": s.price_inr,
                "turnaround_days": s.turnaround_days,
            }
            for s in shop.services
        ],
        "price": price,
        "distance_km": round(distance_km, 2) if distance_km is not None else None,
        "updated_at": iso(shop.updated_at),
    }


def shop_private_out(shop: Shop) -> dict:
    """Shop as seen by its own staff and by admins."""
    data = shop_out(shop)
    data.update(
        verification_note=shop.verification_note,
        verified_at=iso(shop.verified_at),
        created_at=iso(shop.created_at),
        documents=[
            {
                "id": d.id,
                "original_name": d.original_name,
                "content_type": d.content_type,
                "size_bytes": d.size_bytes,
                "uploaded_at": iso(d.uploaded_at),
            }
            for d in shop.documents
        ],
        staff={"id": shop.staff.id, "name": shop.staff.name, "email": shop.staff.email},
    )
    return data


def freshness(last_updated: datetime, status: str) -> dict:
    hours = (utcnow() - last_updated).total_seconds() / 3600
    return {
        "hours_since_update": round(hours, 1),
        "is_stale": status not in status_flow.CLOSED and hours > settings.stale_hours,
    }


def request_out(req: RepairRequest, viewer: Optional[User] = None) -> dict:
    data = {
        "tracking_id": req.tracking_id,
        "status": req.status,
        "status_label": status_flow.label(req.status),
        "device_name": req.device_name,
        "device_id": req.device_id,
        "fault_category": req.fault_category,
        "fault_label": fault_label(req.fault_category),
        "description": req.description,
        "estimated_cost": req.estimated_cost,
        "final_cost": req.final_cost,
        "created_at": iso(req.created_at),
        "last_updated": iso(req.last_updated),
        "closed_at": iso(req.closed_at),
        **freshness(req.last_updated, req.status),
        "shop": {
            "id": req.shop.id,
            "name": req.shop.name,
            "phone": req.shop.phone,
            "address": req.shop.address,
            "city": req.shop.city,
        },
        "history": [
            {
                "status": h.status,
                "status_label": status_flow.label(h.status),
                "note": h.note,
                "estimated_cost": h.estimated_cost,
                "final_cost": h.final_cost,
                "changed_by": h.changed_by.name if h.changed_by else None,
                "created_at": iso(h.created_at),
            }
            for h in req.history
        ],
        "review": (
            {"rating": req.review.rating, "comment": req.review.comment, "created_at": iso(req.review.created_at)}
            if req.review
            else None
        ),
    }
    if viewer is not None:
        is_owner = viewer.id == req.owner_id
        is_shop = viewer.role == "shop_staff" and req.shop.staff_user_id == viewer.id
        data["can_cancel"] = is_owner and req.status in status_flow.OWNER_CANCELLABLE
        data["can_review"] = is_owner and req.status == "completed" and req.review is None
        data["allowed_next"] = sorted(status_flow.SHOP_TRANSITIONS.get(req.status, set()),
                                      key=status_flow.ORDER.index) if is_shop else []
        if is_shop or viewer.role == "admin":
            data["owner"] = {"name": req.owner.name, "email": req.owner.email, "phone": req.owner.phone}
    return data


def public_track_out(req: RepairRequest) -> dict:
    """What anyone with the tracking ID can see: no personal details."""
    return {
        "tracking_id": req.tracking_id,
        "status": req.status,
        "status_label": status_flow.label(req.status),
        "device_name": req.device_name,
        "fault_label": fault_label(req.fault_category),
        "estimated_cost": req.estimated_cost,
        "final_cost": req.final_cost,
        "created_at": iso(req.created_at),
        "last_updated": iso(req.last_updated),
        **freshness(req.last_updated, req.status),
        "shop": {"name": req.shop.name, "phone": req.shop.phone, "city": req.shop.city},
        "history": [
            {"status": h.status, "status_label": status_flow.label(h.status), "created_at": iso(h.created_at)}
            for h in req.history
        ],
    }


def guide_out(g: DocumentationGuide, with_body: bool = False) -> dict:
    data = {
        "id": g.id,
        "source_file": g.source_file,
        "title": g.title,
        "url": g.url,
        "device_id": g.device_id,
        "device_name": g.device.name if g.device else None,
        "difficulty": g.difficulty,
        "fault_category": g.fault_category,
        "fault_label": fault_label(g.fault_category),
        "tools": [t.strip() for t in g.tools.split(",") if t.strip()],
        "step_count": g.step_count,
    }
    if with_body:
        data["steps"] = [
            ln.strip() for ln in g.body.splitlines() if ln.strip().lower().startswith("step ")
        ]
        data["body"] = g.body
        data["attribution"] = (
            "Guide content from iFixit (CC BY-NC-SA). See the source URL for the original with photos."
        )
    return data


def part_out(p: Part) -> dict:
    return {
        "id": p.id,
        "name": p.name,
        "device_id": p.device_id,
        "device_name": p.device.name if p.device else None,
        "compatible_models": p.compatible_models,
        "fault_category": p.fault_category,
        "fault_label": fault_label(p.fault_category),
        "price_inr": p.price_inr,
        "quantity": p.quantity,
        "in_stock": p.quantity > 0,
        "is_genuine": p.is_genuine,
        "source_url": p.source_url,
        "updated_at": iso(p.updated_at),
        "shop": {"id": p.shop.id, "name": p.shop.name, "city": p.shop.city, "phone": p.shop.phone},
    }
