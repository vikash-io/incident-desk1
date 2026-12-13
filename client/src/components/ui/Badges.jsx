import { ROLE_LABELS } from "../../utils/constants";

const slug = (value) => String(value).toLowerCase();

export function SeverityBadge({ severity }) {
  return (
    <span className={`badge sev-${slug(severity)}`}>
      <span className="badge-dot" aria-hidden="true" />
      {severity}
    </span>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge status-${slug(status)}`}>{status}</span>;
}

export function RoleBadge({ role }) {
  return <span className={`badge role-${role}`}>{ROLE_LABELS[role] || role}</span>;
}

export function Avatar({ name, size = 28 }) {
  const initials = (name || "?")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {initials}
    </span>
  );
}
