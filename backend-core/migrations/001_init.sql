-- Enable extensions
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgvector;

-- Main properties table
CREATE TABLE IF NOT EXISTS properties (
    id                  BIGSERIAL PRIMARY KEY,
    title               TEXT NOT NULL,
    description         TEXT NOT NULL,
    price               NUMERIC(14, 2) NOT NULL,
    bhk                 INT NOT NULL,
    area_sqft           INT,
    property_type       VARCHAR(50),
    image_urls          TEXT[],
    city                VARCHAR(100),
    locality            VARCHAR(150),
    coordinates         GEOGRAPHY(POINT, 4326) NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    search_vector       TSVECTOR,
    description_embedding VECTOR(768)
);

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id            BIGSERIAL PRIMARY KEY,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name          VARCHAR(100) NOT NULL,
    role          VARCHAR(20) NOT NULL DEFAULT 'user',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Favourites table
CREATE TABLE IF NOT EXISTS favourites (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    UNIQUE (user_id, property_id)
);

-- Trigger to keep search_vector updated
CREATE OR REPLACE FUNCTION properties_tsvector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(NEW.city, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(NEW.locality, '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS properties_tsvector_update_trigger ON properties;
CREATE TRIGGER properties_tsvector_update_trigger
BEFORE INSERT OR UPDATE ON properties
FOR EACH ROW EXECUTE FUNCTION properties_tsvector_update();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_properties_coordinates_gist
  ON properties
  USING GIST (coordinates);

CREATE INDEX IF NOT EXISTS idx_properties_price_btree
  ON properties (price);

CREATE INDEX IF NOT EXISTS idx_properties_bhk_btree
  ON properties (bhk);

CREATE INDEX IF NOT EXISTS idx_properties_search_vector_gin
  ON properties
  USING GIN (search_vector);

CREATE INDEX IF NOT EXISTS idx_properties_city_btree
  ON properties (city);

CREATE INDEX IF NOT EXISTS idx_properties_property_type_btree
  ON properties (property_type);

CREATE INDEX IF NOT EXISTS idx_properties_description_embedding_ivfflat
  ON properties
  USING ivfflat (description_embedding vector_l2_ops)
  WITH (lists = 100);

