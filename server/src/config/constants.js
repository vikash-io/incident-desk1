const ROLES = Object.freeze({
  ADMIN: "admin",
  MANAGER: "manager",
  RESPONDER: "responder",
  VIEWER: "viewer",
});

const ROLE_LIST = Object.values(ROLES);

// Roles that can be assigned incidents and work on them
const WORKER_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.RESPONDER];
// Roles that can coordinate any incident (assign, move any incident forward, edit any)
const COORDINATOR_ROLES = [ROLES.ADMIN, ROLES.MANAGER];

const SEVERITIES = ["Low", "Medium", "High", "Critical"];
const STATUSES = ["Open", "Acknowledged", "Investigating", "Resolved"];
// Matches the categories the original UI offered, plus Database and Other
const CATEGORIES = ["Infrastructure", "Security", "Software", "Network", "Hardware", "Database", "Other"];

module.exports = {
  ROLES,
  ROLE_LIST,
  WORKER_ROLES,
  COORDINATOR_ROLES,
  SEVERITIES,
  STATUSES,
  CATEGORIES,
};
