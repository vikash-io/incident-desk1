const { COORDINATOR_ROLES, WORKER_ROLES, ROLES } = require("../config/constants");

/**
 * Incident lifecycle (state machine):
 *
 *   Open -> Acknowledged -> Investigating -> Resolved
 *     ^                                          |
 *     +------------- reopen (needs reason) ------+
 */
const TRANSITIONS = Object.freeze({
  Open: ["Acknowledged"],
  Acknowledged: ["Investigating"],
  Investigating: ["Resolved"],
  Resolved: ["Open"],
});

const ACTION_BY_TARGET = Object.freeze({
  Acknowledged: "acknowledge",
  Investigating: "investigate",
  Resolved: "resolve",
  Open: "reopen",
});

function canTransition(from, to) {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

const idEquals = (a, b) => Boolean(a && b) && String(a._id ?? a) === String(b._id ?? b);

/**
 * Is this user allowed to move the incident to `to`? (Ignores whether the move is valid.)
 * - acknowledge: any worker (responder/manager/admin)
 * - investigate/resolve: the assignee, or a manager/admin
 * - reopen: the reporter, the assignee, or a manager/admin
 */
function canUserTransition(user, incident, to) {
  if (!WORKER_ROLES.includes(user.role)) return false; // viewers are read-only
  if (COORDINATOR_ROLES.includes(user.role)) return true;

  const isAssignee = idEquals(incident.assignee, user._id);
  const isReporter = idEquals(incident.reporter, user._id);

  switch (to) {
    case "Acknowledged":
      return true;
    case "Investigating":
    case "Resolved":
      return isAssignee;
    case "Open":
      return isAssignee || isReporter;
    default:
      return false;
  }
}

function canEdit(user, incident) {
  if (incident.status === "Resolved") return false;
  if (COORDINATOR_ROLES.includes(user.role)) return true;
  if (user.role !== ROLES.RESPONDER) return false;
  return idEquals(incident.reporter, user._id) || idEquals(incident.assignee, user._id);
}

/** Actions the UI should offer this user for this incident (the server re-checks every request). */
function allowedActions(user, incident) {
  const actions = [];
  for (const to of TRANSITIONS[incident.status] || []) {
    if (canUserTransition(user, incident, to)) actions.push(ACTION_BY_TARGET[to]);
  }
  if (WORKER_ROLES.includes(user.role)) actions.push("note");
  if (canEdit(user, incident)) actions.push("edit");
  if (COORDINATOR_ROLES.includes(user.role) && incident.status !== "Resolved") actions.push("assign");
  if (user.role === ROLES.ADMIN) actions.push("delete");
  return actions;
}

module.exports = {
  TRANSITIONS,
  canTransition,
  canUserTransition,
  canEdit,
  allowedActions,
  idEquals,
};
