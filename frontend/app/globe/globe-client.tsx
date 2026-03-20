"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

type RawProperty = {
  id: string;
  title: string;
  description: string;
  price: string;
  bhk: number;
  city?: string | null;
  locality?: string | null;
  areaSqft?: number | null;
  coordinates?: unknown;
  lat?: number;
  lng?: number;
};

type GlobeListing = {
  id: string;
  title: string;
  price: string;
  bhk: number;
  areaSqft: number | null;
  city: string | null;
  locality: string | null;
  lat: number;
  lng: number;
  country: string;
};

type CesiumEntity = {
  id: string;
};

type CesiumViewer = {
  entities: {
    add: (value: unknown) => CesiumEntity;
    values: CesiumEntity[];
  };
  scene: {
    globe: {
      depthTestAgainstTerrain: boolean;
    };
    primitives: {
      add: (value: unknown) => void;
    };
  };
  selectedEntity: CesiumEntity | null;
  selectedEntityChanged: {
    addEventListener: (cb: (entity: CesiumEntity | null) => void) => void;
  };
  flyTo: (target: unknown, options?: unknown) => Promise<boolean>;
  destroy: () => void;
};

type CesiumType = {
  Ion: { defaultAccessToken: string };
  Viewer: new (container: Element, options?: Record<string, unknown>) => CesiumViewer;
  EllipsoidTerrainProvider: new () => unknown;
  Cartesian3: { fromDegrees: (lng: number, lat: number, height?: number) => unknown };
  Cartesian2: new (x?: number, y?: number) => unknown;
  Color: {
    CYAN: { withAlpha: (alpha: number) => unknown };
    WHITE: unknown;
    fromCssColorString: (value: string) => unknown;
  };
  LabelStyle: { FILL_AND_OUTLINE: unknown };
  VerticalOrigin: { BOTTOM: unknown };
  NearFarScalar: new (near: number, nearValue: number, far: number, farValue: number) => unknown;
  HeadingPitchRange: new (heading: number, pitch: number, range: number) => unknown;
  createWorldTerrainAsync: () => Promise<unknown>;
  createOsmBuildingsAsync: () => Promise<unknown>;
};

declare global {
  interface Window {
    Cesium?: CesiumType;
  }
}

const CESIUM_JS_URL = 'https://unpkg.com/cesium@1.122.0/Build/Cesium/Cesium.js';
const CESIUM_CSS_URL = 'https://unpkg.com/cesium@1.122.0/Build/Cesium/Widgets/widgets.css';

async function loadCesium(): Promise<CesiumType> {
  if (window.Cesium) {
    return window.Cesium;
  }

  if (!document.querySelector('link[data-cesium-css="true"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = CESIUM_CSS_URL;
    link.dataset.cesiumCss = 'true';
    document.head.appendChild(link);
  }

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[data-cesium-js="true"]') as HTMLScriptElement | null;
    if (existing) {
      if (window.Cesium) {
        resolve();
      } else {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load Cesium script')), { once: true });
      }
      return;
    }

    const script = document.createElement('script');
    script.src = CESIUM_JS_URL;
    script.async = true;
    script.dataset.cesiumJs = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Cesium script'));
    document.body.appendChild(script);
  });

  if (!window.Cesium) {
    throw new Error('Cesium was not initialized');
  }

  return window.Cesium;
}

async function fetchListingsWithFallback(rawBase: string | undefined): Promise<RawProperty[]> {
  const normalized = (rawBase ?? '').trim().replace(/\/$/, '');
  const candidates = [normalized, 'http://localhost:4000/api', '/api']
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i);

  let lastError: Error | null = null;

  for (const base of candidates) {
    try {
      const res = await fetch(`${base}/properties/search/hybrid?limit=1000`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${base}`);
      }
      return (await res.json()) as RawProperty[];
    } catch (e) {
      lastError = e instanceof Error ? e : new Error('Unknown fetch error');
    }
  }

  throw lastError ?? new Error('Failed to fetch listings from all backend endpoints');
}

function parseCoordinates(value: unknown): { lat: number; lng: number } | null {
  if (!value) {
    return null;
  }

  if (typeof value === 'string') {
    const wkt = value.match(/POINT\s*\(([-\d.]+)\s+([-\d.]+)\)/i);
    if (wkt) {
      return { lng: Number(wkt[1]), lat: Number(wkt[2]) };
    }
    return null;
  }

  if (Array.isArray(value) && value.length >= 2) {
    const lng = Number(value[0]);
    const lat = Number(value[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { lat, lng };
    }
  }

  if (typeof value === 'object' && value !== null) {
    const obj = value as Record<string, unknown>;

    if (typeof obj.lat === 'number' && typeof obj.lng === 'number') {
      return { lat: obj.lat, lng: obj.lng };
    }

    if (typeof obj.y === 'number' && typeof obj.x === 'number') {
      return { lat: obj.y, lng: obj.x };
    }

    if (Array.isArray(obj.coordinates) && obj.coordinates.length >= 2) {
      const lng = Number(obj.coordinates[0]);
      const lat = Number(obj.coordinates[1]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }
  }

  return null;
}

export default function GlobeClient() {
  const viewerRef = useRef<CesiumViewer | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const entitiesByIdRef = useRef<Map<string, CesiumEntity>>(new Map());
  const [listings, setListings] = useState<GlobeListing[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewerReady, setViewerReady] = useState(false);

  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_BACKEND_URL;

    fetchListingsWithFallback(base)
      .then((rows) => {
        const withCoords = rows
          .map((row) => {
            const parsed = parseCoordinates(row.coordinates) ??
              (Number.isFinite(row.lat) && Number.isFinite(row.lng)
                ? { lat: Number(row.lat), lng: Number(row.lng) }
                : null);

            if (!parsed) {
              return null;
            }

            return {
              id: row.id,
              title: row.title,
              price: row.price,
              bhk: row.bhk,
              areaSqft: typeof row.areaSqft === 'number' ? row.areaSqft : null,
              city: row.city ?? null,
              locality: row.locality ?? null,
              lat: parsed.lat,
              lng: parsed.lng,
              country: row.city ?? 'Unknown',
            } satisfies GlobeListing;
          })
          .filter((item): item is GlobeListing => item !== null);

        setListings(withCoords);
        setSelectedId(withCoords[0]?.id ?? null);
      })
      .catch((e: unknown) => {
        setError(
          e instanceof Error
            ? `Failed to load listings: ${e.message}`
            : 'Failed to load listings for the globe view',
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!mapRef.current) {
      return;
    }

    let active = true;

    const setup = async () => {
      try {
        const Cesium = await loadCesium();
        if (!active || !mapRef.current) {
          return;
        }

        const ionToken = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN ?? '';
        if (ionToken) {
          Cesium.Ion.defaultAccessToken = ionToken;
        }

        const terrainProvider = ionToken
          ? await Cesium.createWorldTerrainAsync()
          : new Cesium.EllipsoidTerrainProvider();

        const viewer = new Cesium.Viewer(mapRef.current, {
          terrainProvider,
          animation: false,
          timeline: false,
          infoBox: false,
          selectionIndicator: true,
          geocoder: true,
          sceneModePicker: true,
          navigationHelpButton: false,
          homeButton: true,
          baseLayerPicker: true,
          shouldAnimate: true,
        });

        viewer.scene.globe.depthTestAgainstTerrain = true;

        if (ionToken) {
          try {
            const buildings = await Cesium.createOsmBuildingsAsync();
            viewer.scene.primitives.add(buildings);
          } catch {
            // OSM buildings are optional.
          }
        }

        viewer.selectedEntityChanged.addEventListener((entity) => {
          if (!entity) {
            return;
          }
          setSelectedId(entity.id);
        });

        viewerRef.current = viewer;
        setViewerReady(true);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to initialize Earth viewer');
      }
    };

    setup();

    return () => {
      active = false;
      if (viewerRef.current) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
      entitiesByIdRef.current.clear();
      setViewerReady(false);
    };
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !viewerReady) {
      return;
    }

    entitiesByIdRef.current.clear();

    for (const item of listings) {
      const entity = viewer.entities.add({
        id: item.id,
        position: (window.Cesium as CesiumType).Cartesian3.fromDegrees(item.lng, item.lat, 10),
        point: {
          pixelSize: 10,
          color: (window.Cesium as CesiumType).Color.CYAN.withAlpha(0.95),
          outlineColor: (window.Cesium as CesiumType).Color.WHITE,
          outlineWidth: 2,
        },
        label: {
          text: `${item.bhk}BHK`,
          fillColor: (window.Cesium as CesiumType).Color.fromCssColorString('#dafeff'),
          outlineColor: (window.Cesium as CesiumType).Color.fromCssColorString('#08222f'),
          outlineWidth: 3,
          style: (window.Cesium as CesiumType).LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: (window.Cesium as CesiumType).VerticalOrigin.BOTTOM,
          pixelOffset: new (window.Cesium as CesiumType).Cartesian2(0, -18),
          scaleByDistance: new (window.Cesium as CesiumType).NearFarScalar(2.0e5, 1.0, 1.4e7, 0.55),
        },
      });

      entitiesByIdRef.current.set(item.id, entity);
    }

    if (viewer.entities.values.length > 0) {
      viewer
        .flyTo(viewer.entities, {
          duration: 1.8,
          offset: new (window.Cesium as CesiumType).HeadingPitchRange(0, -1.15, 23000000),
        })
        .catch(() => undefined);
    }
  }, [listings, viewerReady]);

  useEffect(() => {
    if (!selectedId || !viewerRef.current) {
      return;
    }

    const entity = entitiesByIdRef.current.get(selectedId);
    if (!entity) {
      return;
    }

    viewerRef.current.selectedEntity = entity;
    viewerRef.current
      .flyTo(entity, {
        duration: 1.2,
      })
      .catch(() => undefined);
  }, [selectedId]);

  const selected = useMemo(
    () => listings.find((item) => item.id === selectedId) ?? null,
    [listings, selectedId],
  );

  const sortedListings = useMemo(
    () => [...listings].sort((a, b) => a.country.localeCompare(b.country) || a.title.localeCompare(b.title)),
    [listings],
  );

  const focusListing = (item: GlobeListing): void => {
    setSelectedId(item.id);
  };

  const hasIonToken = Boolean(process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN);

  return (
    <div className="space-y-5 fade-rise">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl" style={{ fontFamily: 'var(--font-heading)' }}>
          Earth 3D Listings
        </h1>
        <p className="luxe-subtitle max-w-3xl">
          Cesium Earth view with real terrain mode, optional 3D buildings, and listing markers at exact coordinates.
          Click any listed property to fly to that location.
        </p>
        {!hasIonToken ? (
          <p className="text-xs text-cyan-100/80">
            Add NEXT_PUBLIC_CESIUM_ION_TOKEN in your frontend env for high-detail terrain and OSM buildings.
          </p>
        ) : null}
      </div>

      {error ? <div className="luxe-surface p-4 text-sm text-rose-200">{error}</div> : null}

      <div className="grid gap-4 lg:grid-cols-[2fr,1fr]">
        <section className="luxe-surface relative h-[62vh] min-h-[440px] overflow-hidden p-2">
          {loading ? <div className="grid h-full place-items-center text-sm text-slate-300">Loading globe...</div> : null}

          <div ref={mapRef} className="h-full w-full overflow-hidden rounded-xl" />
        </section>

        <aside className="luxe-surface h-[62vh] min-h-[440px] overflow-hidden p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl" style={{ fontFamily: 'var(--font-heading)' }}>
              Plotted Listings
            </h2>
            <span className="text-xs text-slate-300/85">{listings.length} plotted</span>
          </div>

          {selected ? (
            <div className="mb-3 rounded-xl border border-cyan-100/30 bg-cyan-100/10 p-3 text-xs text-cyan-50">
              <div className="font-semibold">{selected.title}</div>
              <div className="mt-1 text-cyan-50/90">
                {selected.country} · {[selected.locality, selected.city].filter(Boolean).join(', ')}
              </div>
              <div className="mt-1 text-cyan-50/90">
                ₹{Number(selected.price).toLocaleString()} · {selected.bhk} BHK
                {selected.areaSqft ? ` · ${selected.areaSqft.toLocaleString()} sqft` : ''}
              </div>
              <div className="mt-1 text-cyan-50/80">
                {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}
              </div>
              <Link href={`/property/${selected.id}`} className="mt-2 inline-block text-cyan-100 underline underline-offset-2">
                Open property page
              </Link>
            </div>
          ) : null}

          <div className="h-[calc(100%-82px)] space-y-2 overflow-auto pr-1">
            {sortedListings.map((item) => (
              <button
                key={item.id}
                onClick={() => focusListing(item)}
                className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition ${
                  selectedId === item.id
                    ? 'border-cyan-100/70 bg-cyan-100/15 text-cyan-50'
                    : 'border-slate-200/20 bg-slate-950/35 text-slate-200 hover:border-cyan-100/45'
                }`}
              >
                <div className="line-clamp-1 font-semibold">{item.title}</div>
                <div className="mt-0.5 line-clamp-1 text-[11px] opacity-90">
                  {item.country} · {[item.locality, item.city].filter(Boolean).join(', ')}
                </div>
                <div className="mt-0.5 text-[11px] opacity-90">
                  ₹{Number(item.price).toLocaleString()} · {item.bhk} BHK
                  {item.areaSqft ? ` · ${item.areaSqft.toLocaleString()} sqft` : ''}
                </div>
                <div className="mt-0.5 text-[10px] opacity-80">
                  {item.lat.toFixed(3)}, {item.lng.toFixed(3)}
                </div>
              </button>
            ))}
            {!loading && sortedListings.length === 0 ? (
              <p className="text-sm text-slate-300/85">No coordinates found for current listings.</p>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
