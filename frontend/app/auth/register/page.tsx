export default function RegisterPage() {
  return (
    <div className="mx-auto mt-10 max-w-sm space-y-6 fade-rise">
      <div>
        <h1 className="mb-1 text-3xl" style={{ fontFamily: 'var(--font-heading)' }}>Create account</h1>
        <p className="text-sm text-slate-300/80">
          Save favourites and manage your listings.
        </p>
      </div>
      <form className="luxe-surface space-y-4 p-5 sm:p-6">
        <div className="space-y-1">
          <label className="block text-xs text-slate-300">Name</label>
          <input
            type="text"
            className="luxe-input"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs text-slate-300">Email</label>
          <input
            type="email"
            className="luxe-input"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs text-slate-300">Password</label>
          <input
            type="password"
            className="luxe-input"
          />
        </div>
        <button
          type="submit"
          className="luxe-btn-primary w-full"
        >
          Create account
        </button>
      </form>
    </div>
  );
}

