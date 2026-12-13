import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../context/contexts";
import Field from "../components/ui/Field";

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand auth-brand">
          <span className="brand-mark" aria-hidden="true">
            <ShieldAlert size={20} />
          </span>
          <span className="brand-name">IncidentDesk</span>
        </div>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
        <p className="auth-footer muted">{footer}</p>
      </div>
      <p className="auth-tagline muted">Report, track and resolve production incidents — with a workflow your team can trust.</p>
    </div>
  );
}

function useAuthForm(initial, submit) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const bind = (name) => ({
    name,
    value: values[name],
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setErrors((errs) => ({ ...errs, [name]: undefined }));
    },
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      await submit(values);
    } catch (err) {
      const fieldErrors = err.fieldErrors || {};
      setErrors(fieldErrors);
      // Field problems are shown next to the inputs; only show a banner for other errors
      setFormError(Object.keys(fieldErrors).length ? "" : err.message);
      setBusy(false);
    }
  };

  return { bind, errors, formError, busy, onSubmit };
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const form = useAuthForm({ email: "", password: "" }, async (values) => {
    await login(values);
    navigate(location.state?.from || "/", { replace: true });
  });

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to manage incidents."
      footer={
        <>
          New to IncidentDesk? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <form onSubmit={form.onSubmit} className="form" noValidate>
        {form.formError && <div className="alert alert-error" role="alert">{form.formError}</div>}
        <Field label="Email" error={form.errors.email} required>
          {(p) => <input {...p} {...form.bind("email")} type="email" autoComplete="email" />}
        </Field>
        <Field label="Password" error={form.errors.password} required>
          {(p) => <input {...p} {...form.bind("password")} type="password" autoComplete="current-password" />}
        </Field>
        <button className="btn btn-primary btn-block" disabled={form.busy}>
          {form.busy ? "Logging in…" : "Log in"}
        </button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const form = useAuthForm({ name: "", email: "", password: "" }, async (values) => {
    await register(values);
    navigate("/", { replace: true });
  });

  return (
    <AuthShell
      title="Create your account"
      subtitle="New accounts join as Responders. An administrator can change your role."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form onSubmit={form.onSubmit} className="form" noValidate>
        {form.formError && <div className="alert alert-error" role="alert">{form.formError}</div>}
        <Field label="Full name" error={form.errors.name} required>
          {(p) => <input {...p} {...form.bind("name")} autoComplete="name" minLength={2} />}
        </Field>
        <Field label="Email" error={form.errors.email} required>
          {(p) => <input {...p} {...form.bind("email")} type="email" autoComplete="email" />}
        </Field>
        <Field label="Password" error={form.errors.password} hint="At least 8 characters" required>
          {(p) => <input {...p} {...form.bind("password")} type="password" autoComplete="new-password" minLength={8} />}
        </Field>
        <button className="btn btn-primary btn-block" disabled={form.busy}>
          {form.busy ? "Creating account…" : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
}
