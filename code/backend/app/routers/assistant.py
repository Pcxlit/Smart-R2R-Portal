"""R2R Assistant: one call that returns the RAG answer with cited guides,
the device's reparability profile and matching verified shops, and logs
the server-side time-to-answer (proposal 6.1)."""

import re
import secrets
import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Device, DocumentationGuide, QueryLog, User
from app.schemas import FeedbackIn, QueryIn
from app.security import get_optional_user
from app.serializers import guide_out, shop_out
from app.services import reparability
from app.services.rag_client import RagClient, RagUnavailable, get_rag_client
from app.services.shop_search import search_shops
from app.services.taxonomy import detect_fault, fault_label

router = APIRouter(prefix="/api/assistant", tags=["assistant"])

MAX_SHOPS = 5
_GENERIC_WORDS = {"laptop", "notebook", "gen", "generation", "the", "and", "with", "inch", "series", "model"}


def _tokens(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def detect_device(db: Session, query: str) -> Optional[Device]:
    """Device whose name best matches the words in the query, e.g.
    'my thinkpad x1 carbon keyboard' -> 'Lenovo ThinkPad X1 Carbon (2nd Gen)'."""
    words = _tokens(query)
    best, best_key = None, (0, 0.0)
    for device in db.scalars(select(Device)):
        name_tokens = _tokens(device.name) - _GENERIC_WORDS
        if not name_tokens:
            continue
        hits = len(name_tokens & words)
        key = (hits, hits / len(name_tokens))
        if hits >= 2 and key[1] >= 0.5 and key > best_key:
            best, best_key = device, key
    return best


@router.post("/query")
def ask(
    body: QueryIn,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
    rag: RagClient = Depends(get_rag_client),
):
    start = time.perf_counter()
    query = body.query.strip()

    # 1. RAG answer from the team's RAG service.
    rag_available, rag_error, rag_latency_ms = True, "", None
    try:
        result = rag.query(query)
        rag_latency_ms = int((result["latency_seconds"] or 0) * 1000)
    except RagUnavailable as e:
        rag_available, rag_error = False, str(e)[:500]
        result = {
            "found": False,
            "answer": "The repair assistant is offline right now, so no guide answer is available. "
                      "The verified shops below can still help.",
            "sources": [],
            "mode": "unavailable",
        }

    # 2. Turn source file names into full guide citations.
    guides_by_file = {
        g.source_file: g
        for g in db.scalars(select(DocumentationGuide).where(DocumentationGuide.source_file.in_(result["sources"])))
    }
    guides = []
    for src in result["sources"]:
        g = guides_by_file.get(src)
        guides.append(guide_out(g) if g else {"source_file": src, "title": src, "url": "", "difficulty": "unknown"})

    # 3. Device and fault: from the query first, otherwise from the top guide.
    device = detect_device(db, query)
    if device is None:
        for src in result["sources"]:
            g = guides_by_file.get(src)
            if g and g.device:
                device = g.device
                break
    fault = detect_fault(query)
    if fault is None:
        for src in result["sources"]:
            if src in guides_by_file:
                fault = guides_by_file[src].fault_category
                break

    # 4. Matching verified shops: offering this repair if any do, else all.
    point = {"lat": body.latitude, "lng": body.longitude}
    sort = "distance" if body.latitude is not None and body.longitude is not None else "rating"
    matches = search_shops(db, fault=fault, sort=sort, **point) if fault else []
    if not matches:
        matches = search_shops(db, sort=sort, **point)
    shops = [shop_out(m.shop, m.price, m.distance_km) for m in matches[:MAX_SHOPS]]

    profile = None
    if device is not None:
        profile = {"id": device.id, "name": device.name, "brand": device.brand,
                   "reparability": reparability.compute(db, device)}

    total_ms = int((time.perf_counter() - start) * 1000)
    log = QueryLog(
        user_id=user.id if user else None,
        query=query,
        feedback_token=secrets.token_urlsafe(16),
        found=result["found"],
        rag_mode=result["mode"],
        rag_error=rag_error,
        rag_latency_ms=rag_latency_ms,
        total_ms=total_ms,
        detected_device_id=device.id if device else None,
        detected_fault=fault,
        n_guides=len(guides),
        n_shops=len(shops),
    )
    db.add(log)
    db.commit()

    return {
        "query_id": log.id,
        "feedback_token": log.feedback_token,
        "query": query,
        "found": result["found"],
        "answer": result["answer"],
        "mode": result["mode"],
        "rag_available": rag_available,
        "guides": guides,
        "device": profile,
        "fault_category": fault,
        "fault_label": fault_label(fault) if fault else None,
        "shops": shops,
        "time_to_answer_ms": total_ms,
    }


@router.post("/feedback")
def feedback(body: FeedbackIn, db: Session = Depends(get_db)):
    """Thumbs up/down (retrieval relevance) and a 1-5 clarity rating for an answer."""
    log = db.get(QueryLog, body.query_id)
    if log is None or not secrets.compare_digest(log.feedback_token, body.feedback_token):
        raise HTTPException(404, "Query not found")
    if body.helpful is None and body.clarity is None:
        raise HTTPException(400, "Send helpful and/or clarity")
    if body.helpful is not None:
        log.helpful = body.helpful
    if body.clarity is not None:
        log.clarity = body.clarity
    db.commit()
    return {"ok": True}
