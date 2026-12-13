import { useNavigate } from "react-router-dom";
import { SeverityBadge, StatusBadge, Avatar } from "../ui/Badges";
import { SkeletonRows } from "../ui/States";
import { formatRelative } from "../../utils/format";
import { incidentCode } from "../../utils/constants";

export default function IncidentTable({ items, loading }) {
  const navigate = useNavigate();
  const open = (id) => navigate(`/incidents/${id}`);

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Incident</th>
            <th scope="col" className="hide-sm">Severity</th>
            <th scope="col" className="hide-sm">Status</th>
            <th scope="col" className="hide-sm">Category</th>
            <th scope="col" className="hide-sm">Assignee</th>
            <th scope="col" className="hide-md">Reported</th>
          </tr>
        </thead>
        <tbody aria-busy={loading}>
          {loading && !items?.length ? (
            <SkeletonRows cols={6} />
          ) : (
            items.map((incident) => (
              <tr
                key={incident._id}
                className="clickable-row"
                onClick={() => open(incident._id)}
                onKeyDown={(e) => e.key === "Enter" && open(incident._id)}
                tabIndex={0}
                aria-label={`Open incident ${incident.title}`}
              >
                <td>
                  <div className="incident-cell">
                    <span className="incident-code">{incidentCode(incident)}</span>
                    <span className="incident-title">{incident.title}</span>
                    {/* On phones the badge columns are hidden, so show them under the title */}
                    <span className="badge-row show-sm">
                      <SeverityBadge severity={incident.severity} />
                      <StatusBadge status={incident.status} />
                    </span>
                  </div>
                </td>
                <td className="hide-sm">
                  <SeverityBadge severity={incident.severity} />
                </td>
                <td className="hide-sm">
                  <StatusBadge status={incident.status} />
                </td>
                <td className="hide-sm">{incident.category}</td>
                <td className="hide-sm">
                  {incident.assignee ? (
                    <span className="person">
                      <Avatar name={incident.assignee.name} size={24} /> {incident.assignee.name}
                    </span>
                  ) : (
                    <span className="muted">Unassigned</span>
                  )}
                </td>
                <td className="hide-md muted">{formatRelative(incident.createdAt)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
