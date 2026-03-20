from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from typing import Any

from .schema import Location, NormalizedListing, utcnow_iso
from .sources import SourceConfig


def _safe_float(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _safe_str(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text if text else None


def _to_iso_or_none(value: Any) -> str | None:
    text = _safe_str(value)
    if not text:
        return None
    # Keep parsing permissive and fallback to original text if parse fails.
    normalized = text.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(normalized)
        return dt.astimezone(timezone.utc).isoformat()
    except ValueError:
        return text


def build_fingerprint(
    country: str,
    city: str,
    address: str | None,
    bedrooms: float | None,
    property_type: str,
    currency: str,
    price: float,
) -> str:
    key = "|".join(
        [
            country.strip().lower(),
            city.strip().lower(),
            (address or "").strip().lower(),
            str(round(bedrooms or 0.0, 1)),
            property_type.strip().lower(),
            currency.strip().upper(),
            str(round(price, 0)),
        ]
    )
    return hashlib.sha256(key.encode("utf-8")).hexdigest()


def freshness_score(listed_at_iso: str | None, source_tier: str, completeness: float) -> float:
    if listed_at_iso:
        try:
            listed_at = datetime.fromisoformat(listed_at_iso.replace("Z", "+00:00"))
            age_days = max((datetime.now(timezone.utc) - listed_at.astimezone(timezone.utc)).days, 0)
        except ValueError:
            age_days = 120
    else:
        age_days = 120

    # Older listings decay; floor at 0.2 so data is not discarded solely by age.
    age_component = max(0.2, 1.0 - min(age_days, 365) / 365.0)

    source_weight = {
        "licensed_api": 1.0,
        "broker_feed": 0.9,
        "open_dataset": 0.7,
    }.get(source_tier, 0.6)

    score = (0.55 * age_component) + (0.30 * source_weight) + (0.15 * completeness)
    return round(score, 4)


def _completeness(location: Location, bedrooms: float | None) -> float:
    present = 0
    total = 6
    for value in [location.city, location.country, location.region, location.address, location.lat, bedrooms]:
        if value not in (None, ""):
            present += 1
    return present / total


def normalize_row(row: dict[str, Any], cfg: SourceConfig) -> NormalizedListing | None:
    external_id = _safe_str(row.get("id") or row.get("listing_id") or row.get("external_id"))
    title = _safe_str(row.get("title") or row.get("headline") or row.get("name"))
    city = _safe_str(row.get("city"))

    price = _safe_float(row.get("price") or row.get("amount"))
    if not external_id or not title or not city or price is None:
        return None

    location = Location(
        country=_safe_str(row.get("country")) or cfg.country,
        region=_safe_str(row.get("region")) or cfg.region,
        city=city,
        address=_safe_str(row.get("address") or row.get("street")),
        lat=_safe_float(row.get("lat") or row.get("latitude")),
        lng=_safe_float(row.get("lng") or row.get("longitude")),
    )

    currency = (_safe_str(row.get("currency")) or cfg.currency_default).upper()
    bedrooms = _safe_float(row.get("bedrooms") or row.get("beds") or row.get("bhk"))
    property_type = _safe_str(row.get("property_type") or row.get("type")) or cfg.property_type_default
    listed_at = _to_iso_or_none(row.get("listed_at") or row.get("last_updated") or row.get("timestamp"))

    complete = _completeness(location, bedrooms)
    fp = build_fingerprint(
        country=location.country,
        city=location.city,
        address=location.address,
        bedrooms=bedrooms,
        property_type=property_type,
        currency=currency,
        price=price,
    )

    return NormalizedListing(
        external_id=external_id,
        title=title,
        location=location,
        price=price,
        currency=currency,
        bedrooms=bedrooms,
        property_type=property_type,
        source=cfg.name,
        source_tier=cfg.source_tier,
        listed_at=listed_at,
        fetched_at=utcnow_iso(),
        fingerprint=fp,
        freshness_score=freshness_score(listed_at, cfg.source_tier, complete),
        metadata={"raw": row},
    )


def deduplicate_listings(rows: list[NormalizedListing]) -> list[NormalizedListing]:
    best_by_fp: dict[str, NormalizedListing] = {}
    for row in rows:
        existing = best_by_fp.get(row.fingerprint)
        if existing is None or row.freshness_score > existing.freshness_score:
            best_by_fp[row.fingerprint] = row
            continue
        if row.freshness_score == existing.freshness_score and row.fetched_at > existing.fetched_at:
            best_by_fp[row.fingerprint] = row
    return list(best_by_fp.values())
