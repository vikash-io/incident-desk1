import { formatShortDate } from "../../utils/format";
import { SEVERITIES } from "../../utils/constants";

/** Grouped bar chart of incidents created vs resolved per day (plain SVG, no chart library). */
export function TrendChart({ trend }) {
  const width = 640;
  const height = 200;
  const pad = { top: 12, right: 8, bottom: 26, left: 28 };
  const max = Math.max(1, ...trend.flatMap((d) => [d.created, d.resolved]));
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max];
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const slot = plotW / trend.length;
  const barW = Math.max(3, Math.min(10, slot / 2 - 2));
  const y = (v) => pad.top + plotH - (v / max) * plotH;
  const labelEvery = Math.ceil(trend.length / 7);

  const totalCreated = trend.reduce((a, d) => a + d.created, 0);
  const totalResolved = trend.reduce((a, d) => a + d.resolved, 0);

  return (
    <figure className="chart">
      <div className="chart-legend">
        <span className="legend-item">
          <span className="legend-swatch swatch-created" /> Reported ({totalCreated})
        </span>
        <span className="legend-item">
          <span className="legend-swatch swatch-resolved" /> Resolved ({totalResolved})
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Incidents over the last ${trend.length} days: ${totalCreated} reported, ${totalResolved} resolved`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" className="chart-axis">
              {t}
            </text>
          </g>
        ))}
        {trend.map((d, i) => {
          const cx = pad.left + slot * i + slot / 2;
          return (
            <g key={d.date}>
              <title>{`${formatShortDate(d.date)}: ${d.created} reported, ${d.resolved} resolved`}</title>
              <rect x={cx - barW - 1} y={y(d.created)} width={barW} height={y(0) - y(d.created)} rx="2" className="bar-created" />
              <rect x={cx + 1} y={y(d.resolved)} width={barW} height={y(0) - y(d.resolved)} rx="2" className="bar-resolved" />
              {i % labelEvery === 0 && (
                <text x={cx} y={height - 6} textAnchor="middle" className="chart-axis">
                  {formatShortDate(d.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/** Horizontal bars: open incidents and all incidents per severity. */
export function SeverityBreakdown({ open, all }) {
  const max = Math.max(1, ...SEVERITIES.map((s) => all[s] || 0));
  return (
    <ul className="severity-bars">
      {[...SEVERITIES].reverse().map((severity) => (
        <li key={severity}>
          <div className="severity-bar-label">
            <span>{severity}</span>
            <span className="muted small">
              {open[severity] || 0} open · {all[severity] || 0} total
            </span>
          </div>
          <div className="severity-track" aria-hidden="true">
            <span className={`severity-fill fill-${severity.toLowerCase()} fill-faded`} style={{ width: `${((all[severity] || 0) / max) * 100}%` }} />
            <span className={`severity-fill fill-${severity.toLowerCase()}`} style={{ width: `${((open[severity] || 0) / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
