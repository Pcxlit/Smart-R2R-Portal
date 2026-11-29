from tests.conftest import admin_headers, auth, make_shop


def test_query_returns_answer_guides_device_and_shops(client, rag):
    make_shop(client)
    owner = auth(client, "owner@test.local")
    r = client.post("/api/assistant/query", json={"query": "my testbook pro 14 battery is swollen",
                                                  "latitude": 30.34, "longitude": 76.39}, headers=owner)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["found"] and data["rag_available"]
    assert data["answer"].startswith("Remove the bottom case")
    guide = data["guides"][0]
    assert guide["title"] == "Testbook Pro 14 Battery Replacement"
    assert guide["url"] == "https://example.org/guide/1001"
    assert data["device"]["name"] == "Testbook Pro 14"
    assert data["device"]["reparability"]["guide_count"] == 2
    assert data["fault_category"] == "battery"
    assert data["shops"][0]["name"] == "Test Repairs" and data["shops"][0]["price"] == 2500
    assert data["time_to_answer_ms"] >= 0
    assert rag.queries == ["my testbook pro 14 battery is swollen"]


def test_device_falls_back_to_top_guide(client, rag):
    rag.response["sources"] = ["ifixit_1003.txt"]
    data = client.post("/api/assistant/query", json={"query": "laptop gets really hot"}).json()
    assert data["device"]["name"] == "Otherbook 13"
    assert data["fault_category"] == "cooling"


def test_unknown_source_file_is_still_cited(client, rag):
    rag.response["sources"] = ["not_synced_yet.txt"]
    data = client.post("/api/assistant/query", json={"query": "battery problem"}).json()
    assert data["guides"] == [{"source_file": "not_synced_yet.txt", "title": "not_synced_yet.txt",
                               "url": "", "difficulty": "unknown"}]


def test_rag_down_still_returns_shops(client, rag):
    make_shop(client)
    rag.down = True
    data = client.post("/api/assistant/query", json={"query": "keyboard keys not working"}).json()
    assert data["rag_available"] is False and data["mode"] == "unavailable"
    assert data["guides"] == []
    assert data["shops"][0]["name"] == "Test Repairs"

    queries = client.get("/api/admin/queries", headers=admin_headers(client)).json()
    assert "connection refused" in queries[0]["rag_error"]


def test_feedback_and_metrics(client, rag):
    data = client.post("/api/assistant/query", json={"query": "battery drains fast"}).json()
    bad = client.post("/api/assistant/feedback",
                      json={"query_id": data["query_id"], "feedback_token": "wrong", "helpful": True})
    assert bad.status_code == 404
    ok = client.post("/api/assistant/feedback", json={"query_id": data["query_id"],
                                                     "feedback_token": data["feedback_token"],
                                                     "helpful": True, "clarity": 4})
    assert ok.status_code == 200

    rag.response.update(found=False, sources=[])
    client.post("/api/assistant/query", json={"query": "something unrelated"})

    m = client.get("/api/admin/metrics", headers=admin_headers(client)).json()
    assert m["time_to_answer"]["queries"] == 2
    assert m["time_to_answer"]["median_ms"] is not None
    assert m["retrieval_relevance"]["rate_with_guide"] == 0.5
    assert m["retrieval_relevance"]["helpful_rate"] == 1.0
    assert m["clarity"]["average"] == 4


def test_query_validation(client):
    assert client.post("/api/assistant/query", json={"query": "x"}).status_code == 422
