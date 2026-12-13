import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Eye, Pencil, RotateCcw, Search, Trash2 } from "lucide-react";
import useApi from "../hooks/useApi";
import { incidentsApi, usersApi } from "../api/endpoints";
import { useToast } from "../context/contexts";
import { SeverityBadge, StatusBadge, Avatar } from "../components/ui/Badges";
import { ErrorState, PageLoader, EmptyState } from "../components/ui/States";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import IncidentForm from "../components/incidents/IncidentForm";
import TransitionDialog from "../components/incidents/TransitionDialog";
import ActivityTimeline from "../components/incidents/ActivityTimeline";
import { formatDateTime, formatDuration } from "../utils/format";
import { incidentCode } from "../utils/constants";

const STEP_BUTTONS = {
  acknowledge: { status: "Acknowledged", label: "Acknowledge", icon: Eye },
  investigate: { status: "Investigating", label: "Start investigating", icon: Search },
  resolve: { status: "Resolved", label: "Resolve", icon: CheckCircle2, needsNote: true },
  reopen: { status: "Open", label: "Reopen", icon: RotateCcw, needsNote: true },
};

function AssignControl({ incident, onAssign }) {
  const { data: users } = useApi(() => usersApi.list({ assignable: true }), "assignable-users");
  const [busy, setBusy] = useState(false);

  const change = async (e) => {
    setBusy(true);
    try {
      await onAssign(e.target.value || null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <select
      value={incident.assignee?._id || ""}
      onChange={change}
      disabled={busy || !users}
      aria-label="Assign incident"
      className="select-sm"
    >
      <option value="">Unassigned</option>
      {(users || []).map((u) => (
        <option key={u._id} value={u._id}>
          {u.name} ({u.role})
        </option>
      ))}
    </select>
  );
}

function NoteForm({ onAdd }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setBusy(true);
    try {
      if (await onAdd(message.trim())) setMessage("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="note-form" onSubmit={submit}>
      <label htmlFor="note" className="sr-only">
        Add an investigation note
      </label>
      <textarea
        id="note"
        rows={2}
        maxLength={2000}
        placeholder="Add an investigation note…"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      <button className="btn btn-primary btn-sm" disabled={busy || !message.trim()}>
        {busy ? "Adding…" : "Add note"}
      </button>
    </form>
  );
}

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: incident, error, loading, reload, setData } = useApi(
    (signal) => incidentsApi.get(id, { signal }),
    id
  );
  const [dialog, setDialog] = useState(null); // "edit" | "resolve" | "reopen" | "delete"
  const [busyAction, setBusyAction] = useState(null);

  if (error && (!incident || error.status === 404)) {
    if (error.status === 404 || error.status === 400) {
      return (
        <EmptyState
          title="Incident not found"
          message="It may have been deleted, or the link is wrong."
          action={<Link className="btn btn-ghost" to="/incidents">Back to incidents</Link>}
        />
      );
    }
    return <ErrorState error={error} onRetry={reload} />;
  }
  if (loading || !incident) {
    if (!loading && !incident) {
      return <ErrorState error={{ message: "Unable to load incident." }} onRetry={reload} />;
    }
    return <PageLoader label="Loading incident…" />;
  }

  const can = (action) => incident.allowedActions?.includes(action);

  /**
   * Runs an API call that returns the updated incident. Returns true on success.
   * If someone else changed the incident first (409), reloads it so the page shows the latest state.
   * `fromDialog`: rethrow so the open dialog can show the error and stay open.
   */
  const run = async (action, fn, successMessage, { fromDialog = false } = {}) => {
    setBusyAction(action);
    try {
      setData(await fn());
      setDialog(null);
      if (successMessage) toast.success(successMessage);
      return true;
    } catch (err) {
      if (err.code === "STALE_STATE" || err.code === "INVALID_TRANSITION") reload();
      if (fromDialog) throw err;
      toast.error(err.message);
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  const transition = (action, note) => {
    const step = STEP_BUTTONS[action];
    return run(action, () => incidentsApi.transition(incident._id, step.status, note), `Incident ${step.status.toLowerCase()}`, {
      fromDialog: Boolean(note),
    });
  };

  const deleteIncident = async () => {
    try {
      await incidentsApi.remove(incident._id);
      toast.success(`${incidentCode(incident)} deleted`);
      navigate("/incidents", { replace: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const steps = Object.keys(STEP_BUTTONS).filter(can);
  const timeToResolve = incident.resolvedAt
    ? new Date(incident.resolvedAt) - new Date(incident.createdAt)
    : null;

  return (
    <>
      <Link to="/incidents" className="back-link">
        <ArrowLeft size={16} /> All incidents
      </Link>

      {/* Non-blocking: a background reload failed but the incident is still shown */}
      {error && incident && (
        <div className="state-block state-error" role="alert">
          <p className="muted">
            Could not refresh this incident ({error.message}). You are seeing the last loaded version.
          </p>
          <button className="btn btn-ghost" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      <header className="page-header detail-header">
        <div>
          <p className="incident-code">{incidentCode(incident)}</p>
          <h1>{incident.title}</h1>
          <div className="badge-row">
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
            <span className="badge badge-neutral">{incident.category}</span>
          </div>
        </div>
        <div className="action-bar">
          {steps.map((action) => {
            const { label, icon: Icon, needsNote } = STEP_BUTTONS[action];
            return (
              <button
                key={action}
                className={`btn ${action === "reopen" ? "btn-ghost" : "btn-primary"}`}
                disabled={Boolean(busyAction)}
                onClick={() => (needsNote ? setDialog(action) : transition(action))}
              >
                <Icon size={16} /> {busyAction === action ? "Saving…" : label}
              </button>
            );
          })}
          {can("edit") && (
            <button className="btn btn-ghost" onClick={() => setDialog("edit")}>
              <Pencil size={16} /> Edit
            </button>
          )}
          {can("delete") && (
            <button className="btn btn-ghost btn-danger-text" onClick={() => setDialog("delete")} aria-label="Delete incident">
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </header>

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <h2>Description</h2>
            <p className="prewrap">{incident.description}</p>
          </section>

          {incident.status === "Resolved" && incident.resolutionNotes && (
            <section className="card card-success">
              <h2>
                <CheckCircle2 size={18} /> Resolution
              </h2>
              <p className="prewrap">{incident.resolutionNotes}</p>
            </section>
          )}

          <section className="card">
            <header className="card-header">
              <h2>Activity</h2>
              <span className="muted small">{incident.activity?.length || 0} events</span>
            </header>
            {can("note") && (
              <NoteForm onAdd={(message) => run("note", () => incidentsApi.addNote(incident._id, message), "Note added")} />
            )}
            <ActivityTimeline activity={incident.activity} />
          </section>
        </div>

        <aside className="card detail-side" aria-label="Incident details">
          <h2>Details</h2>
          <dl className="details-list">
            <dt>Assignee</dt>
            <dd>
              {can("assign") ? (
                <AssignControl
                  incident={incident}
                  onAssign={(assigneeId) =>
                    run("assign", () => incidentsApi.assign(incident._id, assigneeId), assigneeId ? "Incident assigned" : "Incident unassigned")
                  }
                />
              ) : incident.assignee ? (
                <span className="person">
                  <Avatar name={incident.assignee.name} size={24} /> {incident.assignee.name}
                </span>
              ) : (
                <span className="muted">Unassigned</span>
              )}
            </dd>
            <dt>Reporter</dt>
            <dd>
              {incident.reporter ? (
                <span className="person">
                  <Avatar name={incident.reporter.name} size={24} /> {incident.reporter.name}
                </span>
              ) : (
                <span className="muted">Unknown</span>
              )}
            </dd>
            <dt>Reported</dt>
            <dd>{formatDateTime(incident.createdAt)}</dd>
            <dt>Acknowledged</dt>
            <dd>{formatDateTime(incident.acknowledgedAt)}</dd>
            <dt>Resolved</dt>
            <dd>{formatDateTime(incident.resolvedAt)}</dd>
            {timeToResolve !== null && (
              <>
                <dt>Time to resolve</dt>
                <dd>{formatDuration(timeToResolve)}</dd>
              </>
            )}
            <dt>Last updated</dt>
            <dd>{formatDateTime(incident.updatedAt)}</dd>
          </dl>
        </aside>
      </div>

      {dialog === "edit" && (
        <IncidentForm
          incident={incident}
          onClose={() => setDialog(null)}
          onSubmit={(values) =>
            run("edit", () => incidentsApi.update(incident._id, values), "Incident updated", { fromDialog: true })
          }
        />
      )}
      {(dialog === "resolve" || dialog === "reopen") && (
        <TransitionDialog action={dialog} onClose={() => setDialog(null)} onSubmit={(note) => transition(dialog, note)} />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title="Delete this incident?"
          message={`${incidentCode(incident)} "${incident.title}" and its full activity history will be permanently deleted. This cannot be undone.`}
          confirmLabel="Delete incident"
          danger
          onConfirm={deleteIncident}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
