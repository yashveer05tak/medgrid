export default function AppLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading page"
      className="animate-pulse space-y-6 motion-reduce:animate-none"
    >
      <span className="sr-only">Loading content...</span>
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <div className="h-7 w-64 rounded bg-[var(--bg-muted)]" />
        <div className="mt-2 h-4 w-80 rounded bg-[var(--bg-muted)]/70" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 rounded-xl border border-[var(--border-subtle)] bg-white p-4"
          >
            <div className="h-3 w-24 rounded bg-[var(--bg-muted)]" />
            <div className="mt-3 h-7 w-32 rounded bg-[var(--bg-muted)]" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-64 rounded-xl border border-[var(--border-subtle)] bg-white lg:col-span-7" />
        <div className="h-64 rounded-xl border border-[var(--border-subtle)] bg-white lg:col-span-5" />
      </div>
    </div>
  );
}
