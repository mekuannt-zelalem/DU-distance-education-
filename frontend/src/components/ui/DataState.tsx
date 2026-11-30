import { AlertTriangle, RefreshCw } from "lucide-react";

/** Placeholder rows shown while a table module is loading. */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return <div className="table-scroll" aria-hidden="true">
    {Array.from({ length: rows }).map((_, index) => (
      <div className="skeleton skeleton-row" key={index} style={{ opacity: 1 - index * 0.12 }} />
    ))}
  </div>;
}

/** Placeholder cards shown while a card-grid module is loading. */
export function CardSkeleton({ count = 6 }: { count?: number }) {
  return <div className="card-pad" aria-hidden="true">
    <div className="person-grid">
      {Array.from({ length: count }).map((_, index) => <div className="skeleton skeleton-card" key={index} />)}
    </div>
  </div>;
}

/** Inline status used by card modules while fetching. */
export function DataLoading({ label = "Loading…" }: { label?: string }) {
  return <div className="data-state" role="status" aria-live="polite">
    <span className="inline-spinner" aria-hidden="true" />
    <span>{label}</span>
  </div>;
}

/** Friendly error state with a retry affordance. */
export function DataError({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return <div className="data-state" role="alert">
    <AlertTriangle size={22} aria-hidden="true" />
    <strong>We couldn’t load this data</strong>
    <p>{message ?? "Something went wrong while talking to the server. Please try again."}</p>
    <button className="secondary-btn" onClick={onRetry}><RefreshCw size={15} /> Retry</button>
  </div>;
}
