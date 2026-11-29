"""Loads the iFixit guide files (the same ones the RAG module indexes) into
the database, so the app can show titles, links, difficulty and device for
each RAG source, power the documentation hub, and build device profiles.

Expected file header (written by code/rag/ifixit_source.py):

    <title>
    Source URL: ...
    Device category: ...
    Difficulty: ...
    Tools needed: a, b, c
    Step 1: ...
Files without these lines (e.g. hand-written samples) still load; the
missing fields are left blank.
"""

import re
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Device, DocumentationGuide
from app.services.taxonomy import detect_brand, detect_fault

_FIELDS = {
    "source url:": "url",
    "device category:": "device_category",
    "difficulty:": "difficulty",
    "tools needed:": "tools",
}
_STEP = re.compile(r"^Step \d+:", re.IGNORECASE)


def parse_guide(path: Path) -> dict:
    text = path.read_text(encoding="utf-8", errors="replace")
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    info = {
        "source_file": path.name,
        "title": lines[0] if lines else path.stem,
        "url": "",
        "device_category": "",
        "difficulty": "unknown",
        "tools": "",
        "step_count": sum(1 for ln in lines if _STEP.match(ln)),
        "body": text,
    }
    for ln in lines[1:]:
        low = ln.lower()
        for prefix, key in _FIELDS.items():
            if low.startswith(prefix):
                info[key] = ln[len(prefix):].strip()
    info["fault_category"] = detect_fault(info["title"]) or "general"
    return info


def _get_or_create_device(db: Session, name: str, cache: dict[str, Device]) -> Device:
    if name in cache:
        return cache[name]
    device = db.scalar(select(Device).where(Device.name == name))
    if device is None:
        device = Device(name=name, brand=detect_brand(name))
        db.add(device)
        db.flush()
    cache[name] = device
    return device


def sync_guides(db: Session, guides_dir: Path) -> int:
    """Insert or update every .txt guide in guides_dir. Safe to re-run."""
    if not guides_dir.is_dir():
        return 0
    existing = {g.source_file: g for g in db.scalars(select(DocumentationGuide))}
    devices: dict[str, Device] = {}
    count = 0
    for path in sorted(guides_dir.glob("*.txt")):
        info = parse_guide(path)
        device = _get_or_create_device(db, info["device_category"], devices) if info["device_category"] else None
        guide = existing.get(info["source_file"]) or DocumentationGuide(source_file=info["source_file"])
        for key, value in info.items():
            setattr(guide, key, value)
        guide.device_id = device.id if device else None
        db.add(guide)
        count += 1
    db.commit()
    return count
