export default function NewPropertyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 fade-rise">
      <div className="mt-6">
        <h1 className="mb-1 text-3xl" style={{ fontFamily: 'var(--font-heading)' }}>New property</h1>
        <p className="text-sm text-slate-300/80">
          Admin-only: create a new listing with location and images.
        </p>
      </div>
      <form className="luxe-surface space-y-4 p-5 sm:p-6">
        <div className="space-y-1">
          <label className="block text-xs text-slate-300">Title</label>
          <input
            type="text"
            className="luxe-input"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs text-slate-300">Description</label>
          <textarea
            className="luxe-input h-32"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">Price</label>
            <input
              type="number"
              className="luxe-input"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">BHK</label>
            <input
              type="number"
              className="luxe-input"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">Area (sqft)</label>
            <input
              type="number"
              className="luxe-input"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">City</label>
            <input
              type="text"
              className="luxe-input"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">Locality</label>
            <input
              type="text"
              className="luxe-input"
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">Latitude</label>
            <input
              type="number"
              step="0.000001"
              className="luxe-input"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">Longitude</label>
            <input
              type="number"
              step="0.000001"
              className="luxe-input"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">Images</label>
            <input
              type="file"
              multiple
              className="w-full text-xs text-slate-200/80"
            />
          </div>
        </div>
        <button
          type="submit"
          className="luxe-btn-primary"
        >
          Create property
        </button>
      </form>
    </div>
  );
}

