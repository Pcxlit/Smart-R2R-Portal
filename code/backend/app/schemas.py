"""Validated request bodies. Responses are built by app/serializers.py."""

import re
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

from app.services.status_flow import STATUSES
from app.services.taxonomy import FAULT_CATEGORIES

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _check_email(v: str) -> str:
    v = v.strip().lower()
    if not _EMAIL.match(v):
        raise ValueError("Enter a valid email address")
    return v


def _check_fault(v: str) -> str:
    if v not in FAULT_CATEGORIES:
        raise ValueError(f"Unknown fault category. Use one of: {', '.join(FAULT_CATEGORIES)}")
    return v


# auth


class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str
    password: str = Field(min_length=8, max_length=128)
    role: Literal["owner", "shop_staff"] = "owner"
    phone: Optional[str] = Field(default=None, max_length=30)

    _email = field_validator("email")(_check_email)


class LoginIn(BaseModel):
    email: str
    password: str

    _email = field_validator("email")(_check_email)


# shops


class ServiceIn(BaseModel):
    fault_category: str
    price_inr: int = Field(ge=0, le=500_000)
    turnaround_days: Optional[int] = Field(default=None, ge=0, le=90)

    _fault = field_validator("fault_category")(_check_fault)


class ShopIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=2000)
    address: str = Field(min_length=3, max_length=300)
    city: str = Field(min_length=2, max_length=80)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    phone: str = Field(min_length=5, max_length=30)
    email: Optional[str] = None
    opening_hours: str = Field(default="", max_length=120)
    base_price: int = Field(default=0, ge=0, le=100_000)
    services: list[ServiceIn] = Field(default_factory=list)

    @field_validator("email")
    @classmethod
    def _shop_email(cls, v: Optional[str]) -> Optional[str]:
        return _check_email(v) if v else None

    @field_validator("services")
    @classmethod
    def _unique_services(cls, v: list[ServiceIn]) -> list[ServiceIn]:
        faults = [s.fault_category for s in v]
        if len(faults) != len(set(faults)):
            raise ValueError("Each fault category can be listed only once")
        return v


class VerifyIn(BaseModel):
    approve: bool
    note: str = Field(default="", max_length=1000)


# requests


class RequestIn(BaseModel):
    shop_id: int
    device_name: str = Field(min_length=2, max_length=200)
    device_id: Optional[int] = None
    fault_category: str
    description: str = Field(min_length=5, max_length=3000)
    query_id: Optional[int] = None  # assistant query that led to this request

    _fault = field_validator("fault_category")(_check_fault)


class StatusUpdateIn(BaseModel):
    status: Optional[str] = None
    note: str = Field(default="", max_length=1000)
    estimated_cost: Optional[int] = Field(default=None, ge=0, le=500_000)
    final_cost: Optional[int] = Field(default=None, ge=0, le=500_000)

    @field_validator("status")
    @classmethod
    def _status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in STATUSES:
            raise ValueError("Unknown status")
        return v


class CancelIn(BaseModel):
    note: str = Field(default="", max_length=1000)


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=2000)


# parts


class PartIn(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    device_id: Optional[int] = None
    compatible_models: str = Field(default="", max_length=1000)
    fault_category: str = "general"
    price_inr: int = Field(ge=0, le=500_000)
    quantity: int = Field(ge=0, le=100_000)
    is_genuine: bool = False
    source_url: str = Field(default="", max_length=500)

    _fault = field_validator("fault_category")(_check_fault)

    @field_validator("source_url")
    @classmethod
    def _url(cls, v: str) -> str:
        v = v.strip()
        if v and not v.startswith(("http://", "https://")):
            raise ValueError("Source URL must start with http:// or https://")
        return v


# assistant


class QueryIn(BaseModel):
    query: str = Field(min_length=3, max_length=1000)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


class FeedbackIn(BaseModel):
    query_id: int
    feedback_token: str
    helpful: Optional[bool] = None
    clarity: Optional[int] = Field(default=None, ge=1, le=5)
