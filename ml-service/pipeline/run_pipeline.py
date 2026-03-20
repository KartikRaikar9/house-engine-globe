from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
from typing import Any

from .coverage import build_coverage_report
from .load_to_db import load_listings_to_db
from .schema import NormalizedListing
from .sources import SourceConfig, fetch_source_rows
from .transforms import deduplicate_listings, normalize_row


def _load_config(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def _parse_sources(config: dict[str, Any], config_path: Path) -> list[SourceConfig]:
    items = config.get("sources", [])
    sources: list[SourceConfig] = []
    for item in items:
        source_path = item.get("path")
        if source_path:
            source_path = str((config_path.parent / source_path).resolve())

        sources.append(
            SourceConfig(
                name=item["name"],
                kind=item["kind"],
                source_tier=item["source_tier"],
                country=item["country"],
                region=item["region"],
                property_type_default=item.get("property_type_default", "apartment"),
                currency_default=item.get("currency_default", "USD"),
                path=source_path,
                url=item.get("url"),
                auth_header=item.get("auth_header"),
                auth_token=item.get("auth_token"),
                data_path=item.get("data_path"),
            )
        )
    return sources


def run(
    config_path: Path,
    out_dir: Path,
    load_db: bool = False,
    database_url: str | None = None,
) -> tuple[list[NormalizedListing], dict[str, Any]]:
    cfg = _load_config(config_path)
    sources = _parse_sources(cfg, config_path)

    normalized_rows: list[NormalizedListing] = []

    for source in sources:
        raw_rows = fetch_source_rows(source)
        for raw in raw_rows:
            normalized = normalize_row(raw, source)
            if normalized is not None:
                normalized_rows.append(normalized)

    deduped = deduplicate_listings(normalized_rows)

    expected_coverage = cfg.get("expected_coverage", {})
    coverage = build_coverage_report(deduped, expected_coverage)

    out_dir.mkdir(parents=True, exist_ok=True)
    listings_path = out_dir / "normalized_listings.jsonl"
    coverage_path = out_dir / "coverage_report.json"

    with listings_path.open("w", encoding="utf-8") as f:
        for item in deduped:
            f.write(json.dumps(item.to_dict(), ensure_ascii=True) + "\n")

    with coverage_path.open("w", encoding="utf-8") as f:
        json.dump(coverage.to_dict(), f, indent=2, ensure_ascii=True)

    summary = {
        "input_rows": len(normalized_rows),
        "deduped_rows": len(deduped),
        "output_listings": str(listings_path),
        "coverage_report": str(coverage_path),
    }

    if load_db:
        resolved_db_url = database_url or os.getenv("DATABASE_URL")
        if not resolved_db_url:
            raise RuntimeError("DATABASE_URL is required when --load-db is used")

        load_stats = load_listings_to_db(resolved_db_url, deduped)
        summary["db_load"] = load_stats.to_dict()

    return deduped, summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the multi-source listing pipeline")
    parser.add_argument("--config", required=True, help="Path to JSON config file")
    parser.add_argument("--out", default="pipeline/output", help="Output directory")
    parser.add_argument("--load-db", action="store_true", help="Load deduped output directly into Postgres")
    parser.add_argument("--database-url", help="Database URL override for --load-db")
    args = parser.parse_args()

    config_path = Path(args.config).resolve()
    out_dir = Path(args.out).resolve()

    _, summary = run(
        config_path=config_path,
        out_dir=out_dir,
        load_db=args.load_db,
        database_url=args.database_url,
    )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
