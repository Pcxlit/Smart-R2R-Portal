"""Fill the database with demo data for development and the pilot
(proposal 6.3 allows simulated shop accounts).

    python -m app.seed           # adds demo data if the database is empty
    python -m app.seed --reset   # wipes everything and re-seeds

Demo logins (all shops use the password shop12345):
    admin  ADMIN_EMAIL / ADMIN_PASSWORD   (default admin@repairflow.local / admin12345)
    owner  owner@repairflow.local / owner12345
    shop   shop1@repairflow.local ... shop5@repairflow.local  (verified)
           shop6@repairflow.local  (pending verification)

All shops, people and repairs here are made up.
"""

import argparse
from datetime import timedelta

from sqlalchemy import func, select

from app.config import settings
from app.database import Base, SessionLocal, engine, init_db, utcnow
from app.models import (
    Device,
    Part,
    RepairRequest,
    Review,
    Shop,
    ShopDocument,
    ShopService,
    StatusHistory,
    SustainabilityLog,
    User,
)
from app.security import hash_password
from app.services import reparability
from app.services.guides import sync_guides

# Around Thapar Institute, Patiala.
SHOPS = [
    ("Laptop Care Centre", "Leela Bhawan Market", 30.3365, 76.3905, 300,
     {"battery": 2500, "screen": 5500, "keyboard": 1800, "charging_port": 900, "cooling": 700, "general": 300}),
    ("Quick Fix Computers", "Adalat Bazaar", 30.3290, 76.4010, 250,
     {"motherboard": 3500, "liquid_damage": 2200, "charging_port": 800, "storage": 600, "memory": 400}),
    ("City Laptop Service", "Tripuri Town", 30.3460, 76.3780, 200,
     {"hinge": 1200, "screen": 4900, "trackpad": 1500, "speaker": 900, "keyboard": 1600}),
    ("Tech Point Repairs", "Urban Estate Phase 2", 30.3560, 76.4290, 350,
     {"battery": 2300, "cooling": 650, "wifi": 800, "storage": 500, "memory": 350, "general": 350}),
    ("Campus Laptop Clinic", "Bhupindra Road", 30.3330, 76.3960, 150,
     {"keyboard": 1500, "hinge": 1100, "charging_port": 750, "battery": 2600, "screen": 5200}),
]

PENDING_SHOP = ("New Era Computers", "Sirhind Road", 30.3700, 76.3700, 200, {"battery": 2400, "screen": 5000})

# Smallest valid PDF, used as the pending shop's "uploaded" document.
_DEMO_PDF = (
    b"%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n"
    b"2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n"
    b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n"
    b"trailer<</Root 1 0 R>>\n%%EOF\n"
)


def _user(db, name, email, password, role, phone=None) -> User:
    u = User(name=name, email=email, password_hash=hash_password(password), role=role, phone=phone)
    db.add(u)
    db.flush()
    return u


def _shop(db, staff, spec, status, n) -> Shop:
    name, area, lat, lng, base, services = spec
    shop = Shop(
        staff_user_id=staff.id, name=name, description=f"Laptop repair shop in {area}. (Sample data for testing.)",
        address=f"{area}, Patiala, Punjab", city="Patiala", latitude=lat, longitude=lng,
        phone=f"+91 90000 0000{n}", email=staff.email, opening_hours="Mon-Sat 10:00-20:00",
        base_price=base, verification_status=status,
        verified_at=utcnow() if status == "approved" else None,
        services=[ShopService(fault_category=f, price_inr=p, turnaround_days=2) for f, p in services.items()],
    )
    db.add(shop)
    db.flush()
    return shop


def _request(db, owner, shop, device, fault, desc, path, cost, days_ago, review=None) -> RepairRequest:
    """Create a request that walked through `path` of statuses, spread out over time."""
    t = utcnow() - timedelta(days=days_ago)
    tid = f"RF-DEMO{db.scalar(select(func.count(RepairRequest.id))) + 1:02d}"
    req = RepairRequest(tracking_id=tid, owner_id=owner.id, shop_id=shop.id,
                        device_id=device.id if device else None,
                        device_name=device.name if device else "Laptop", fault_category=fault,
                        description=desc, status=path[-1], created_at=t, last_updated=t)
    db.add(req)
    step = timedelta(days=days_ago / max(len(path), 1) * 0.8) if days_ago else timedelta(minutes=5)
    for i, status in enumerate(path):
        actor = owner if status in ("submitted", "cancelled") else shop.staff
        if status in ("diagnosing", "awaiting_parts", "in_repair") and cost:
            req.estimated_cost = cost
        if status == "completed":
            req.final_cost = cost
        req.history.append(StatusHistory(status=status, note="" if i else "Request submitted",
                                         estimated_cost=req.estimated_cost, final_cost=req.final_cost,
                                         changed_by_id=actor.id, created_at=t))
        req.last_updated = t
        if i < len(path) - 1:
            t += step
    if path[-1] in ("completed", "cancelled", "rejected"):
        req.closed_at = t
    db.flush()
    if path[-1] == "completed":
        db.add(SustainabilityLog(request_id=req.id, ewaste_diverted_kg=settings.ewaste_kg_per_laptop,
                                 fault_category=fault, created_at=t))
        if review:
            db.add(Review(request_id=req.id, shop_id=shop.id, owner_id=owner.id, rating=review[0],
                          comment=review[1], created_at=t + timedelta(hours=3)))
    return req


def seed(reset: bool = False) -> None:
    if reset:
        Base.metadata.drop_all(bind=engine)
    init_db()
    with SessionLocal() as db:
        sync_guides(db, settings.guides_dir)
        if db.scalar(select(User).where(User.role == "admin")) and not reset:
            print("Database already has data. Use --reset to start over.")
            return

        _user(db, "Admin", settings.admin_email, settings.admin_password, "admin")
        owner = _user(db, "Rahul Sharma", "owner@repairflow.local", "owner12345", "owner", "+91 90000 11111")
        other = _user(db, "Simran Kaur", "owner2@repairflow.local", "owner12345", "owner")

        shops = []
        for i, spec in enumerate(SHOPS, start=1):
            staff = _user(db, f"Shop staff {i}", f"shop{i}@repairflow.local", "shop12345", "shop_staff")
            shops.append(_shop(db, staff, spec, "approved", i))
        staff6 = _user(db, "Shop staff 6", "shop6@repairflow.local", "shop12345", "shop_staff")
        pending = _shop(db, staff6, PENDING_SHOP, "pending", 6)
        folder = settings.upload_dir / "shop_documents"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "demo_pending_shop.pdf").write_bytes(_DEMO_PDF)
        db.add(ShopDocument(shop_id=pending.id, original_name="shop_licence.pdf", stored_name="demo_pending_shop.pdf",
                            content_type="application/pdf", size_bytes=len(_DEMO_PDF)))

        # Devices with the most guides get parts and repairs.
        devices = db.scalars(
            select(Device).outerjoin(Device.guides).group_by(Device.id)
            .order_by(func.count().desc(), Device.name).limit(6)
        ).all()
        dev = (devices + [None] * 6)[:6]

        part_specs = [
            ("Battery (genuine)", "battery", 4200, 3, True),
            ("Keyboard assembly", "keyboard", 2100, 2, False),
            ("Cooling fan", "cooling", 900, 5, False),
            ("DC power jack", "charging_port", 350, 10, False),
            ("Display panel", "screen", 6800, 1, True),
            ("Hinge set (pair)", "hinge", 800, 4, False),
        ]
        for i, (pname, fault, price, qty, genuine) in enumerate(part_specs):
            for j, d in enumerate(dev[:3]):
                if d is None:
                    continue
                shop = shops[(i + j) % len(shops)]
                db.add(Part(shop_id=shop.id, name=f"{pname} - {d.name}"[:200], device_id=d.id,
                            compatible_models=d.name, fault_category=fault, price_inr=price + 150 * j,
                            quantity=qty, is_genuine=genuine))
        db.add(Part(shop_id=shops[1].id, name="NVMe SSD 512GB", fault_category="storage", price_inr=3200,
                    quantity=6, compatible_models="Most laptops with an M.2 2280 slot"))
        db.add(Part(shop_id=shops[3].id, name="DDR4 SODIMM 8GB", fault_category="memory", price_inr=1900,
                    quantity=8, compatible_models="Most DDR4 laptops"))

        full = ["submitted", "accepted", "diagnosing", "in_repair", "ready_for_pickup", "completed"]
        _request(db, owner, shops[0], dev[0], "battery", "Battery drains in 30 minutes and is slightly swollen.",
                 full, 2500, 40, (5, "Quick and the price matched the listing."))
        _request(db, other, shops[0], dev[1], "keyboard", "Several keys stopped working after a spill.",
                 full, 1800, 33, (4, "Good work, took a day longer than promised."))
        _request(db, owner, shops[2], dev[2], "hinge", "Left hinge cracked, lid wobbles.",
                 full, 1200, 25, (5, "Hinge feels better than new."))
        _request(db, other, shops[3], dev[3], "cooling", "Fan is very loud and laptop overheats.",
                 full, 650, 18, (4, "Cleaned and repasted, much quieter."))
        _request(db, other, shops[4], dev[0], "charging_port", "Charger only works at an angle.",
                 full, 750, 9, None)
        _request(db, owner, shops[1], dev[4], "motherboard", "Laptop doesn't power on at all.",
                 ["submitted", "accepted", "diagnosing", "awaiting_parts"], 3500, 4)
        _request(db, owner, shops[0], dev[5], "screen", "Screen has lines and flickers.",
                 ["submitted", "accepted", "diagnosing"], 5500, 5)  # stale: last update > 48 h ago
        _request(db, owner, shops[4], dev[1], "keyboard", "Spacebar stuck.", ["submitted"], None, 0)
        _request(db, other, shops[2], dev[2], "speaker", "Right speaker crackles.",
                 ["submitted", "cancelled"], None, 6)

        db.flush()
        for shop in shops:
            avg, count = db.execute(
                select(func.avg(Review.rating), func.count(Review.id)).where(Review.shop_id == shop.id)
            ).one()
            shop.rating, shop.review_count = float(avg or 0), count
        db.commit()
        reparability.recompute_all(db)
        print(f"Seeded: {len(shops) + 1} shops, 9 repair requests, demo users. Admin: {settings.admin_email}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--reset", action="store_true", help="drop all tables and re-seed")
    seed(parser.parse_args().reset)
