import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";

export function Spinner({ label = "Loading" }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

export function PageLoader({ label = "Loading…" }) {
  return (
    <div className="state-block">
      <Spinner />
      <p className="muted">{label}</p>
    </div>
  );
}

export function EmptyState({ title, message, action, icon: Icon = Inbox }) {
  return (
    <div className="state-block">
      <span className="state-icon">
        <Icon size={22} />
      </span>
      <h3>{title}</h3>
      {message && <p className="muted">{message}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state-block state-error" role="alert">
      <span className="state-icon">
        <AlertTriangle size={22} />
      </span>
      <h3>Something went wrong</h3>
      <p className="muted">{error?.message || "Could not load this data."}</p>
      {onRetry && (
        <button className="btn btn-ghost" onClick={onRetry}>
          <RefreshCw size={16} /> Try again
        </button>
      )}
    </div>
  );
}

export function SkeletonRows({ rows = 5, cols = 6 }) {
  return Array.from({ length: rows }, (_, r) => (
    <tr key={r} className="skeleton-row" aria-hidden="true">
      {Array.from({ length: cols }, (_, c) => (
        <td key={c}>
          <span className="skeleton" />
        </td>
      ))}
    </tr>
  ));
}
