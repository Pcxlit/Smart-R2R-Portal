"""Shop matching and ranking (proposal 5.1): simple filtering on rating,
distance and price over verified shop records."""

from dataclasses import dataclass
from typing import Optional

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import Shop, ShopService
from app.services.geo import bounding_box, haversine_km

SORTS = ("rating", "distance", "price")


@dataclass
class ShopMatch:
    shop: Shop
    price: Optional[int]
    distance_km: Optional[float]


def _price_for(shop: Shop, fault: Optional[str]) -> Optional[int]:
    if fault:
        for s in shop.services:
            if s.fault_category == fault:
                return s.price_inr
        return None
    prices = [s.price_inr for s in shop.services]
    return min(prices) if prices else shop.base_price


def search_shops(
    db: Session,
    *,
    q: Optional[str] = None,
    city: Optional[str] = None,
    fault: Optional[str] = None,
    max_price: Optional[int] = None,
    min_rating: Optional[float] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    max_distance_km: Optional[float] = None,
    sort: str = "rating",
) -> list[ShopMatch]:
    stmt = (
        select(Shop)
        .where(Shop.verification_status == "approved")
        .options(selectinload(Shop.services))
    )
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Shop.name.ilike(like), Shop.description.ilike(like), Shop.address.ilike(like)))
    if city:
        stmt = stmt.where(Shop.city.ilike(city.strip()))
    if min_rating is not None:
        stmt = stmt.where(Shop.rating >= min_rating)
    if fault:
        stmt = stmt.where(
            Shop.id.in_(select(ShopService.shop_id).where(ShopService.fault_category == fault))
        )
    has_point = lat is not None and lng is not None
    if has_point and max_distance_km:
        min_lat, max_lat, min_lng, max_lng = bounding_box(lat, lng, max_distance_km)
        stmt = stmt.where(Shop.latitude.between(min_lat, max_lat), Shop.longitude.between(min_lng, max_lng))

    matches = []
    for shop in db.scalars(stmt):
        distance = haversine_km(lat, lng, shop.latitude, shop.longitude) if has_point else None
        if max_distance_km and distance is not None and distance > max_distance_km:
            continue
        price = _price_for(shop, fault)
        if max_price is not None and (price is None or price > max_price):
            continue
        matches.append(ShopMatch(shop, price, distance))

    best_rated = lambda m: (-m.shop.rating, -m.shop.review_count, m.shop.name)  # noqa: E731
    if sort == "distance" and has_point:
        matches.sort(key=lambda m: (m.distance_km, *best_rated(m)))
    elif sort == "price":
        matches.sort(key=lambda m: (m.price is None, m.price or 0, *best_rated(m)))
    else:
        matches.sort(key=best_rated)
    return matches
