"""Spare parts: public search across verified shops, plus each shop's own
inventory with CSV bulk upload (proposal section 10, "Shop adoption")."""

import csv
import io
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import ValidationError
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db, utcnow
from app.models import Device, Part, Shop, User
from app.schemas import PartIn
from app.security import require_roles
from app.serializers import page, part_out
from app.services.taxonomy import FAULT_CATEGORIES, SOURCING_LINKS

router = APIRouter(prefix="/api/parts", tags=["parts"])

CSV_COLUMNS = ["name", "fault_category", "compatible_models", "device_name", "price_inr", "quantity",
               "is_genuine", "source_url"]
MAX_CSV_ROWS = 2000


@router.get("")
def search_parts(
    q: Optional[str] = None,
    fault: Optional[str] = None,
    device_id: Optional[int] = None,
    genuine_only: bool = False,
    in_stock: bool = True,
    page_no: int = Query(1, alias="page", ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    stmt = select(Part).join(Shop, Shop.id == Part.shop_id).where(Shop.verification_status == "approved")
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Part.name.ilike(like), Part.compatible_models.ilike(like)))
    if fault:
        if fault not in FAULT_CATEGORIES:
            raise HTTPException(400, "Unknown fault category")
        stmt = stmt.where(Part.fault_category == fault)
    if device_id is not None:
        stmt = stmt.where(Part.device_id == device_id)
    if genuine_only:
        stmt = stmt.where(Part.is_genuine.is_(True))
    if in_stock:
        stmt = stmt.where(Part.quantity > 0)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(Part.price_inr, Part.name).offset((page_no - 1) * page_size).limit(page_size))
    return page([part_out(p) for p in rows], total, page_no, page_size)


@router.get("/sourcing-links")
def sourcing_links():
    """Official manufacturer parts / self-repair / support pages."""
    return SOURCING_LINKS


# shop inventory


def _my_shop(user: User, db: Session) -> Shop:
    shop = db.scalar(select(Shop).where(Shop.staff_user_id == user.id))
    if shop is None:
        raise HTTPException(404, "You haven't registered a shop yet")
    return shop


def _check_device(db: Session, device_id: Optional[int]) -> None:
    if device_id is not None and db.get(Device, device_id) is None:
        raise HTTPException(404, "Device not found")


def _own_part(db: Session, shop: Shop, part_id: int) -> Part:
    part = db.get(Part, part_id)
    if part is None or part.shop_id != shop.id:
        raise HTTPException(404, "Part not found")
    return part


@router.get("/mine")
def my_parts(user: User = Depends(require_roles("shop_staff")), db: Session = Depends(get_db)):
    shop = _my_shop(user, db)
    rows = db.scalars(select(Part).where(Part.shop_id == shop.id).order_by(Part.name))
    return [part_out(p) for p in rows]


@router.post("/mine", status_code=201)
def add_part(body: PartIn, user: User = Depends(require_roles("shop_staff")), db: Session = Depends(get_db)):
    shop = _my_shop(user, db)
    _check_device(db, body.device_id)
    if db.scalar(select(Part).where(Part.shop_id == shop.id, Part.name == body.name.strip())):
        raise HTTPException(409, "You already list a part with this name")
    part = Part(shop_id=shop.id, **body.model_dump())
    part.name = part.name.strip()
    db.add(part)
    db.commit()
    return part_out(part)


@router.put("/mine/{part_id}")
def edit_part(part_id: int, body: PartIn, user: User = Depends(require_roles("shop_staff")),
              db: Session = Depends(get_db)):
    shop = _my_shop(user, db)
    part = _own_part(db, shop, part_id)
    _check_device(db, body.device_id)
    for key, value in body.model_dump().items():
        setattr(part, key, value)
    part.updated_at = utcnow()
    db.commit()
    return part_out(part)


@router.delete("/mine/{part_id}", status_code=204)
def delete_part(part_id: int, user: User = Depends(require_roles("shop_staff")), db: Session = Depends(get_db)):
    shop = _my_shop(user, db)
    db.delete(_own_part(db, shop, part_id))
    db.commit()


@router.get("/mine/csv-template")
def csv_template():
    """Header row plus one example line for the bulk upload."""
    example = ["Battery 45Wh", "battery", "ThinkPad X1 Carbon Gen 6; Gen 7",
               "Lenovo ThinkPad X1 Carbon (6th Gen)", "4500", "3", "yes", ""]
    return {"columns": CSV_COLUMNS, "example": ",".join(f'"{v}"' if "," in v or ";" in v else v for v in example)}


def _truthy(value: str) -> bool:
    return value.strip().lower() in ("1", "true", "yes", "y", "genuine")


@router.post("/mine/csv")
async def upload_csv(
    file: UploadFile = File(...),
    user: User = Depends(require_roles("shop_staff")),
    db: Session = Depends(get_db),
):
    """Bulk add/update parts. Rows are matched by part name: an existing
    name is updated, a new name is added. Bad rows are skipped and reported."""
    shop = _my_shop(user, db)
    raw = await file.read(2 * 1024 * 1024 + 1)
    if len(raw) > 2 * 1024 * 1024:
        raise HTTPException(413, "CSV is larger than 2 MB")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(400, "Save the CSV as UTF-8")
    reader = csv.DictReader(io.StringIO(text))
    headers = [h.strip().lower() for h in (reader.fieldnames or [])]
    missing = {"name", "price_inr", "quantity"} - set(headers)
    if missing:
        raise HTTPException(400, f"CSV is missing columns: {', '.join(sorted(missing))}")

    devices = {d.name.lower(): d.id for d in db.scalars(select(Device))}
    existing = {p.name.lower(): p for p in db.scalars(select(Part).where(Part.shop_id == shop.id))}
    created = updated = 0
    errors = []
    for line_no, row in enumerate(reader, start=2):
        if line_no - 1 > MAX_CSV_ROWS:
            errors.append({"row": line_no, "error": f"Stopped after {MAX_CSV_ROWS} rows"})
            break
        row = {(k or "").strip().lower(): (v or "").strip() for k, v in row.items()}
        if not any(row.values()):
            continue
        device_name = row.get("device_name", "")
        device_id = devices.get(device_name.lower()) if device_name else None
        if device_name and device_id is None:
            errors.append({"row": line_no, "error": f"Unknown device '{device_name}' (part still saved without it)"})
        try:
            data = PartIn(
                name=row.get("name", ""),
                fault_category=row.get("fault_category") or "general",
                compatible_models=row.get("compatible_models", ""),
                device_id=device_id,
                price_inr=int(float(row.get("price_inr") or "x")),
                quantity=int(float(row.get("quantity") or "x")),
                is_genuine=_truthy(row.get("is_genuine", "")),
                source_url=row.get("source_url", ""),
            )
        except (ValidationError, ValueError) as e:
            msg = e.errors()[0]["msg"] if isinstance(e, ValidationError) else "price_inr and quantity must be numbers"
            errors.append({"row": line_no, "error": msg})
            continue
        part = existing.get(data.name.strip().lower())
        if part is None:
            part = Part(shop_id=shop.id)
            db.add(part)
            existing[data.name.strip().lower()] = part
            created += 1
        else:
            updated += 1
        for key, value in data.model_dump().items():
            setattr(part, key, value)
        part.name = data.name.strip()
        part.updated_at = utcnow()
    db.commit()
    return {"created": created, "updated": updated, "errors": errors}
