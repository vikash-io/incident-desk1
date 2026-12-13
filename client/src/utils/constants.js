export const SEVERITIES = ["Low", "Medium", "High", "Critical"];
export const STATUSES = ["Open", "Acknowledged", "Investigating", "Resolved"];
export const CATEGORIES = ["Infrastructure", "Security", "Software", "Network", "Hardware", "Database", "Other"];

export const ROLES = ["admin", "manager", "responder", "viewer"];
export const ROLE_LABELS = {
  admin: "Administrator",
  manager: "Incident Manager",
  responder: "Responder",
  viewer: "Viewer",
};

// Mirrors the server rules (the server always re-checks)
export const canCreateIncidents = (user) => ["admin", "manager", "responder"].includes(user?.role);
export const canViewUsers = (user) => ["admin", "manager"].includes(user?.role);
export const isAdmin = (user) => user?.role === "admin";

export const incidentCode = (incident) => incident.code || `#${String(incident._id).slice(-6).toUpperCase()}`;
