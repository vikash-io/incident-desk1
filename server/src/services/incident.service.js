const mongoose = require("mongoose");
const Incident = require("../models/Incident");
const User = require("../models/User");
const Counter = require("../models/Counter");
const ApiError = require("../utils/ApiError");
const { SEVERITIES, WORKER_ROLES } = require("../config/constants");
const { canTransition, canUserTransition, canEdit, allowedActions } = require("./workflow");

const USER_FIELDS = "name email role";
const POPULATE_SUMMARY = [
  { path: "reporter", select: USER_FIELDS },
  { path: "assignee", select: USER_FIELDS },
];
const POPULATE_FULL = [...POPULATE_SUMMARY, { path: "activity.actor", select: "name role" }];

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  updated: { updatedAt: -1 },
  priority: { severityRank: -1, createdAt: -1 },
};

async function findOrThrow(id) {
  const incident = await Incident.findById(id);
  if (!incident) throw ApiError.notFound("Incident not found");
  return incident;
}

async function withDetails(incident, user) {
  await incident.populate(POPULATE_FULL);
  return { ...incident.toJSON(), allowedActions: allowedActions(user, incident) };
}

async function list(query, user) {
  const { status, severity, category, assignee, q, sort, page, limit } = query;
  const match = {};
  if (status) match.status = status;
  if (severity) match.severity = severity;
  if (category) match.category = category;
  if (assignee === "me") match.assignee = user._id;
  else if (assignee === "unassigned") match.assignee = null;
  else if (assignee) match.assignee = toObjectId(assignee);

  if (q) {
    const numberMatch = q.match(/^INC-?0*(\d+)$/i);
    const regex = new RegExp(escapeRegex(q), "i");
    match.$or = [{ title: regex }, { description: regex }, { category: regex }];
    if (numberMatch) match.$or.push({ number: Number(numberMatch[1]) });
  }

  const [result] = await Incident.aggregate([
    { $match: match },
    { $addFields: { severityRank: { $indexOfArray: [SEVERITIES, "$severity"] } } },
    { $sort: SORTS[sort] },
    {
      $facet: {
        items: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $project: { activity: 0, severityRank: 0 } }],
        total: [{ $count: "n" }],
      },
    },
  ]);

  const docs = result.items.map((doc) => Incident.hydrate(doc));
  await Incident.populate(docs, POPULATE_SUMMARY);
  const total = result.total[0]?.n || 0;

  return {
    items: docs.map((d) => {
      const json = d.toJSON();
      delete json.activity; // hydrate() re-adds the default []; the list view doesn't need it
      return json;
    }),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

async function getById(id, user) {
  return withDetails(await findOrThrow(id), user);
}

async function create(data, user) {
  const number = await Counter.next("incident");
  const incident = await Incident.create({
    ...data,
    number,
    reporter: user._id,
    activity: [{ type: "created", to: "Open", actor: user._id, message: `Reported with ${data.severity} severity` }],
  });
  return withDetails(incident, user);
}

async function update(id, data, user) {
  const incident = await findOrThrow(id);
  if (incident.status === "Resolved") {
    throw ApiError.conflict("Resolved incidents cannot be edited. Reopen it first.", "INCIDENT_RESOLVED");
  }
  if (!canEdit(user, incident)) throw ApiError.forbidden("You cannot edit this incident");

  const changes = Object.entries(data)
    .filter(([key, value]) => incident[key] !== value)
    .map(([key, value]) =>
      key === "description" ? "description" : `${key} from "${incident[key]}" to "${value}"`
    );
  if (!changes.length) return withDetails(incident, user);

  const updated = await Incident.findOneAndUpdate(
    { _id: id, status: { $ne: "Resolved" } },
    {
      $set: data,
      $push: { activity: { type: "update", actor: user._id, message: `Changed ${changes.join(", ")}` } },
    },
    { returnDocument: "after", runValidators: true }
  );
  if (!updated) throw ApiError.conflict("Incident was resolved while you were editing", "STALE_STATE");
  return withDetails(updated, user);
}

async function transition(id, { status: to, note }, user) {
  const incident = await findOrThrow(id);
  const from = incident.status;

  if (!canTransition(from, to)) {
    throw ApiError.conflict(`Cannot move an incident from ${from} to ${to}`, "INVALID_TRANSITION");
  }
  if (!canUserTransition(user, incident, to)) {
    throw ApiError.forbidden("Only the assigned responder or a manager can do this");
  }
  if (to === "Resolved" && (!note || note.length < 10)) {
    throw ApiError.badRequest("Resolution notes are required (at least 10 characters)", [
      { field: "note", message: "Describe how the incident was resolved" },
    ]);
  }
  if (to === "Open" && (!note || note.length < 5)) {
    throw ApiError.badRequest("A reason is required to reopen an incident", [
      { field: "note", message: "Explain why the incident is being reopened" },
    ]);
  }

  const now = new Date();
  const set = { status: to };
  const unset = {};
  if (to === "Acknowledged") {
    if (!incident.assignee) set.assignee = user._id;
    if (!incident.acknowledgedAt) set.acknowledgedAt = now;
  } else if (to === "Resolved") {
    set.resolvedAt = now;
    set.resolutionNotes = note;
  } else if (to === "Open") {
    unset.resolvedAt = 1;
    unset.resolutionNotes = 1;
  }

  const update = {
    $set: set,
    $push: { activity: { type: "status_change", from, to, actor: user._id, message: note || undefined, at: now } },
  };
  if (Object.keys(unset).length) update.$unset = unset;

  // Atomic: only succeeds if the status is still what we checked above. If two people act at
  // the same moment, the second request matches nothing and gets a 409 instead of a double update.
  const updated = await Incident.findOneAndUpdate({ _id: id, status: from }, update, {
    returnDocument: "after",
  });
  if (!updated) {
    throw ApiError.conflict("This incident was just updated by someone else. Refresh and try again.", "STALE_STATE");
  }
  return withDetails(updated, user);
}

async function assign(id, assigneeId, user) {
  const incident = await findOrThrow(id);
  if (incident.status === "Resolved") {
    throw ApiError.conflict("Resolved incidents cannot be reassigned", "INCIDENT_RESOLVED");
  }

  let assignee = null;
  if (assigneeId) {
    assignee = await User.findById(assigneeId);
    if (!assignee || !assignee.isActive) throw ApiError.badRequest("Assignee not found or inactive");
    if (!WORKER_ROLES.includes(assignee.role)) {
      throw ApiError.badRequest("Viewers cannot be assigned incidents");
    }
  }

  const updated = await Incident.findOneAndUpdate(
    { _id: id, status: { $ne: "Resolved" } },
    {
      $set: { assignee: assignee ? assignee._id : null },
      $push: {
        activity: {
          type: "assignment",
          actor: user._id,
          message: assignee ? `Assigned to ${assignee.name}` : "Unassigned",
        },
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw ApiError.conflict("Incident was resolved in the meantime", "STALE_STATE");
  return withDetails(updated, user);
}

async function addNote(id, message, user) {
  const updated = await Incident.findByIdAndUpdate(
    id,
    { $push: { activity: { type: "note", actor: user._id, message } } },
    { returnDocument: "after" }
  );
  if (!updated) throw ApiError.notFound("Incident not found");
  return withDetails(updated, user);
}

async function remove(id) {
  const deleted = await Incident.findByIdAndDelete(id);
  if (!deleted) throw ApiError.notFound("Incident not found");
}

module.exports = { list, getById, create, update, transition, assign, addNote, remove };
