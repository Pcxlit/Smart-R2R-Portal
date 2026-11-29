"""RepairFlow backend API. Run from code/backend:

    uvicorn app.main:app --reload --port 8001

API docs: http://localhost:8001/docs
"""

import asyncio
import contextlib
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import DEV_SECRET, settings
from app.database import SessionLocal, init_db
from app.routers import admin, assistant, auth, catalog, notifications, parts, public, requests, shops
from app.services import metrics, reparability
from app.services.guides import sync_guides

log = logging.getLogger("repairflow")


async def _heartbeat_loop() -> None:
    while True:
        try:
            with SessionLocal() as db:
                metrics.record_heartbeat(db)
        except Exception:  # never let a DB hiccup kill the loop
            log.exception("heartbeat failed")
        await asyncio.sleep(60)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.secret_key == DEV_SECRET:
        log.warning("SECRET_KEY is the development default; set it before deploying.")
    init_db()
    with SessionLocal() as db:
        n = sync_guides(db, settings.guides_dir)
        reparability.recompute_all(db)
    log.warning("Loaded %d guides from %s", n, settings.guides_dir)

    task = asyncio.create_task(_heartbeat_loop()) if settings.heartbeat_enabled else None
    yield
    if task:
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task


app = FastAPI(
    title="RepairFlow API",
    description="Backend for the Smart R2R Guide & Reparability Portal.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (auth, shops, assistant, requests, notifications, parts, admin, public):
    app.include_router(module.router)
app.include_router(requests.track_router)
app.include_router(catalog.guides_router)
app.include_router(catalog.devices_router)
