from pathlib import Path

from app.services.guides import parse_guide
from app.services.taxonomy import detect_brand, detect_fault
from tests.conftest import auth, make_shop

FIXTURES = Path(__file__).parent / "fixtures" / "guides"


def test_parse_guide_reads_header():
    g = parse_guide(FIXTURES / "ifixit_1002.txt")
    assert g["title"] == "Testbook Pro 14 Keyboard Replacement"
    assert g["device_category"] == "Testbook Pro 14"
    assert g["difficulty"] == "Difficult"
    assert g["step_count"] == 2
    assert g["fault_category"] == "keyboard"

    plain = parse_guide(FIXTURES / "sample_notes.txt")
    assert plain["title"] == "Hand-written hinge notes" and plain["device_category"] == ""


def test_detect_fault_and_brand():
    assert detect_fault("Laptop not charging, the charging port is loose") == "charging_port"
    assert detect_fault("screen flickering with lines") == "screen"
    assert detect_fault("spilled coffee on it") == "liquid_damage"
    assert detect_fault("hello there") is None
    assert detect_brand("Lenovo ThinkPad X1 Carbon (2nd Gen)") == "Lenovo"
    assert detect_brand("MacBook Pro 13\" Retina") == "Apple"


def test_guides_hub(client):
    r = client.get("/api/guides").json()
    assert r["total"] == 4
    r = client.get("/api/guides", params={"fault": "cooling"}).json()
    assert [g["title"] for g in r["items"]] == ["Otherbook 13 Fan Replacement"]
    r = client.get("/api/guides", params={"q": "testbook"}).json()
    assert r["total"] == 2
    detail = client.get(f"/api/guides/{r['items'][0]['id']}").json()
    assert detail["steps"][0].startswith("Step 1") and "iFixit" in detail["attribution"]
    assert "Difficult" in client.get("/api/guides/difficulties").json()


def test_device_profile_and_score(client):
    devices = client.get("/api/devices", params={"q": "testbook"}).json()["items"]
    assert devices[0]["guide_count"] == 2
    profile = client.get(f"/api/devices/{devices[0]['id']}").json()
    rep = profile["reparability"]
    # 2 fault types -> 4 * 2/5 = 1.6 ; ease avg(0.8, 0.3) * 3 = 1.65 ; tools avg 4.5 -> 0.7 ; no parts -> 0
    assert rep["breakdown"] == {"documentation": 1.6, "ease": 1.65, "tools": 0.7, "parts": 0.0}
    assert rep["score"] == 4.0
    assert len(profile["guides"]) == 2


def test_parts_inventory_csv_and_public_search(client):
    _, staff = make_shop(client)
    _, pending_staff = make_shop(client, "pending@test.local", approve=False)
    device_id = client.get("/api/devices", params={"q": "testbook"}).json()["items"][0]["id"]

    r = client.post("/api/parts/mine", headers=staff, json={"name": "Battery 50Wh", "fault_category": "battery",
                                                           "device_id": device_id, "price_inr": 4000,
                                                           "quantity": 2, "is_genuine": True})
    assert r.status_code == 201
    assert client.post("/api/parts/mine", headers=staff, json={"name": "Battery 50Wh", "price_inr": 1,
                                                               "quantity": 1}).status_code == 409

    csv_text = (
        "name,fault_category,compatible_models,device_name,price_inr,quantity,is_genuine,source_url\n"
        "Battery 50Wh,battery,,Testbook Pro 14,3900,5,yes,\n"
        "Fan,cooling,Otherbook 13,Otherbook 13,700,3,no,https://example.org/fan\n"
        "Bad row,battery,,,abc,1,no,\n"
        "Odd,nonsense,,,10,1,no,\n"
    )
    r = client.post("/api/parts/mine/csv", headers=staff, files={"file": ("p.csv", csv_text, "text/csv")}).json()
    assert r["created"] == 1 and r["updated"] == 1
    assert [e["row"] for e in r["errors"]] == [4, 5]

    client.post("/api/parts/mine", headers=pending_staff, json={"name": "Hidden part", "price_inr": 1, "quantity": 1})
    public = client.get("/api/parts").json()
    assert {p["name"] for p in public["items"]} == {"Battery 50Wh", "Fan"}
    battery = next(p for p in public["items"] if p["name"] == "Battery 50Wh")
    assert battery["price_inr"] == 3900 and battery["quantity"] == 5

    profile = client.get(f"/api/devices/{device_id}").json()
    assert profile["reparability"]["parts_in_stock"] == 1 and len(profile["parts"]) == 1

    other = auth(client, "x@test.local", role="shop_staff")
    part_id = battery["id"]
    assert client.delete(f"/api/parts/mine/{part_id}", headers=other).status_code == 404
    assert client.delete(f"/api/parts/mine/{part_id}", headers=staff).status_code == 204
    assert client.get("/api/parts/sourcing-links").json()[0]["url"].startswith("https://")


def test_meta_and_health(client, rag):
    meta = client.get("/api/meta").json()
    assert {s["id"] for s in meta["statuses"]} >= {"submitted", "completed", "cancelled"}
    assert all(s["definition"] for s in meta["statuses"])
    assert client.get("/health").json()["status"] == "ok"
    assert client.get("/api/health?check_rag=true").json()["rag"] == "reachable"
