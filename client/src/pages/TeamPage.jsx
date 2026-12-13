import { useState } from "react";
import useApi from "../hooks/useApi";
import { usersApi } from "../api/endpoints";
import { useAuth, useToast } from "../context/contexts";
import { ROLES, ROLE_LABELS, isAdmin } from "../utils/constants";
import { Avatar, RoleBadge } from "../components/ui/Badges";
import { ErrorState, SkeletonRows } from "../components/ui/States";
import { formatDateTime } from "../utils/format";

const ROLE_HELP = [
  ["admin", "Everything, including user management and deleting incidents."],
  ["manager", "Assign incidents and move any incident through the workflow."],
  ["responder", "Report incidents, acknowledge them, and work on incidents assigned to them."],
  ["viewer", "Read-only access to incidents and the dashboard."],
];

export default function TeamPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const admin = isAdmin(me);
  const { data: users, error, loading, reload, setData } = useApi(() => usersApi.list(), "users");
  const [savingId, setSavingId] = useState(null);

  const update = async (user, changes) => {
    setSavingId(user._id);
    try {
      const updated = await usersApi.update(user._id, changes);
      setData((list) => list.map((u) => (u._id === updated._id ? updated : u)));
      toast.success(`${updated.name} updated`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Team</h1>
          <p className="muted">{admin ? "Manage roles and access." : "People who can work on incidents."}</p>
        </div>
      </header>

      <section className="card">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col" className="hide-sm">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="hide-md">Joined</th>
                </tr>
              </thead>
              <tbody>
                {loading && !users ? (
                  <SkeletonRows cols={5} />
                ) : (
                  users.map((u) => {
                    const editable = admin && u._id !== me._id;
                    return (
                      <tr key={u._id} className={u.isActive ? "" : "row-disabled"}>
                        <td>
                          <span className="person">
                            <Avatar name={u.name} size={28} /> {u.name}
                            {u._id === me._id && <span className="muted small">(you)</span>}
                          </span>
                        </td>
                        <td className="hide-sm muted">{u.email}</td>
                        <td>
                          {editable ? (
                            <select
                              className="select-sm"
                              value={u.role}
                              disabled={savingId === u._id}
                              onChange={(e) => update(u, { role: e.target.value })}
                              aria-label={`Role for ${u.name}`}
                            >
                              {ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <RoleBadge role={u.role} />
                          )}
                        </td>
                        <td>
                          {editable ? (
                            <button
                              className={`btn btn-sm ${u.isActive ? "btn-ghost" : "btn-primary"}`}
                              disabled={savingId === u._id}
                              onClick={() => update(u, { isActive: !u.isActive })}
                            >
                              {u.isActive ? "Deactivate" : "Activate"}
                            </button>
                          ) : (
                            <span className={u.isActive ? "text-success" : "muted"}>{u.isActive ? "Active" : "Disabled"}</span>
                          )}
                        </td>
                        <td className="hide-md muted">{formatDateTime(u.createdAt)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Roles</h2>
        <dl className="role-help">
          {ROLE_HELP.map(([role, text]) => (
            <div key={role}>
              <dt>
                <RoleBadge role={role} />
              </dt>
              <dd className="muted">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
