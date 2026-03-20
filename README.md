## AeroAbode - Geo-Spatial Property Search

AeroAbode is a full-stack real estate platform focused on discoverability through maps and globe visualization.

### Featured highlight: Globe 3D listings

- Interactive Globe 3D view with apartment locations pinned to real coordinates
- Integrated rent and sale listings visible by city/locality with on-globe markers
- Quick fly-to navigation from listing cards to exact property location

Open the globe view at:

- `http://localhost:3000/globe`

---

## Local Development

### Prerequisites

- Docker and Docker Compose
- Node.js 20+ and npm (for local-only runs)
- Python 3.11+ (for local-only ML service runs)

### One-command dev stack (recommended)

From the repo root:

```bash
docker compose -f docker/docker-compose.yml up -d --build
```

This starts:

- `postgres` – PostgreSQL with PostGIS (DB: `aeroabode`)
- `redis` – Redis cache
- `minio` – S3-compatible object storage (console at `http://localhost:9001`)
- `backend-core` – NestJS API on `http://localhost:4000/api`
- `ml-service` – FastAPI embeddings service on `http://localhost:8001`
- `ml-pipeline` – scheduled ingestion runner that loads listings into Postgres every 6 hours
- `frontend` – Next.js frontend on `http://localhost:3000`

To view container status:

```bash
docker compose -f docker/docker-compose.yml ps
```

To stop everything:

```bash
docker compose -f docker/docker-compose.yml down
```

### Quick health checks

```bash
curl http://localhost:3000
curl "http://localhost:4000/api/properties/search/hybrid?q=Mumbai"
curl http://localhost:8001/docs
```

### Environment configuration

- **backend-core**
  - Uses the env values wired in `docker/docker-compose.yml` (Postgres, JWT secret, MinIO, ML_SERVICE_URL).
  - Database schema can be created from `backend-core/migrations/001_init.sql` against the `postgres` container.

- **ml-service**
  - Reads `DATABASE_URL` and `MODEL_NAME` from environment (see `ml-service/.env.example` for local values).

- **frontend**
  - Uses `NEXT_PUBLIC_BACKEND_URL` for browser-side requests (set to `http://localhost:4000/api`).
  - Uses `BACKEND_INTERNAL_URL` for server-side rendering inside Docker (set to `http://backend-core:4000/api`).

### Core API routes

- `GET /api/properties/search/hybrid`
  - Query params: `q`, `min_price`, `max_price`, `min_bhk`, `max_bhk`, `lat`, `lng`, `radius_km`
- `GET /api/properties/:id`
- `GET /api/properties/:id/similar`

### Demo listing data

This project can run with seeded demo listings (including apartment image URLs). If your `properties` table is empty, seed it using SQL in the running Postgres container.

Check current data volume:

```bash
docker exec -i aeroabode-postgres psql -U postgres -d aeroabode -c "SELECT COUNT(*) AS properties_count, COUNT(DISTINCT city) AS cities_count FROM properties;"
```

Note: seeded data is synthetic/demo content, not live real-world listings.

### Multi-source ingestion pipeline

The repository now includes a listing ingestion pipeline under `ml-service/pipeline` designed for:

- Licensed API feeds + open datasets
- Region-first rollout and country-by-country expansion
- Schema normalization
- Deduplication and freshness scoring
- Explicit coverage-gap reporting

Run from `ml-service`:

```bash
python -m pipeline.run_pipeline --config pipeline/examples/pipeline.config.json --out pipeline/output
```

Load deduped output straight into Postgres for immediate app search visibility:

```bash
python -m pipeline.run_pipeline --config pipeline/examples/pipeline.config.json --out pipeline/output --load-db --database-url "postgresql://postgres:postgres@localhost:5432/aeroabode"
```

Run on schedule (every 6 hours):

```bash
python -m pipeline.schedule_pipeline --config pipeline/examples/pipeline.config.json --out pipeline/output --load-db --database-url "postgresql://postgres:postgres@localhost:5432/aeroabode" --interval-minutes 360
```

Output files:

- `pipeline/output/normalized_listings.jsonl`
- `pipeline/output/coverage_report.json`

In Docker Compose, this load path is wired automatically via the `ml-pipeline` service, so newly ingested records appear in backend search endpoints without running manual commands.

Coverage reports intentionally list missing countries by region instead of claiming global completeness.

### Local (non-Docker) workflow

- **backend-core**
  - `cd backend-core`
  - `npm install`
  - Copy `.env.example` to `.env` and point it at your running Postgres.
  - Apply `migrations/001_init.sql` to your DB.
  - `npm run start:dev`

- **ml-service**
  - `cd ml-service`
  - `python -m venv .venv && .\.venv\Scripts\activate` (Windows)
  - `pip install -r requirements.txt`
  - `cp .env.example .env` and adjust `DATABASE_URL` if needed.
  - `uvicorn main:app --reload --port 8001`

- **frontend**
  - `cd frontend`
  - `npm install`
  - Create `.env.local` with `NEXT_PUBLIC_BACKEND_URL=http://localhost:4000/api`
  - `npm run dev`

