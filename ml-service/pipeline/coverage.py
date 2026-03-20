from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from typing import Any

from .schema import NormalizedListing


@dataclass
class CoverageResult:
    by_region: dict[str, dict[str, Any]]
    global_summary: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return {
            "by_region": self.by_region,
            "global_summary": self.global_summary,
        }


def build_coverage_report(
    listings: list[NormalizedListing],
    expected_coverage: dict[str, list[str]],
) -> CoverageResult:
    countries_by_region: dict[str, set[str]] = defaultdict(set)
    counts_by_region_country: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))

    for listing in listings:
        region = listing.location.region
        country = listing.location.country
        countries_by_region[region].add(country)
        counts_by_region_country[region][country] += 1

    by_region: dict[str, dict[str, Any]] = {}

    for region, expected_countries in expected_coverage.items():
        actual = countries_by_region.get(region, set())
        missing = sorted(set(expected_countries) - actual)
        present = sorted(actual)
        by_region[region] = {
            "expected_countries": expected_countries,
            "present_countries": present,
            "missing_countries": missing,
            "coverage_gap_count": len(missing),
            "listing_counts": dict(sorted(counts_by_region_country.get(region, {}).items())),
        }

    all_expected = sum(len(v) for v in expected_coverage.values())
    all_missing = sum(item["coverage_gap_count"] for item in by_region.values())

    global_summary = {
        "total_listings": len(listings),
        "expected_country_count": all_expected,
        "missing_country_count": all_missing,
        "coverage_completeness": 0.0 if all_expected == 0 else round((all_expected - all_missing) / all_expected, 4),
        "note": "Coverage gaps are explicit by design; this pipeline does not claim global completeness.",
    }

    return CoverageResult(by_region=by_region, global_summary=global_summary)
