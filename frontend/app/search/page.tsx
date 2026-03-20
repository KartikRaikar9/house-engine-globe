import axios from 'axios';
import Link from 'next/link';
import { getServerBackendBaseUrl } from '../lib/backend-url';

type SearchParams = {
  q?: string;
  min_price?: string;
  max_price?: string;
  min_bhk?: string;
  max_bhk?: string;
  lat?: string;
  lng?: string;
  radius_km?: string;
};

type Property = {
  id: string;
  title: string;
  description: string;
  price: string;
  bhk: number;
  city: string | null;
  locality: string | null;
  imageUrls?: string[] | null;
};

async function fetchProperties(searchParams: SearchParams): Promise<Property[]> {
  try {
    const backendBase = getServerBackendBaseUrl();
    const response = await axios.get<Property[]>(`${backendBase}/properties/search/hybrid`, {
      params: searchParams,
    });
    return response.data;
  } catch {
    // Avoid SSR hard-failing the whole page when backend is temporarily unavailable.
    return [];
  }
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const properties = await fetchProperties(searchParams);

  return (
    <div className="grid gap-6 md:grid-cols-[1fr,2fr] fade-rise">
      <section className="luxe-surface h-fit space-y-4 p-5 sm:p-6">
        <h1 className="text-2xl" style={{ fontFamily: 'var(--font-heading)' }}>Filters</h1>
        <form className="space-y-3" action="/search" method="get">
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">Keyword</label>
            <input
              name="q"
              defaultValue={searchParams.q}
              className="luxe-input"
              placeholder="Park view, quiet neighbourhood..."
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="block text-xs text-slate-300">Min price</label>
              <input
                name="min_price"
                defaultValue={searchParams.min_price}
                type="number"
                className="luxe-input"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs text-slate-300">Max price</label>
              <input
                name="max_price"
                defaultValue={searchParams.max_price}
                type="number"
                className="luxe-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="block text-xs text-slate-300">Min BHK</label>
              <input
                name="min_bhk"
                defaultValue={searchParams.min_bhk}
                type="number"
                className="luxe-input"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs text-slate-300">Max BHK</label>
              <input
                name="max_bhk"
                defaultValue={searchParams.max_bhk}
                type="number"
                className="luxe-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="block text-xs text-slate-300">Lat</label>
              <input
                name="lat"
                defaultValue={searchParams.lat}
                type="number"
                step="0.000001"
                className="luxe-input"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs text-slate-300">Lng</label>
              <input
                name="lng"
                defaultValue={searchParams.lng}
                type="number"
                step="0.000001"
                className="luxe-input"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs text-slate-300">Radius (km)</label>
              <input
                name="radius_km"
                defaultValue={searchParams.radius_km}
                type="number"
                step="0.1"
                className="luxe-input"
              />
            </div>
          </div>
          <button
            type="submit"
            className="luxe-btn-primary w-full"
          >
            Apply filters
          </button>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl" style={{ fontFamily: 'var(--font-heading)' }}>Results</h2>
          <p className="text-xs text-slate-300/80">
            {properties.length} properties
          </p>
        </div>
        <div className="space-y-3">
          {properties.map((p) => (
            <Link
              key={p.id}
              href={`/property/${p.id}`}
              className="luxe-surface block px-4 py-3 transition hover:border-cyan-100/70 hover:-translate-y-[1px]"
            >
              {p.imageUrls?.[0] ? (
                <div className="listing-media mb-3 h-40">
                  <img
                    src={p.imageUrls[0]}
                    alt={p.title}
                    loading="lazy"
                  />
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-medium">{p.title}</h3>
                <div className="text-sm font-semibold text-cyan-100">
                  ₹{Number(p.price).toLocaleString()}
                </div>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-slate-200/75">
                {p.description}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-300/75">
                <span>{p.bhk} BHK</span>
                <span>
                  {[p.locality, p.city].filter(Boolean).join(', ')}
                </span>
              </div>
            </Link>
          ))}
          {properties.length === 0 && (
            <p className="luxe-surface p-4 text-sm text-slate-300/85">
              No properties found. Try widening your filters.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

