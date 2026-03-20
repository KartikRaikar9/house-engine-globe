import axios from 'axios';
import Link from 'next/link';
import { getServerBackendBaseUrl } from '../../lib/backend-url';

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

async function fetchProperty(id: string): Promise<Property> {
  const backendBase = getServerBackendBaseUrl();
  const res = await axios.get<Property>(`${backendBase}/properties/${id}`);
  return res.data;
}

async function fetchSimilar(id: string): Promise<Property[]> {
  const backendBase = getServerBackendBaseUrl();
  const res = await axios.get<Property[]>(`${backendBase}/properties/${id}/similar`);
  return res.data;
}

export default async function PropertyPage({ params }: { params: { id: string } }) {
  const [property, similar] = await Promise.all([
    fetchProperty(params.id).catch(() => null),
    fetchSimilar(params.id).catch(() => []),
  ]);

  if (!property) {
    return (
      <div className="luxe-surface p-5 sm:p-6">
        <h1 className="text-2xl" style={{ fontFamily: 'var(--font-heading)' }}>Property unavailable</h1>
        <p className="mt-2 text-sm text-slate-300/85">
          We could not load this property right now. Please refresh in a moment.
        </p>
        <Link href="/search" className="mt-4 inline-block text-xs text-cyan-100 underline underline-offset-2">
          Back to search
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 fade-rise">
      <section className="luxe-surface space-y-3 p-5 sm:p-6">
        <Link href="/search" className="text-xs text-slate-300/80 hover:text-cyan-100">
          ← Back to search
        </Link>
        {property.imageUrls?.[0] ? (
          <div className="space-y-2">
            <div className="listing-media h-72">
              <img
                src={property.imageUrls[0]}
                alt={property.title}
              />
            </div>
            {property.imageUrls.length > 1 ? (
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {property.imageUrls.slice(1, 5).map((url, idx) => (
                  <div key={`${property.id}-img-${idx}`} className="listing-thumb h-24">
                    <img
                      src={url}
                      alt={`${property.title} view ${idx + 2}`}
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        <h1 className="text-3xl" style={{ fontFamily: 'var(--font-heading)' }}>{property.title}</h1>
        <div className="flex flex-wrap items-center gap-4 text-sm text-slate-200/85">
          <span className="rounded-full border border-cyan-100/35 bg-cyan-100/10 px-3 py-1 font-semibold text-cyan-100">
            ₹{Number(property.price).toLocaleString()}
          </span>
          <span>{property.bhk} BHK</span>
          <span>
            {[property.locality, property.city].filter(Boolean).join(', ')}
          </span>
        </div>
        <p className="mt-4 whitespace-pre-wrap text-sm text-slate-200/85">
          {property.description}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl" style={{ fontFamily: 'var(--font-heading)' }}>Similar properties</h2>
        <div className="space-y-3">
          {similar.map((p) => (
            <Link
              key={p.id}
              href={`/property/${p.id}`}
              className="luxe-surface block px-4 py-3 transition hover:border-cyan-100/70"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-medium">{p.title}</h3>
                <div className="text-sm font-semibold text-cyan-100">
                  ₹{Number(p.price).toLocaleString()}
                </div>
              </div>
              <div className="mt-1 text-xs text-slate-200/75">
                {p.bhk} BHK · {[p.locality, p.city].filter(Boolean).join(', ')}
              </div>
            </Link>
          ))}
          {similar.length === 0 && (
            <p className="luxe-surface p-4 text-sm text-slate-300/85">
              No similar properties found yet.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

