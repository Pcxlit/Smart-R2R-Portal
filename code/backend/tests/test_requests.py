from datetime import timedelta

from app.database import SessionLocal, utcnow
from app.models import RepairRequest
from tests.conftest import auth, make_shop


def _submit(client, owner, shop_id, **extra):
    body = {"shop_id": shop_id, "device_name": "Testbook Pro 14", "fault_category": "battery",
            "description": "Battery swollen", **extra}
    r = client.post("/api/requests", json=body, headers=owner)
    assert r.status_code == 201, r.text
    return r.json()


def _move(client, staff, tid, status, **extra):
    return client.patch(f"/api/requests/{tid}/status", json={"status": status, **extra}, headers=staff)


def test_full_repair_lifecycle(client):
    shop, staff = make_shop(client)
    owner = auth(client, "owner@test.local")
    req = _submit(client, owner, shop["id"])
    tid = req["tracking_id"]
    assert tid.startswith("RF-") and req["status"] == "submitted" and req["can_cancel"]

    # shop is notified and sees the job
    assert tid in client.get("/api/notifications", headers=staff).json()["items"][0]["message"]
    job = client.get("/api/requests/shop", headers=staff).json()["items"][0]
    assert job["allowed_next"] == ["accepted", "rejected"]
    assert job["owner"]["email"] == "owner@test.local"

    assert _move(client, staff, tid, "accepted").status_code == 200
    assert _move(client, staff, tid, "diagnosing", estimated_cost=2400).json()["estimated_cost"] == 2400
    # cost-only update keeps the status
    r = client.patch(f"/api/requests/{tid}/status", json={"estimated_cost": 2600}, headers=staff).json()
    assert r["status"] == "diagnosing" and r["estimated_cost"] == 2600
    assert _move(client, staff, tid, "in_repair").status_code == 200
    # owner can no longer cancel once repair work starts
    assert client.post(f"/api/requests/{tid}/cancel", json={}, headers=owner).status_code == 409
    assert _move(client, staff, tid, "ready_for_pickup").status_code == 200
    r = _move(client, staff, tid, "completed", final_cost=2550)
    assert r.status_code == 200 and r.json()["final_cost"] == 2550 and r.json()["closed_at"]

    mine = client.get(f"/api/requests/{tid}", headers=owner).json()
    assert [h["status"] for h in mine["history"]] == [
        "submitted", "accepted", "diagnosing", "diagnosing", "in_repair", "ready_for_pickup", "completed"]
    assert mine["can_review"]

    # completed -> sustainability log
    impact = client.get("/api/impact").json()
    assert impact["repairs_completed"] == 1 and impact["ewaste_diverted_kg"] == 2.0
    assert impact["by_fault"][0]["fault_category"] == "battery"

    # review updates shop rating
    assert client.post(f"/api/requests/{tid}/review", json={"rating": 4}, headers=owner).status_code == 201
    assert client.post(f"/api/requests/{tid}/review", json={"rating": 5}, headers=owner).status_code == 409
    s = client.get(f"/api/shops/{shop['id']}").json()
    assert s["rating"] == 4 and s["review_count"] == 1
    assert client.get(f"/api/shops/{shop['id']}/reviews").json()["items"][0]["rating"] == 4

    # closed requests can't be changed
    assert _move(client, staff, tid, "in_repair").status_code == 409


def test_invalid_transitions_and_completion_needs_cost(client):
    shop, staff = make_shop(client)
    owner = auth(client, "owner@test.local")
    tid = _submit(client, owner, shop["id"])["tracking_id"]
    r = _move(client, staff, tid, "completed")
    assert r.status_code == 409 and "Allowed" in r.json()["detail"]
    for s in ("accepted", "diagnosing", "in_repair", "ready_for_pickup"):
        assert _move(client, staff, tid, s).status_code == 200
    assert _move(client, staff, tid, "completed").status_code == 400  # no cost set


def test_owner_cancel_and_rejection(client):
    shop, staff = make_shop(client)
    owner = auth(client, "owner@test.local")
    tid = _submit(client, owner, shop["id"])["tracking_id"]
    r = client.post(f"/api/requests/{tid}/cancel", json={"note": "Fixed it myself"}, headers=owner)
    assert r.json()["status"] == "cancelled"
    assert "cancelled" in client.get("/api/notifications", headers=staff).json()["items"][0]["message"]

    tid2 = _submit(client, owner, shop["id"])["tracking_id"]
    assert _move(client, staff, tid2, "rejected", note="We don't stock this battery").json()["status"] == "rejected"
    assert client.get("/api/requests/mine?state=closed", headers=owner).json()["total"] == 2
    assert client.get("/api/requests/mine?state=open", headers=owner).json()["total"] == 0


def test_privacy_between_users(client):
    shop, staff = make_shop(client)
    other_shop, other_staff = make_shop(client, "shop2@test.local", name="Other")
    owner = auth(client, "owner@test.local")
    stranger = auth(client, "stranger@test.local")
    tid = _submit(client, owner, shop["id"])["tracking_id"]

    assert client.get(f"/api/requests/{tid}", headers=stranger).status_code == 404
    assert client.get(f"/api/requests/{tid}", headers=other_staff).status_code == 404
    assert _move(client, other_staff, tid, "accepted").status_code == 404
    assert client.post(f"/api/requests/{tid}/cancel", json={}, headers=stranger).status_code == 404

    public = client.get(f"/api/track/{tid.lower()}").json()
    assert public["status"] == "submitted" and "owner" not in public and "description" not in public
    assert client.get("/api/track/RF-NOPE00").status_code == 404


def test_cannot_request_unverified_shop(client):
    shop, _ = make_shop(client, approve=False)
    owner = auth(client, "owner@test.local")
    r = client.post("/api/requests", json={"shop_id": shop["id"], "device_name": "X1", "fault_category": "battery",
                                           "description": "Battery dead"}, headers=owner)
    assert r.status_code == 404


def test_stale_flag(client):
    shop, staff = make_shop(client)
    owner = auth(client, "owner@test.local")
    tid = _submit(client, owner, shop["id"])["tracking_id"]
    assert client.get(f"/api/track/{tid}").json()["is_stale"] is False
    with SessionLocal() as db:
        req = db.query(RepairRequest).filter_by(tracking_id=tid).one()
        req.last_updated = utcnow() - timedelta(hours=72)
        db.commit()
    assert client.get(f"/api/track/{tid}").json()["is_stale"] is True
    assert client.get("/api/requests/shop?stale_only=true", headers=staff).json()["total"] == 1


def test_notifications_read(client):
    shop, staff = make_shop(client)
    owner = auth(client, "owner@test.local")
    _submit(client, owner, shop["id"])
    n = client.get("/api/notifications", headers=staff).json()
    assert n["unread_count"] >= 1
    client.post(f"/api/notifications/{n['items'][0]['id']}/read", headers=staff)
    client.post("/api/notifications/read-all", headers=staff)
    assert client.get("/api/notifications", headers=staff).json()["unread_count"] == 0
    assert client.post(f"/api/notifications/{n['items'][0]['id']}/read", headers=owner).status_code == 404
