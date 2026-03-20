-- Seed 500 additional properties with image URLs.
-- Ensures total India listings do not exceed 100 by dynamically capping India inserts.

WITH india_existing AS (
  SELECT COUNT(*)::int AS cnt
  FROM properties
  WHERE lower(city) IN (
    'mumbai', 'delhi', 'bengaluru', 'bangalore', 'hyderabad',
    'chennai', 'pune', 'kolkata', 'ahmedabad', 'jaipur', 'kochi'
  )
),
params AS (
  SELECT GREATEST(0, 100 - cnt) AS india_to_add FROM india_existing
),
india_cities AS (
  SELECT *
  FROM (
    VALUES
      (1, 'Mumbai', 'Bandra West', 19.0760::numeric, 72.8777::numeric),
      (2, 'Delhi', 'Saket', 28.6139::numeric, 77.2090::numeric),
      (3, 'Bengaluru', 'Indiranagar', 12.9716::numeric, 77.5946::numeric),
      (4, 'Hyderabad', 'Banjara Hills', 17.3850::numeric, 78.4867::numeric),
      (5, 'Chennai', 'Adyar', 13.0827::numeric, 80.2707::numeric),
      (6, 'Pune', 'Koregaon Park', 18.5204::numeric, 73.8567::numeric),
      (7, 'Kolkata', 'Ballygunge', 22.5726::numeric, 88.3639::numeric),
      (8, 'Ahmedabad', 'Satellite', 23.0225::numeric, 72.5714::numeric),
      (9, 'Jaipur', 'Malviya Nagar', 26.9124::numeric, 75.7873::numeric),
      (10, 'Kochi', 'Panampilly Nagar', 9.9312::numeric, 76.2673::numeric)
  ) AS t(id, city, locality, lat, lng)
),
global_cities AS (
  SELECT *
  FROM (
    VALUES
      (1, 'London', 'Canary Wharf', 51.5074::numeric, -0.1278::numeric),
      (2, 'Paris', 'Le Marais', 48.8566::numeric, 2.3522::numeric),
      (3, 'Berlin', 'Mitte', 52.5200::numeric, 13.4050::numeric),
      (4, 'Amsterdam', 'Jordaan', 52.3676::numeric, 4.9041::numeric),
      (5, 'Madrid', 'Salamanca', 40.4168::numeric, -3.7038::numeric),
      (6, 'Rome', 'Trastevere', 41.9028::numeric, 12.4964::numeric),
      (7, 'Lisbon', 'Alfama', 38.7223::numeric, -9.1393::numeric),
      (8, 'Vienna', 'Leopoldstadt', 48.2082::numeric, 16.3738::numeric),
      (9, 'Prague', 'Vinohrady', 50.0755::numeric, 14.4378::numeric),
      (10, 'Warsaw', 'Mokotow', 52.2297::numeric, 21.0122::numeric),
      (11, 'New York', 'Manhattan', 40.7128::numeric, -74.0060::numeric),
      (12, 'Toronto', 'Downtown', 43.6532::numeric, -79.3832::numeric),
      (13, 'Vancouver', 'Yaletown', 49.2827::numeric, -123.1207::numeric),
      (14, 'Dubai', 'Dubai Marina', 25.2048::numeric, 55.2708::numeric),
      (15, 'Abu Dhabi', 'Al Reem Island', 24.4539::numeric, 54.3773::numeric),
      (16, 'Singapore', 'Orchard', 1.3521::numeric, 103.8198::numeric),
      (17, 'Tokyo', 'Shibuya', 35.6762::numeric, 139.6503::numeric),
      (18, 'Sydney', 'Surry Hills', -33.8688::numeric, 151.2093::numeric),
      (19, 'Melbourne', 'Southbank', -37.8136::numeric, 144.9631::numeric),
      (20, 'San Francisco', 'SOMA', 37.7749::numeric, -122.4194::numeric)
  ) AS t(id, city, locality, lat, lng)
),
nums AS (
  SELECT gs AS n, (SELECT india_to_add FROM params) AS india_to_add
  FROM generate_series(1, 500) AS gs
),
chosen AS (
  SELECT
    n,
    india_to_add,
    (n <= india_to_add) AS use_india,
    CASE
      WHEN n <= india_to_add THEN ((n - 1) % 10) + 1
      ELSE ((n - india_to_add - 1) % 20) + 1
    END AS city_idx
  FROM nums
),
resolved AS (
  SELECT
    c.n,
    CASE WHEN c.use_india THEN ic.city ELSE gc.city END AS city,
    CASE WHEN c.use_india THEN ic.locality ELSE gc.locality END AS locality,
    CASE WHEN c.use_india THEN ic.lat ELSE gc.lat END AS base_lat,
    CASE WHEN c.use_india THEN ic.lng ELSE gc.lng END AS base_lng,
    CASE WHEN (c.n % 2) = 0 THEN 'rent' ELSE 'sale' END AS property_type
  FROM chosen c
  LEFT JOIN india_cities ic
    ON c.use_india = true AND ic.id = c.city_idx
  LEFT JOIN global_cities gc
    ON c.use_india = false AND gc.id = c.city_idx
)
INSERT INTO properties (
  title,
  description,
  price,
  bhk,
  area_sqft,
  property_type,
  image_urls,
  city,
  locality,
  coordinates
)
SELECT
  CONCAT(
    INITCAP(r.property_type),
    ' apartment in ',
    r.city,
    ' #',
    r.n
  ) AS title,
  CONCAT(
    'Premium ', r.property_type,
    ' apartment in ', r.locality, ', ', r.city,
    '. Fully furnished with natural light, modern kitchen, and transit access.'
  ) AS description,
  (65000 + ((r.n * 1739) % 4800000))::numeric(14,2) AS price,
  ((r.n % 4) + 1) AS bhk,
  (420 + ((r.n * 37) % 2600))::int AS area_sqft,
  UPPER(r.property_type) AS property_type,
  ARRAY[
    CONCAT('https://picsum.photos/seed/house-', r.n, '-1/1280/720'),
    CONCAT('https://picsum.photos/seed/house-', r.n, '-2/1280/720'),
    CONCAT('https://picsum.photos/seed/house-', r.n, '-3/1280/720')
  ]::text[] AS image_urls,
  r.city,
  CONCAT(r.locality, ' Block ', ((r.n % 24) + 1)) AS locality,
  ST_SetSRID(
    ST_MakePoint(
      (r.base_lng + (COS(r.n * 0.13) * 0.08))::numeric,
      (r.base_lat + (SIN(r.n * 0.17) * 0.08))::numeric
    ),
    4326
  )::geography
FROM resolved r;
