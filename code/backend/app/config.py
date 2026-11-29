"""All settings come from environment variables (or backend/.env), with
defaults that work for local development."""

import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
CODE_DIR = BACKEND_DIR.parent

load_dotenv(BACKEND_DIR / ".env")

DEV_SECRET = "dev-only-secret-change-me-before-deploying!"


def _int(name: str, default: int) -> int:
    return int(os.getenv(name, str(default)))


def _float(name: str, default: float) -> float:
    return float(os.getenv(name, str(default)))


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


class Settings:
    def __init__(self) -> None:
        self.database_url = os.getenv("DATABASE_URL", f"sqlite:///{BACKEND_DIR / 'repairflow.db'}")
        self.secret_key = os.getenv("SECRET_KEY", DEV_SECRET)
        self.token_hours = _int("TOKEN_HOURS", 24)
        self.password_iterations = _int("PASSWORD_ITERATIONS", 200_000)

        self.rag_url = os.getenv("RAG_URL", "http://localhost:8000").rstrip("/")
        self.rag_timeout = _float("RAG_TIMEOUT_SECONDS", 20)

        # The same iFixit .txt files the RAG module indexes.
        self.guides_dir = Path(os.getenv("GUIDES_DIR", str(CODE_DIR / "data" / "raw")))
        self.upload_dir = Path(os.getenv("UPLOAD_DIR", str(BACKEND_DIR / "uploads")))
        self.max_upload_mb = _int("MAX_UPLOAD_MB", 5)

        self.cors_origins = [
            o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()
        ]

        self.ewaste_kg_per_laptop = _float("EWASTE_KG_PER_LAPTOP", 2.0)
        self.stale_hours = _int("STALE_HOURS", 48)
        self.abandon_days = _int("ABANDON_DAYS", 14)

        self.heartbeat_enabled = _bool("HEARTBEAT_ENABLED", True)
        self.business_tz = os.getenv("BUSINESS_TZ", "Asia/Kolkata")
        self.business_hour_start = _int("BUSINESS_HOUR_START", 9)
        self.business_hour_end = _int("BUSINESS_HOUR_END", 19)

        self.admin_email = os.getenv("ADMIN_EMAIL", "admin@repairflow.local")
        self.admin_password = os.getenv("ADMIN_PASSWORD", "admin12345")


settings = Settings()
