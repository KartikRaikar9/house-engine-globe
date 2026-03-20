## Multi-Source Listing Pipeline

This pipeline ingests listings from multiple source types and produces a unified, deduplicated output.

### Goals covered

- Multi-source ingestion (licensed feeds and open datasets).
- Region-first onboarding (start with major markets, then add countries incrementally).
- Normalized schema for downstream systems.
- Deduplication using listing fingerprints.
- Freshness scoring for ranking data quality.
- Explicit coverage gaps (no false claim of "global complete").

### Normalized schema fields

Each output record includes:

- `location` (country, region, city, address, lat, lng)
- `price`
- `currency`
- `bedrooms`
- `property_type`
- `source`
- `source_tier`
- `listed_at`
- `fetched_at`
- `fingerprint`
- `freshness_score`
- `metadata`

### How to run

From `ml-service`:

```bash
python -m pipeline.run_pipeline --config pipeline/examples/pipeline.config.json --out pipeline/output
```

Load directly into Postgres (so listings appear in app search automatically):

```bash
python -m pipeline.run_pipeline --config pipeline/examples/pipeline.config.json --out pipeline/output --load-db --database-url "postgresql://postgres:postgres@localhost:5432/aeroabode"
```

### Scheduled mode (every 6 hours)

Run continuously every 6 hours and load into DB each cycle:

```bash
python -m pipeline.schedule_pipeline --config pipeline/examples/pipeline.config.json --out pipeline/output --load-db --database-url "postgresql://postgres:postgres@localhost:5432/aeroabode" --interval-minutes 360
```

One-shot scheduler test:

```bash
python -m pipeline.schedule_pipeline --config pipeline/examples/pipeline.config.json --out pipeline/output --load-db --database-url "postgresql://postgres:postgres@localhost:5432/aeroabode" --run-once
```

Outputs:

- `pipeline/output/normalized_listings.jsonl`
- `pipeline/output/coverage_report.json`

When `--load-db` is enabled, a `db_load` summary is included with inserted/updated/skipped counts.

### Expand country-by-country

1. Add a new source entry in config for the next country.
2. Set `source_tier` to `licensed_api` (or `open_dataset` when needed).
3. Update `expected_coverage` for region-level target countries.
4. Re-run pipeline and inspect `coverage_report.json` for remaining gaps.

### Source connectors

Implemented connectors:

- `open_csv`: pull from open dataset CSV exports.
- `licensed_api`: pull JSON from authenticated API endpoint.

For licensed APIs, set:

- `url`
- `auth_header`
- `auth_token`
- optional `data_path` to find list nodes inside nested JSON.
