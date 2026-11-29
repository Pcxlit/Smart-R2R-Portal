from tests.conftest import SHOP_BODY, admin_headers, auth, make_shop


def test_new_shop_is_hidden_until_approved(client):
    shop, staff = make_shop(client, approve=False)
    assert shop["verification_status"] == "pending"
    assert shop["city"] == "Patiala"
    assert client.get("/api/shops").json()["total"] == 0
    assert client.get(f"/api/shops/{shop['id']}").status_code == 404
    assert client.get(f"/api/shops/{shop['id']}", headers=staff).status_code == 200  # own shop

    admin = admin_headers(client)
    pending = client.get("/api/admin/shops?status=pending", headers=admin).json()
    assert [s["id"] for s in pending["items"]] == [shop["id"]]

    # approval needs documents
    r = client.post(f"/api/admin/shops/{shop['id']}/verify", json={"approve": True}, headers=admin)
    assert r.status_code == 409


def test_document_upload_validation(client):
    _, staff = make_shop(client, approve=False)
    r = client.post("/api/shops/mine/documents", headers=staff,
                    files={"file": ("x.exe", b"MZ...", "application/octet-stream")})
    assert r.status_code == 400
    r = client.post("/api/shops/mine/documents", headers=staff, files={"file": ("id.png", b"\x89PNG", "image/png")})
    assert r.status_code == 201


def test_admin_can_download_document_and_reject_then_resubmit(client):
    shop, staff = make_shop(client, approve=False)
    client.post("/api/shops/mine/documents", headers=staff,
                files={"file": ("licence.pdf", b"%PDF-1.1 test", "application/pdf")})
    admin = admin_headers(client)
    doc = client.get(f"/api/shops/{shop['id']}", headers=admin).json()["documents"][0]
    r = client.get(f"/api/admin/shops/{shop['id']}/documents/{doc['id']}", headers=admin)
    assert r.status_code == 200 and r.content == b"%PDF-1.1 test"

    r = client.post(f"/api/admin/shops/{shop['id']}/verify", json={"approve": False}, headers=admin)
    assert r.status_code == 400  # reason required
    r = client.post(f"/api/admin/shops/{shop['id']}/verify",
                    json={"approve": False, "note": "Licence is blurry"}, headers=admin)
    assert r.json()["verification_status"] == "rejected"

    notes = client.get("/api/notifications", headers=staff).json()
    assert "Licence is blurry" in notes["items"][0]["message"]

    body = {**SHOP_BODY, "services": [{"fault_category": "battery", "price_inr": 2700},
                                      {"fault_category": "screen", "price_inr": 5000}]}
    r = client.put("/api/shops/mine", json=body, headers=staff)
    assert r.status_code == 200, r.text
    assert r.json()["verification_status"] == "pending"
    assert {(s["fault_category"], s["price_inr"]) for s in r.json()["services"]} == {("battery", 2700),
                                                                                    ("screen", 5000)}


def test_one_shop_per_staff_account(client):
    _, staff = make_shop(client)
    assert client.post("/api/shops", json=SHOP_BODY, headers=staff).status_code == 409


def test_directory_filters_and_sorting(client):
    near, _ = make_shop(client, "near@test.local", name="Near Shop", latitude=30.34, longitude=76.39,
                        services=[{"fault_category": "battery", "price_inr": 3000}])
    far, _ = make_shop(client, "far@test.local", name="Far Shop", latitude=30.70, longitude=76.70,
                       services=[{"fault_category": "battery", "price_inr": 2000},
                                 {"fault_category": "screen", "price_inr": 5000}])

    r = client.get("/api/shops", params={"fault": "screen"}).json()
    assert [s["name"] for s in r["items"]] == ["Far Shop"]
    assert r["items"][0]["price"] == 5000

    r = client.get("/api/shops", params={"fault": "battery", "sort": "price"}).json()
    assert [s["name"] for s in r["items"]] == ["Far Shop", "Near Shop"]

    r = client.get("/api/shops", params={"lat": 30.34, "lng": 76.39, "sort": "distance"}).json()
    assert r["items"][0]["name"] == "Near Shop" and r["items"][0]["distance_km"] < 1

    r = client.get("/api/shops", params={"lat": 30.34, "lng": 76.39, "max_distance_km": 10}).json()
    assert [s["name"] for s in r["items"]] == ["Near Shop"]

    r = client.get("/api/shops", params={"fault": "battery", "max_price": 2500}).json()
    assert [s["name"] for s in r["items"]] == ["Far Shop"]

    assert client.get("/api/shops", params={"fault": "nonsense"}).status_code == 400
    assert client.get("/api/shops", params={"page_size": 1}).json()["total"] == 2


def test_owner_cannot_create_shop(client):
    owner = auth(client, "owner@test.local")
    assert client.post("/api/shops", json=SHOP_BODY, headers=owner).status_code == 403
