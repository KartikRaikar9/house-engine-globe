from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from typing import Any


def utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class Location:
    country: str
    region: str
    city: str
    address: str | None
    lat: float | None
    lng: float | None


@dataclass
class NormalizedListing:
    external_id: str
    title: str
    location: Location
    price: float
    currency: str
    bedrooms: float | None
    property_type: str
    source: str
    source_tier: str
    listed_at: str | None
    fetched_at: str
    fingerprint: str
    freshness_score: float
    metadata: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        payload = asdict(self)
        payload["location"] = asdict(self.location)
        return payload
