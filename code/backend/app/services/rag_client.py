"""Talks to the team's RAG module (code/rag/api.py) over HTTP.

The RAG API runs on the machine that holds the vector store. Point
RAG_URL at it. Its contract:

    POST {RAG_URL}/repair-query   {"query": "..."}
    -> {"found": bool, "answer": str, "sources": ["ifixit_98201.txt", ...],
        "mode": "llm" | "retrieval_only" | "none", "latency_seconds": float}
"""

import httpx

from app.config import settings


class RagUnavailable(Exception):
    """The RAG service could not be reached or returned something unusable."""


class RagClient:
    def __init__(self, base_url: str, timeout: float) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout

    def query(self, text: str) -> dict:
        try:
            resp = httpx.post(f"{self.base_url}/repair-query", json={"query": text}, timeout=self.timeout)
            resp.raise_for_status()
            data = resp.json()
        except (httpx.HTTPError, ValueError) as e:
            raise RagUnavailable(f"{type(e).__name__}: {e}") from e

        if not isinstance(data, dict) or "answer" not in data:
            raise RagUnavailable("Unexpected response from RAG service")
        return {
            "found": bool(data.get("found")),
            "answer": str(data.get("answer", "")),
            "sources": [str(s) for s in data.get("sources") or []],
            "mode": str(data.get("mode", "")),
            "latency_seconds": data.get("latency_seconds"),
        }

    def is_reachable(self) -> bool:
        try:
            return httpx.get(f"{self.base_url}/openapi.json", timeout=2).status_code == 200
        except httpx.HTTPError:
            return False


def get_rag_client() -> RagClient:
    """FastAPI dependency; tests override it with a fake."""
    return RagClient(settings.rag_url, settings.rag_timeout)
