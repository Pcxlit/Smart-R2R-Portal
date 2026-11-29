"""Shop directory (public) and shop self-management (shop staff)."""

import secrets
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db, utcnow
from app.models import RepairRequest, Review, Shop, ShopDocument, ShopService, User
from app.schemas import ShopIn
from app.security import get_optional_user, require_roles
from app.serializers import iso, page, shop_out, shop_private_out
from app.services.notify import notify
from app.services.shop_search import SORTS, search_shops
from app.services.taxonomy import FAULT_CATEGORIES

router = APIRouter(prefix="/api/shops", tags=["shops"])

ALLOWED_DOC_TYPES = {
    "application/pdf": ".pdf",
    "image/jpeg": ".jpg",
    "image/png": ".png",
}


@router.get("")
def directory(
    q: Optional[str] = None,
    city: Optional[str] = None,
    fault: Optional[str] = None,
    max_price: Optional[int] = Query(None, ge=0),
    min_rating: Optional[float] = Query(None, ge=0, le=5),
    lat: Optional[float] = Query(None, ge=-90, le=90),
    lng: Optional[float] = Query(None, ge=-180, le=180),
    max_distance_km: Optional[float] = Query(None, gt=0, le=500),
    sort: str = "rating",
    page_no: int = Query(1, alias="page", ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Verified shops, filterable by fault (service offered), price, rating
    and distance. `price` in each result is the shop's price for the chosen
    fault, or its lowest listed price when no fault is chosen."""
    if fault and fault not in FAULT_CATEGORIES:
        raise HTTPException(400, "Unknown fault category")
    if sort not in SORTS:
        raise HTTPException(400, f"sort must be one of {SORTS}")
    matches = search_shops(
        db, q=q, city=city, fault=fault, max_price=max_price, min_rating=min_rating,
        lat=lat, lng=lng, max_distance_km=max_distance_km, sort=sort,
    )
    start = (page_no - 1) * page_size
    items = [shop_out(m.shop, m.price, m.distance_km) for m in matches[start:start + page_size]]
    return page(items, len(matches), page_no, page_size)


# shop staff: own shop
# (declared before /{shop_id} so "mine" isn't read as an id)


def _my_shop(user: User, db: Session) -> Shop:
    shop = db.scalar(select(Shop).where(Shop.staff_user_id == user.id))
    if shop is None:
        raise HTTPException(404, "You haven't registered a shop yet")
    return shop


def _apply(shop: Shop, body: ShopIn) -> None:
    for field in ("name", "description", "address", "city", "latitude", "longitude",
                  "phone", "email", "opening_hours", "base_price"):
        setattr(shop, field, getattr(body, field))
    shop.city = body.city.strip().title()
    # Update services in place: replacing the whole list would insert the new
    # rows before deleting the old ones and trip the (shop, fault) unique key.
    wanted = {s.fault_category: s for s in body.services}
    for existing in list(shop.services):
        if existing.fault_category not in wanted:
            shop.services.remove(existing)
    current = {s.fault_category: s for s in shop.services}
    for fault, s in wanted.items():
        row = current.get(fault) or ShopService(fault_category=fault)
        row.price_inr, row.turnaround_days = s.price_inr, s.turnaround_days
        if fault not in current:
            shop.services.append(row)
    shop.updated_at = utcnow()


def _notify_admins(db: Session, message: str) -> None:
    for admin in db.scalars(select(User).where(User.role == "admin")):
        notify(db, admin.id, message, "/admin/shops")


@router.post("", status_code=201)
def register_shop(body: ShopIn, user: User = Depends(require_roles("shop_staff")), db: Session = Depends(get_db)):
    """Register the shop. It stays hidden from the directory until an admin
    approves it; upload verification documents next."""
    if db.scalar(select(Shop).where(Shop.staff_user_id == user.id)):
        raise HTTPException(409, "You already have a shop. Edit it with PUT /api/shops/mine")
    shop = Shop(staff_user_id=user.id, verification_status="pending")
    _apply(shop, body)
    db.add(shop)
    db.flush()
    _notify_admins(db, f"New shop awaiting verification: {shop.name}")
    db.commit()
    return shop_private_out(shop)


@router.get("/mine")
def get_my_shop(user: User = Depends(require_roles("shop_staff")), db: Session = Depends(get_db)):
    return shop_private_out(_my_shop(user, db))


@router.put("/mine")
def update_my_shop(body: ShopIn, user: User = Depends(require_roles("shop_staff")), db: Session = Depends(get_db)):
    """Update the listing. A rejected shop goes back to pending review."""
    shop = _my_shop(user, db)
    _apply(shop, body)
    if shop.verification_status == "rejected":
        shop.verification_status = "pending"
        _notify_admins(db, f"Shop resubmitted for verification: {shop.name}")
    db.commit()
    return shop_private_out(shop)


@router.post("/mine/documents", status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    user: User = Depends(require_roles("shop_staff")),
    db: Session = Depends(get_db),
):
    """Upload a verification document (PDF, JPG or PNG; GST certificate,
    shop licence, ID...). An admin reviews it before approving the shop."""
    shop = _my_shop(user, db)
    ext = ALLOWED_DOC_TYPES.get(file.content_type or "")
    if ext is None:
        raise HTTPException(400, "Upload a PDF, JPG or PNG file")
    limit = settings.max_upload_mb * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"File is larger than {settings.max_upload_mb} MB")
    if not data:
        raise HTTPException(400, "File is empty")

    folder = Path(settings.upload_dir) / "shop_documents"
    folder.mkdir(parents=True, exist_ok=True)
    stored = f"shop{shop.id}_{secrets.token_hex(8)}{ext}"
    (folder / stored).write_bytes(data)

    doc = ShopDocument(
        shop_id=shop.id,
        original_name=Path(file.filename or "document").name[:255],
        stored_name=stored,
        content_type=file.content_type,
        size_bytes=len(data),
    )
    db.add(doc)
    db.commit()
    return {"id": doc.id, "original_name": doc.original_name, "uploaded_at": iso(doc.uploaded_at)}


# public detail


@router.get("/{shop_id}")
def shop_detail(shop_id: int, user: Optional[User] = Depends(get_optional_user), db: Session = Depends(get_db)):
    shop = db.get(Shop, shop_id)
    is_own = user is not None and shop is not None and shop.staff_user_id == user.id
    is_admin = user is not None and user.role == "admin"
    if shop is None or (shop.verification_status != "approved" and not (is_own or is_admin)):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shop not found")
    return shop_private_out(shop) if (is_own or is_admin) else shop_out(shop)


@router.get("/{shop_id}/reviews")
def shop_reviews(
    shop_id: int,
    page_no: int = Query(1, alias="page", ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    shop = db.get(Shop, shop_id)
    if shop is None or shop.verification_status != "approved":
        raise HTTPException(404, "Shop not found")
    rows = db.scalars(
        select(Review).where(Review.shop_id == shop_id).order_by(Review.created_at.desc())
    ).all()
    start = (page_no - 1) * page_size
    items = []
    for r in rows[start:start + page_size]:
        req = db.get(RepairRequest, r.request_id)
        items.append({
            "rating": r.rating,
            "comment": r.comment,
            "owner_name": r.owner.name.split()[0] if r.owner.name else "Customer",
            "device_name": req.device_name if req else None,
            "created_at": iso(r.created_at),
        })
    return page(items, len(rows), page_no, page_size)
