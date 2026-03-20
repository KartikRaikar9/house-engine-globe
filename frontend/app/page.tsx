import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="space-y-10 fade-rise">
      <section className="relative mt-4 space-y-5 overflow-hidden rounded-2xl px-1 py-3">
        <div className="hero-wave" />
        <span className="inline-flex items-center rounded-full border border-cyan-100/35 bg-cyan-100/10 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-cyan-100">
          Curated luxury search
        </span>
        <h1 className="luxe-title max-w-3xl" style={{ fontFamily: 'var(--font-heading)' }}>
          Find your next home with geo-aware intelligence.
        </h1>
        <p className="luxe-subtitle max-w-2xl">
          AeroAbode combines geo-spatial search, full-text ranking, and AI-powered
          semantic similarity to surface the most relevant properties for your lifestyle.
        </p>
      </section>

      <section className="luxe-surface p-6 sm:p-8 space-y-5">
        <h2 className="text-xl" style={{ fontFamily: 'var(--font-heading)' }}>Quick search</h2>
        <form
          className="grid gap-3 md:grid-cols-4"
          action="/search"
          method="get"
        >
          <input
            name="q"
            placeholder="Keyword, city, or locality"
            className="luxe-input col-span-2"
          />
          <input
            name="min_price"
            type="number"
            placeholder="Min price"
            className="luxe-input"
          />
          <input
            name="max_price"
            type="number"
            placeholder="Max price"
            className="luxe-input"
          />
          <button
            type="submit"
            className="luxe-btn-primary col-span-2 md:col-span-1"
          >
            Search properties
          </button>
        </form>
      </section>

      <section className="luxe-surface flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl" style={{ fontFamily: 'var(--font-heading)' }}>Explore the engine</h2>
          <p className="text-sm text-slate-300/85">
            Jump directly into the search experience or sign in to save favourites.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/search"
            className="luxe-btn-secondary"
          >
            Open search
          </Link>
          <Link
            href="/globe"
            className="luxe-btn-secondary"
          >
            Open Globe 3D
          </Link>
          <Link
            href="/auth/register"
            className="luxe-btn-primary"
          >
            Create account
          </Link>
        </div>
      </section>
    </div>
  );
}

