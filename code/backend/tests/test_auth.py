from tests.conftest import auth


def test_register_login_and_me(client):
    r = client.post("/api/auth/register",
                    json={"name": "Asha", "email": "Asha@Example.com", "password": "password123"})
    assert r.status_code == 201
    assert r.json()["user"]["role"] == "owner"
    assert r.json()["user"]["email"] == "asha@example.com"
    assert "password_hash" not in r.json()["user"]

    r = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "password123"})
    assert r.status_code == 200
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {r.json()['token']}"})
    assert me.json()["name"] == "Asha"


def test_duplicate_email_and_wrong_password(client):
    auth(client, "a@test.local")
    r = client.post("/api/auth/register", json={"name": "X", "email": "a@test.local", "password": "password123"})
    assert r.status_code == 409
    r = client.post("/api/auth/login", json={"email": "a@test.local", "password": "wrongpass1"})
    assert r.status_code == 401


def test_cannot_self_register_as_admin(client):
    r = client.post("/api/auth/register",
                    json={"name": "X", "email": "x@test.local", "password": "password123", "role": "admin"})
    assert r.status_code == 422


def test_protected_routes_need_login_and_role(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401
    owner = auth(client, "o@test.local")
    assert client.get("/api/admin/metrics", headers=owner).status_code == 403
    assert client.post("/api/shops", json={}, headers=owner).status_code in (403, 422)
