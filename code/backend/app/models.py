"""Database tables.

The first six follow the team's ER diagram (docs/RepairFlow_ER_Diagram.pdf):
User, Shop, Device, RepairRequest, DocumentationGuide, SustainabilityLog.
The rest are what the features in the proposal need on top of that.
"""

from datetime import datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base, utcnow

# ER entities


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), index=True)  # owner | shop_staff | admin
    phone: Mapped[Optional[str]] = mapped_column(String(30))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    shop: Mapped[Optional["Shop"]] = relationship(back_populates="staff", uselist=False)


class Shop(Base):
    __tablename__ = "shops"
    __table_args__ = (Index("ix_shops_location", "latitude", "longitude"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    staff_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True)
    name: Mapped[str] = mapped_column(String(160), index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    address: Mapped[str] = mapped_column(String(300))
    city: Mapped[str] = mapped_column(String(80), index=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    phone: Mapped[str] = mapped_column(String(30))
    email: Mapped[Optional[str]] = mapped_column(String(255))
    opening_hours: Mapped[str] = mapped_column(String(120), default="")
    base_price: Mapped[int] = mapped_column(Integer, default=0)  # diagnosis fee, INR

    rating: Mapped[float] = mapped_column(Float, default=0.0)  # cached average of reviews
    review_count: Mapped[int] = mapped_column(Integer, default=0)

    # pending | approved | rejected
    verification_status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    verification_note: Mapped[str] = mapped_column(Text, default="")
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)  # listing "last updated"

    staff: Mapped[User] = relationship(back_populates="shop")
    services: Mapped[list["ShopService"]] = relationship(
        back_populates="shop", cascade="all, delete-orphan", order_by="ShopService.fault_category"
    )
    documents: Mapped[list["ShopDocument"]] = relationship(
        back_populates="shop", cascade="all, delete-orphan"
    )
    parts: Mapped[list["Part"]] = relationship(back_populates="shop", cascade="all, delete-orphan")


class Device(Base):
    __tablename__ = "devices"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200), unique=True, index=True)  # model_name
    brand: Mapped[str] = mapped_column(String(60), index=True)
    reparability_score: Mapped[Optional[float]] = mapped_column(Float)
    score_updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime)

    guides: Mapped[list["DocumentationGuide"]] = relationship(back_populates="device")


class DocumentationGuide(Base):
    __tablename__ = "guides"

    id: Mapped[int] = mapped_column(primary_key=True)
    source_file: Mapped[str] = mapped_column(String(200), unique=True, index=True)  # e.g. ifixit_98201.txt
    title: Mapped[str] = mapped_column(String(300))
    url: Mapped[str] = mapped_column(String(500), default="")
    device_id: Mapped[Optional[int]] = mapped_column(ForeignKey("devices.id"), index=True)
    device_category: Mapped[str] = mapped_column(String(200), default="")
    difficulty: Mapped[str] = mapped_column(String(40), default="unknown")
    tools: Mapped[str] = mapped_column(Text, default="")  # comma separated
    fault_category: Mapped[str] = mapped_column(String(40), default="general", index=True)
    step_count: Mapped[int] = mapped_column(Integer, default=0)
    body: Mapped[str] = mapped_column(Text, default="")

    device: Mapped[Optional[Device]] = relationship(back_populates="guides")


class RepairRequest(Base):
    __tablename__ = "repair_requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    tracking_id: Mapped[str] = mapped_column(String(16), unique=True, index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    shop_id: Mapped[int] = mapped_column(ForeignKey("shops.id"), index=True)
    device_id: Mapped[Optional[int]] = mapped_column(ForeignKey("devices.id"))
    device_name: Mapped[str] = mapped_column(String(200))
    fault_category: Mapped[str] = mapped_column(String(40))
    description: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="submitted", index=True)
    estimated_cost: Mapped[Optional[int]] = mapped_column(Integer)
    final_cost: Mapped[Optional[int]] = mapped_column(Integer)
    query_log_id: Mapped[Optional[int]] = mapped_column(ForeignKey("query_logs.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    last_updated: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    closed_at: Mapped[Optional[datetime]] = mapped_column(DateTime)

    owner: Mapped[User] = relationship()
    shop: Mapped[Shop] = relationship()
    device: Mapped[Optional[Device]] = relationship()
    history: Mapped[list["StatusHistory"]] = relationship(
        back_populates="request", cascade="all, delete-orphan", order_by="StatusHistory.id"
    )
    review: Mapped[Optional["Review"]] = relationship(back_populates="request", uselist=False)


class SustainabilityLog(Base):
    __tablename__ = "sustainability_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(ForeignKey("repair_requests.id"), unique=True)
    ewaste_diverted_kg: Mapped[float] = mapped_column(Float)
    fault_category: Mapped[str] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)


# supporting tables


class ShopService(Base):
    """A repair a shop offers and its upfront price."""

    __tablename__ = "shop_services"
    __table_args__ = (UniqueConstraint("shop_id", "fault_category"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    shop_id: Mapped[int] = mapped_column(ForeignKey("shops.id"), index=True)
    fault_category: Mapped[str] = mapped_column(String(40), index=True)
    price_inr: Mapped[int] = mapped_column(Integer)
    turnaround_days: Mapped[Optional[int]] = mapped_column(Integer)

    shop: Mapped[Shop] = relationship(back_populates="services")


class ShopDocument(Base):
    """A verification document a shop uploaded for the admin to review."""

    __tablename__ = "shop_documents"

    id: Mapped[int] = mapped_column(primary_key=True)
    shop_id: Mapped[int] = mapped_column(ForeignKey("shops.id"), index=True)
    original_name: Mapped[str] = mapped_column(String(255))
    stored_name: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(100))
    size_bytes: Mapped[int] = mapped_column(Integer)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    shop: Mapped[Shop] = relationship(back_populates="documents")


class StatusHistory(Base):
    """One row per status or cost change on a repair request."""

    __tablename__ = "status_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(ForeignKey("repair_requests.id"), index=True)
    status: Mapped[str] = mapped_column(String(30))
    note: Mapped[str] = mapped_column(Text, default="")
    estimated_cost: Mapped[Optional[int]] = mapped_column(Integer)
    final_cost: Mapped[Optional[int]] = mapped_column(Integer)
    changed_by_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    request: Mapped[RepairRequest] = relationship(back_populates="history")
    changed_by: Mapped[Optional[User]] = relationship()


class Review(Base):
    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(ForeignKey("repair_requests.id"), unique=True)
    shop_id: Mapped[int] = mapped_column(ForeignKey("shops.id"), index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    rating: Mapped[int] = mapped_column(Integer)
    comment: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    request: Mapped[RepairRequest] = relationship(back_populates="review")
    owner: Mapped[User] = relationship()


class Part(Base):
    """A spare part in a shop's inventory."""

    __tablename__ = "parts"
    __table_args__ = (UniqueConstraint("shop_id", "name"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    shop_id: Mapped[int] = mapped_column(ForeignKey("shops.id"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    device_id: Mapped[Optional[int]] = mapped_column(ForeignKey("devices.id"), index=True)
    compatible_models: Mapped[str] = mapped_column(Text, default="")
    fault_category: Mapped[str] = mapped_column(String(40), default="general", index=True)
    price_inr: Mapped[int] = mapped_column(Integer)
    quantity: Mapped[int] = mapped_column(Integer, default=0)
    is_genuine: Mapped[bool] = mapped_column(Boolean, default=False)
    source_url: Mapped[str] = mapped_column(String(500), default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    shop: Mapped[Shop] = relationship(back_populates="parts")
    device: Mapped[Optional[Device]] = relationship()


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    message: Mapped[str] = mapped_column(String(500))
    link: Mapped[str] = mapped_column(String(300), default="")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class QueryLog(Base):
    """One row per assistant query: used for time-to-answer and the
    relevance / clarity metrics."""

    __tablename__ = "query_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"))
    query: Mapped[str] = mapped_column(Text)
    feedback_token: Mapped[str] = mapped_column(String(64))
    found: Mapped[bool] = mapped_column(Boolean, default=False)
    rag_mode: Mapped[str] = mapped_column(String(30), default="")  # llm | retrieval_only | none | unavailable
    rag_error: Mapped[str] = mapped_column(Text, default="")
    rag_latency_ms: Mapped[Optional[int]] = mapped_column(Integer)
    total_ms: Mapped[int] = mapped_column(Integer, default=0)  # server-side time-to-answer
    detected_device_id: Mapped[Optional[int]] = mapped_column(ForeignKey("devices.id"))
    detected_fault: Mapped[Optional[str]] = mapped_column(String(40))
    n_guides: Mapped[int] = mapped_column(Integer, default=0)
    n_shops: Mapped[int] = mapped_column(Integer, default=0)
    helpful: Mapped[Optional[bool]] = mapped_column(Boolean)
    clarity: Mapped[Optional[int]] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)


class Heartbeat(Base):
    """The running API writes one row per minute; gaps mean downtime.
    Used for the uptime metric."""

    __tablename__ = "heartbeats"

    minute: Mapped[datetime] = mapped_column(DateTime, primary_key=True)
