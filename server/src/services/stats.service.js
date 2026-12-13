const Incident = require("../models/Incident");
const { SEVERITIES, STATUSES } = require("../config/constants");

const DAY_MS = 24 * 60 * 60 * 1000;

const toCounts = (rows, keys) =>
  Object.fromEntries(keys.map((key) => [key, rows.find((r) => r._id === key)?.count || 0]));

// "YYYY-MM-DD" for a date in the given time zone
const dayKey = (date, timeZone) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

async function summary({ days, tz }) {
  const since = new Date(Date.now() - days * DAY_MS);

  const [result] = await Incident.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        bySeverity: [{ $group: { _id: "$severity", count: { $sum: 1 } } }],
        openBySeverity: [
          { $match: { status: { $ne: "Resolved" } } },
          { $group: { _id: "$severity", count: { $sum: 1 } } },
        ],
        createdPerDay: [
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: tz } }, count: { $sum: 1 } } },
        ],
        resolvedPerDay: [
          { $match: { status: "Resolved", resolvedAt: { $gte: since } } },
          { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$resolvedAt", timezone: tz } }, count: { $sum: 1 } } },
        ],
        mtta: [
          { $match: { acknowledgedAt: { $gte: since } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ["$acknowledgedAt", "$createdAt"] } }, count: { $sum: 1 } } },
        ],
        mttr: [
          { $match: { status: "Resolved", resolvedAt: { $gte: since } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ["$resolvedAt", "$createdAt"] } }, count: { $sum: 1 } } },
        ],
        recentActivity: [
          { $unwind: "$activity" },
          { $sort: { "activity.at": -1 } },
          { $limit: 8 },
          { $lookup: { from: "users", localField: "activity.actor", foreignField: "_id", as: "actor" } },
          {
            $project: {
              _id: 0,
              incidentId: "$_id",
              number: 1,
              title: 1,
              activity: 1,
              actorName: { $ifNull: [{ $first: "$actor.name" }, "Unknown"] },
            },
          },
        ],
      },
    },
  ]);

  const byStatus = toCounts(result.byStatus, STATUSES);
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const openBySeverity = toCounts(result.openBySeverity, SEVERITIES);

  // Fill in days with no incidents so the chart has a continuous x-axis
  const created = Object.fromEntries(result.createdPerDay.map((r) => [r._id, r.count]));
  const resolved = Object.fromEntries(result.resolvedPerDay.map((r) => [r._id, r.count]));
  const trendDays = Math.min(days, 30);
  const trend = [];
  for (let i = trendDays - 1; i >= 0; i -= 1) {
    const key = dayKey(new Date(Date.now() - i * DAY_MS), tz);
    trend.push({ date: key, created: created[key] || 0, resolved: resolved[key] || 0 });
  }

  return {
    total,
    byStatus,
    bySeverity: toCounts(result.bySeverity, SEVERITIES),
    openBySeverity,
    criticalOpen: openBySeverity.Critical,
    mttaMs: result.mtta[0]?.avgMs ?? null,
    mttrMs: result.mttr[0]?.avgMs ?? null,
    resolvedInPeriod: result.mttr[0]?.count || 0,
    periodDays: days,
    trend,
    recentActivity: result.recentActivity.map((r) => ({
      incidentId: r.incidentId,
      code: r.number ? `INC-${String(r.number).padStart(4, "0")}` : null,
      title: r.title,
      type: r.activity.type,
      from: r.activity.from,
      to: r.activity.to,
      message: r.activity.message,
      at: r.activity.at,
      actorName: r.actorName,
    })),
  };
}

module.exports = { summary };
