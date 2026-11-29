"""Test setup: a throwaway SQLite database, small fixture guides, and a
fake RAG service, so tests run anywhere without the real vector store."""

import os
import tempfile
from pathlib import Path

_TMP = Path(tempfile.mkdtemp(prefix="repairflow-test-"))
os.environ.update(
    DATABASE_URL=f"sqlite:///{_TMP / 'test.db'}",
    UPLOAD_DIR=str(_TMP / "uploads"),
    GUIDES_DIR=str(Path(__file__).parent / "fixtures" / "guides"),
    HEARTBEAT_ENABLED="false",
    PASSWORD_ITERATIONS="1000",
    SECRET_KEY="test-secret-key-that-is-at-least-32-bytes",
    ADMIN_EMAIL="admin@test.local",
    ADMIN_PASSWORD="adminpass1",
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.services.rag_client import RagUnavailable, get_rag_client  # noqa: E402


class FakeRag:
    def __init__(self):
        self.response = {
            "found": True,
            "answer": "Remove the bottom case, then disconnect the battery.",
            "sources": ["ifixit_1001.txt"],
            "mode": "retrieval_only",
            "latency_seconds": 0.05,
        }
        self.down = False
        self.queries = []

    def query(self, text):
        self.queries.append(text)
        if self.down:
            raise RagUnavailable("ConnectError: connection refused")
        return dict(self.response)

    def is_reachable(self):
        return not self.down


@pytest.fixture
def rag():
    return FakeRag()


@pytest.fixture
def client(rag):
    Base.metadata.drop_all(bind=engine)
    app.dependency_overrides[get_rag_client] = lambda: rag
    with TestClient(app) as c:  # runs startup: creates tables, loads fixture guides
        with SessionLocal() as db:
            db.add(User(name="Admin", email="admin@test.local", password_hash=hash_password("adminpass1"),
                        role="admin"))
            db.commit()
        yield c
    app.dependency_overrides.clear()


def auth(client, email, password="password123", role="owner", name="Test User"):
    """Register (or log in if the account exists) and return auth headers."""
    r = client.post("/api/auth/register", json={"name": name, "email": email, "password": password, "role": role})
    if r.status_code == 409:
        r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code in (200, 201), r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def admin_headers(client):
    r = client.post("/api/auth/login", json={"email": "admin@test.local", "password": "adminpass1"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


SHOP_BODY = {
    "name": "Test Repairs",
    "address": "1 Mall Road",
    "city": "patiala",
    "latitude": 30.34,
    "longitude": 76.39,
    "phone": "+91 90000 00000",
    "base_price": 200,
    "services": [
        {"fault_category": "battery", "price_inr": 2500},
        {"fault_category": "keyboard", "price_inr": 1800},
    ],
}


def make_shop(client, email="shop@test.local", approve=True, **overrides):
    """Register a shop-staff user and their shop; optionally get it approved."""
    headers = auth(client, email, role="shop_staff")
    body = {**SHOP_BODY, **overrides}
    r = client.post("/api/shops", json=body, headers=headers)
    assert r.status_code == 201, r.text
    shop = r.json()
    if approve:
        r = client.post("/api/shops/mine/documents", headers=headers,
                        files={"file": ("licence.pdf", b"%PDF-1.1 test", "application/pdf")})
        assert r.status_code == 201, r.text
        r = client.post(f"/api/admin/shops/{shop['id']}/verify", json={"approve": True},
                        headers=admin_headers(client))
        assert r.status_code == 200, r.text
        shop = r.json()
    return shop, headers
