export default function Loading() {
  return <div className="page-skeleton" role="status" aria-label="Loading page">
    <span className="sr-only">Loading your page…</span>
    <div className="skeleton skeleton-eyebrow" /><div className="skeleton skeleton-title" />
    <div className="stat-grid">{[0, 1, 2].map(i => <div className="skeleton skeleton-stat" key={i} />)}</div>
    <div className="skeleton skeleton-panel" />
  </div>;
}
