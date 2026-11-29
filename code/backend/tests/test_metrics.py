from datetime import timedelta

from app.database import SessionLocal, utcnow
from app.models import Heartbeat, RepairRequest
from app.services import metrics
from tests.conftest import auth, make_shop


def test_completion_rate_counts_abandoned(client):
    shop, staff = make_shop(client)
    owner = auth(client, "owner@test.local")
    tids = []
    for _ in range(4):
        body = {"shop_id": shop["id"], "device_name": "X1 Carbon", "fault_category": "battery",
                "description": "Laptop is dead"}
        r = client.post("/api/requests", headers=owner, json=body)
        tids.append(r.json()["tracking_id"])
    # 1 completed, 1 cancelled, 1 abandoned (open, not updated for 20 days), 1 open
    for s in ("accepted", "diagnosing", "in_repair", "ready_for_pickup"):
        client.patch(f"/api/requests/{tids[0]}/status", json={"status": s}, headers=staff)
    client.patch(f"/api/requests/{tids[0]}/status", json={"status": "completed", "final_cost": 100}, headers=staff)
    client.post(f"/api/requests/{tids[1]}/cancel", json={}, headers=owner)
    with SessionLocal() as db:
        req = db.query(RepairRequest).filter_by(tracking_id=tids[2]).one()
        req.last_updated = utcnow() - timedelta(days=20)
        db.commit()

    with SessionLocal() as db:
        m = metrics.completion_metrics(db, utcnow() - timedelta(days=30))
    assert (m["completed"], m["cancelled"], m["abandoned"], m["open"]) == (1, 1, 1, 1)
    assert m["completion_rate"] == round(1 / 3, 3)


def test_uptime_from_heartbeats(client):
    with SessionLocal() as db:
        assert metrics.uptime_metrics(db, utcnow() - timedelta(days=1))["uptime"] is None
        now = utcnow().replace(second=0, microsecond=0)
        start = now - timedelta(days=2)
        t = start
        i = 0
        while t < now:
            if i % 10:  # drop every 10th minute -> ~90% uptime
                db.add(Heartbeat(minute=t))
            t += timedelta(minutes=1)
            i += 1
        db.add(Heartbeat(minute=start)) if not db.get(Heartbeat, start) else None
        db.commit()
        u = metrics.uptime_metrics(db, start)
    assert u["expected_minutes"] > 0
    assert 0.85 <= u["uptime"] <= 0.95
