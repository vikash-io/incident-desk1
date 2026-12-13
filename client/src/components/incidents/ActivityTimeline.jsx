import { ArrowRight, FilePlus2, MessageSquare, Pencil, UserCheck } from "lucide-react";
import { formatDateTime, formatRelative } from "../../utils/format";
import { StatusBadge } from "../ui/Badges";

const ICONS = {
  created: FilePlus2,
  status_change: ArrowRight,
  note: MessageSquare,
  assignment: UserCheck,
  update: Pencil,
};

function describe(entry) {
  switch (entry.type) {
    case "created":
      return "reported this incident";
    case "status_change":
      return (
        <>
          moved it from <StatusBadge status={entry.from} /> to <StatusBadge status={entry.to} />
        </>
      );
    case "note":
      return "added a note";
    case "assignment":
      return entry.message?.startsWith("Assigned to") ? entry.message.replace("Assigned to", "assigned it to") : "unassigned it";
    case "update":
      return "edited the incident";
    default:
      return entry.type;
  }
}

export default function ActivityTimeline({ activity }) {
  if (!activity?.length) return <p className="muted">No activity recorded yet.</p>;

  // Newest first
  const entries = [...activity].reverse();
  return (
    <ol className="timeline">
      {entries.map((entry) => {
        const Icon = ICONS[entry.type] || ArrowRight;
        const showMessage = entry.message && entry.type !== "assignment";
        return (
          <li key={entry._id} className={`timeline-item type-${entry.type}`}>
            <span className="timeline-icon" aria-hidden="true">
              <Icon size={14} />
            </span>
            <div className="timeline-content">
              <p>
                <strong>{entry.actor?.name || "Someone"}</strong> {describe(entry)}
              </p>
              {showMessage && <p className="timeline-message">{entry.message}</p>}
              <time dateTime={entry.at} title={formatDateTime(entry.at)} className="muted small">
                {formatRelative(entry.at)}
              </time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
