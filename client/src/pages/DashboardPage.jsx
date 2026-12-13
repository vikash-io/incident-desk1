import { Link } from "react-router-dom";
import { Activity, AlertOctagon, CheckCircle2, Clock, Eye, Inbox, Search, Siren, Timer } from "lucide-react";
import useApi from "../hooks/useApi";
import { statsApi } from "../api/endpoints";
import { useAuth } from "../context/contexts";
import StatCard from "../components/ui/StatCard";
import { ErrorState, PageLoader } from "../components/ui/States";
import { TrendChart, SeverityBreakdown } from "../components/dashboard/Charts";
import { StatusBadge } from "../components/ui/Badges";
import { formatDuration, formatRelative } from "../utils/format";

const PERIOD_DAYS = 14;

function activityText(item) {
  switch (item.type) {
    case "created":
      return "reported";
    case "status_change":
      return <>moved to <StatusBadge status={item.to} /></>;
    case "note":
      return "commented on";
    case "assignment":
      return "reassigned";
    default:
      return "edited";
  }
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi(() => statsApi.summary(PERIOD_DAYS), "stats");

  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <PageLoader label="Loading dashboard…" />;

  const s = data;
  const open = s.byStatus.Open + s.byStatus.Acknowledged + s.byStatus.Investigating;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Good to see you, {user.name.split(" ")[0]}</h1>
          <p className="muted">
            {open ? `${open} incident${open === 1 ? "" : "s"} need attention.` : "All clear — no active incidents."}
          </p>
        </div>
        <Link to="/incidents" className="btn btn-primary">
          <Search size={16} /> View incidents
        </Link>
      </header>

      <section className="stat-grid" aria-label="Incident counts">
        <StatCard label="Total incidents" value={s.total} icon={Inbox} />
        <StatCard label="Open" value={s.byStatus.Open} icon={Siren} tone="open" />
        <StatCard label="Acknowledged" value={s.byStatus.Acknowledged} icon={Eye} tone="ack" />
        <StatCard label="Investigating" value={s.byStatus.Investigating} icon={Activity} tone="investigating" />
        <StatCard label="Resolved" value={s.byStatus.Resolved} icon={CheckCircle2} tone="resolved" />
        <StatCard
          label="Critical open"
          value={s.criticalOpen}
          icon={AlertOctagon}
          tone={s.criticalOpen ? "critical" : "default"}
          hint={s.criticalOpen ? "Needs immediate action" : "None right now"}
        />
      </section>

      <section className="metric-grid" aria-label="Response metrics">
        <StatCard
          label="Mean time to acknowledge"
          value={formatDuration(s.mttaMs)}
          icon={Clock}
          hint={`Last ${s.periodDays} days`}
        />
        <StatCard
          label="Mean time to resolve"
          value={formatDuration(s.mttrMs)}
          icon={Timer}
          hint={`${s.resolvedInPeriod} resolved in the last ${s.periodDays} days`}
        />
      </section>

      <div className="dashboard-grid">
        <section className="card span-2">
          <header className="card-header">
            <h2>Incident trend</h2>
            <span className="muted small">Last {PERIOD_DAYS} days</span>
          </header>
          <TrendChart trend={s.trend} />
        </section>

        <section className="card">
          <header className="card-header">
            <h2>Severity distribution</h2>
          </header>
          <SeverityBreakdown open={s.openBySeverity} all={s.bySeverity} />
        </section>

        <section className="card span-3">
          <header className="card-header">
            <h2>Recent activity</h2>
            <button className="btn btn-ghost btn-sm" onClick={reload} disabled={loading}>
              {loading ? "Refreshing…" : "Refresh"}
            </button>
          </header>
          {s.recentActivity.length === 0 ? (
            <p className="muted">No activity yet. Report the first incident to get started.</p>
          ) : (
            <ul className="activity-feed">
              {s.recentActivity.map((item, i) => (
                <li key={`${item.incidentId}-${i}`}>
                  <span>
                    <strong>{item.actorName}</strong> {activityText(item)}{" "}
                    <Link to={`/incidents/${item.incidentId}`}>
                      {item.code ? `${item.code} · ` : ""}
                      {item.title}
                    </Link>
                  </span>
                  <time className="muted small" dateTime={item.at}>
                    {formatRelative(item.at)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
