import { useState } from "react";
import { Link } from "react-router-dom";
import { LogOut } from "lucide-react";
import { authApi } from "../api/endpoints";
import { useAuth, useToast } from "../context/contexts";
import Field from "../components/ui/Field";
import { Avatar, RoleBadge } from "../components/ui/Badges";
import { formatDateTime } from "../utils/format";

export function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Name must be at least 2 characters");
      return;
    }
    setBusy(true);
    try {
      updateUser(await authApi.updateProfile({ name: name.trim() }));
      toast.success("Profile updated");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Profile</h1>
          <p className="muted">Your account details.</p>
        </div>
      </header>
      <section className="card profile-card">
        <div className="profile-head">
          <Avatar name={user.name} size={56} />
          <div>
            <h2>{user.name}</h2>
            <p className="muted">{user.email}</p>
            <RoleBadge role={user.role} />
          </div>
        </div>
        <form className="form" onSubmit={save} noValidate>
          <Field label="Display name" error={error} required>
            {(p) => (
              <input
                {...p}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
                maxLength={60}
              />
            )}
          </Field>
          <p className="muted small">Member since {formatDateTime(user.createdAt)}. Roles are managed by administrators.</p>
          <div className="form-actions">
            <button className="btn btn-primary" disabled={busy || name.trim() === user.name}>
              {busy ? "Saving…" : "Save changes"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={logout}>
              <LogOut size={16} /> Log out
            </button>
          </div>
        </form>
      </section>
    </>
  );
}

export function NotFoundPage() {
  return (
    <div className="state-block">
      <h1>Page not found</h1>
      <p className="muted">The page you are looking for does not exist.</p>
      <Link className="btn btn-primary" to="/">
        Go to dashboard
      </Link>
    </div>
  );
}
