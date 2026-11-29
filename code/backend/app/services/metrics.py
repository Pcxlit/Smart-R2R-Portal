"""Evaluation metrics from proposal section 6, computed from the logs.

Definitions (so results aren't ambiguous, as section 10 asks):
- Time-to-answer (TTA): server-side time from receiving an assistant query
  to having the answer, guides and shops ready (QueryLog.total_ms).
  Target: median <= 3000 ms.
- Retrieval relevance rate: share of queries that returned at least one
  guide or shop. Also reported: share of rated answers marked helpful.
- User clarity: average 1-5 rating users gave answers.
- Request completion rate: completed / (completed + cancelled + rejected +
  abandoned), for requests created in the window. "Abandoned" = still open
  and not updated for ABANDON_DAYS days.
- Uptime: share of business-hour minutes (BUSINESS_TZ, BUSINESS_HOUR_START
  to _END) in which the API wrote its once-a-minute heartbeat. Counted from
  the first heartbeat, so time before the first deployment doesn't count
  as downtime. Target: >= 99%.
"""

from datetime import datetime, timedelta, timezone
from statistics import median
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import utcnow
from app.models import Heartbeat, QueryLog, RepairRequest
from app.services import status_flow


def _percentile(values: list[int], pct: float):
    if not values:
        return None
    values = sorted(values)
    k = min(len(values) - 1, max(0, round(pct / 100 * (len(values) - 1))))
    return values[k]


def tta_metrics(db: Session, since: datetime) -> dict:
    rows = db.execute(
        select(QueryLog.total_ms, QueryLog.n_guides, QueryLog.n_shops, QueryLog.helpful, QueryLog.clarity,
               QueryLog.rag_mode)
        .where(QueryLog.created_at >= since)
    ).all()
    times = [r.total_ms for r in rows]
    rated = [r.helpful for r in rows if r.helpful is not None]
    clarity = [r.clarity for r in rows if r.clarity is not None]
    modes: dict[str, int] = {}
    for r in rows:
        modes[r.rag_mode or "unknown"] = modes.get(r.rag_mode or "unknown", 0) + 1
    return {
        "time_to_answer": {
            "queries": len(times),
            "median_ms": median(times) if times else None,
            "p90_ms": _percentile(times, 90),
            "share_within_3s": round(sum(t <= 3000 for t in times) / len(times), 3) if times else None,
            "target_median_ms": 3000,
        },
        "retrieval_relevance": {
            "rate_with_result": round(sum((r.n_guides > 0 or r.n_shops > 0) for r in rows) / len(rows), 3)
            if rows else None,
            "rate_with_guide": round(sum(r.n_guides > 0 for r in rows) / len(rows), 3) if rows else None,
            "helpful_rate": round(sum(rated) / len(rated), 3) if rated else None,
            "ratings": len(rated),
        },
        "clarity": {
            "average": round(sum(clarity) / len(clarity), 2) if clarity else None,
            "ratings": len(clarity),
        },
        "rag_modes": modes,
    }


def completion_metrics(db: Session, since: datetime) -> dict:
    counts = dict(
        db.execute(
            select(RepairRequest.status, func.count(RepairRequest.id))
            .where(RepairRequest.created_at >= since)
            .group_by(RepairRequest.status)
        ).all()
    )
    abandon_cutoff = utcnow() - timedelta(days=settings.abandon_days)
    abandoned = db.scalar(
        select(func.count(RepairRequest.id)).where(
            RepairRequest.created_at >= since,
            RepairRequest.status.not_in(status_flow.CLOSED),
            RepairRequest.last_updated < abandon_cutoff,
        )
    ) or 0
    completed = counts.get("completed", 0)
    cancelled = counts.get("cancelled", 0)
    rejected = counts.get("rejected", 0)
    open_total = sum(v for k, v in counts.items() if k not in status_flow.CLOSED)
    denominator = completed + cancelled + rejected + abandoned
    return {
        "created": sum(counts.values()),
        "completed": completed,
        "cancelled": cancelled,
        "rejected": rejected,
        "abandoned": abandoned,
        "open": open_total - abandoned,
        "by_status": counts,
        "completion_rate": round(completed / denominator, 3) if denominator else None,
    }


def uptime_metrics(db: Session, since: datetime) -> dict:
    first = db.scalar(select(func.min(Heartbeat.minute)))
    now = utcnow().replace(second=0, microsecond=0)
    if first is None:
        return {"uptime": None, "expected_minutes": 0, "up_minutes": 0, "target": 0.99}
    start = max(since.replace(second=0, microsecond=0), first)
    beats = set(db.scalars(select(Heartbeat.minute).where(Heartbeat.minute >= start)))

    tz = ZoneInfo(settings.business_tz)
    expected = up = 0
    t = start
    while t < now:
        local = t.replace(tzinfo=timezone.utc).astimezone(tz)
        if settings.business_hour_start <= local.hour < settings.business_hour_end:
            expected += 1
            up += t in beats
        t += timedelta(minutes=1)
    return {
        "uptime": round(up / expected, 4) if expected else None,
        "expected_minutes": expected,
        "up_minutes": up,
        "business_hours": f"{settings.business_hour_start}:00-{settings.business_hour_end}:00 {settings.business_tz}",
        "target": 0.99,
    }


def all_metrics(db: Session, days: int) -> dict:
    since = utcnow() - timedelta(days=days)
    return {
        "window_days": days,
        **tta_metrics(db, since),
        "requests": completion_metrics(db, since),
        "uptime": uptime_metrics(db, since),
    }


def record_heartbeat(db: Session) -> None:
    minute = utcnow().replace(second=0, microsecond=0)
    if db.get(Heartbeat, minute) is None:
        db.add(Heartbeat(minute=minute))
        db.commit()
