from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

import psycopg2

from .schema import NormalizedListing


INTERIOR_IMAGES = [
    "https://images.pexels.com/photos/1571468/pexels-photo-1571468.jpeg?auto=compress&cs=tinysrgb&w=1400",
    "https://images.pexels.com/photos/1571453/pexels-photo-1571453.jpeg?auto=compress&cs=tinysrgb&w=1400",
    "https://images.pexels.com/photos/1454806/pexels-photo-1454806.jpeg?auto=compress&cs=tinysrgb&w=1400",
    "https://images.pexels.com/photos/1571471/pexels-photo-1571471.jpeg?auto=compress&cs=tinysrgb&w=1400",
    "https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=1400",
    "https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=1400",
]


@dataclass
class LoadStats:
    inserted: int = 0
    updated: int = 0
    skipped_missing_coords: int = 0

    def to_dict(self) -> dict[str, int]:
        return {
            "inserted": self.inserted,
            "updated": self.updated,
            "skipped_missing_coords": self.skipped_missing_coords,
        }


def _default_images(seed: str) -> list[str]:
    base = abs(hash(seed))
    return [
        INTERIOR_IMAGES[(base + 0) % len(INTERIOR_IMAGES)],
        INTERIOR_IMAGES[(base + 2) % len(INTERIOR_IMAGES)],
        INTERIOR_IMAGES[(base + 4) % len(INTERIOR_IMAGES)],
    ]


def _build_description(item: NormalizedListing) -> str:
    beds = f"{int(item.bedrooms)} BHK" if item.bedrooms else "Apartment"
    address = item.location.address or f"Central {item.location.city}"
    return (
        f"{beds} listing imported from {item.source}. "
        f"Located near {address}, {item.location.city}. "
        f"Last listed at {item.listed_at or 'unknown'} with freshness score {item.freshness_score}."
    )


def load_listings_to_db(database_url: str, listings: Iterable[NormalizedListing]) -> LoadStats:
    stats = LoadStats()
    conn = psycopg2.connect(database_url)

    try:
        with conn:
            with conn.cursor() as cur:
                for item in listings:
                    lat = item.location.lat
                    lng = item.location.lng
                    if lat is None or lng is None:
                        stats.skipped_missing_coords += 1
                        continue

                    locality = item.location.address or f"Central {item.location.city}"
                    bhk = int(round(item.bedrooms)) if item.bedrooms is not None else 1
                    images = _default_images(item.external_id + item.location.city)

                    cur.execute(
                        """
                        SELECT id
                        FROM properties
                        WHERE title = %s AND city = %s AND COALESCE(locality, '') = COALESCE(%s, '')
                        LIMIT 1
                        """,
                        (item.title, item.location.city, locality),
                    )
                    row = cur.fetchone()

                    if row:
                        cur.execute(
                            """
                            UPDATE properties
                            SET
                              description = %s,
                              price = %s,
                              bhk = %s,
                              property_type = %s,
                              locality = %s,
                              image_urls = %s,
                              coordinates = ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography,
                              search_vector = to_tsvector('english', %s),
                              updated_at = NOW()
                            WHERE id = %s
                            """,
                            (
                                _build_description(item),
                                item.price,
                                bhk,
                                item.property_type,
                                locality,
                                images,
                                lng,
                                lat,
                                f"{item.title} {item.location.city} {locality} {item.property_type}",
                                row[0],
                            ),
                        )
                        stats.updated += 1
                    else:
                        cur.execute(
                            """
                            INSERT INTO properties (
                              title,
                              description,
                              price,
                              bhk,
                              area_sqft,
                              property_type,
                              city,
                              locality,
                              coordinates,
                              search_vector,
                              description_embedding,
                              image_urls,
                              created_at,
                              updated_at
                            )
                            VALUES (
                              %s,
                              %s,
                              %s,
                              %s,
                              %s,
                              %s,
                              %s,
                              %s,
                              ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography,
                              to_tsvector('english', %s),
                              NULL,
                              %s,
                              NOW(),
                              NOW()
                            )
                            """,
                            (
                                item.title,
                                _build_description(item),
                                item.price,
                                bhk,
                                None,
                                item.property_type,
                                item.location.city,
                                locality,
                                lng,
                                lat,
                                f"{item.title} {item.location.city} {locality} {item.property_type}",
                                images,
                            ),
                        )
                        stats.inserted += 1
    finally:
        conn.close()

    return stats
