import { useState } from "react";
import Modal from "../ui/Modal";
import Field from "../ui/Field";
import { CATEGORIES, SEVERITIES } from "../../utils/constants";

const EMPTY = { title: "", description: "", category: "Infrastructure", severity: "Medium" };

function validate(values) {
  const errors = {};
  if (values.title.trim().length < 3) errors.title = "Title must be at least 3 characters";
  if (values.title.trim().length > 120) errors.title = "Title must be at most 120 characters";
  if (values.description.trim().length < 10) errors.description = "Describe the impact in at least 10 characters";
  return errors;
}

/** Create (no `incident`) or edit (with `incident`) an incident. `onSubmit` returns a promise. */
export default function IncidentForm({ incident, onSubmit, onClose }) {
  const editing = Boolean(incident);
  const [values, setValues] = useState(() =>
    editing
      ? {
          title: incident.title,
          description: incident.description,
          category: CATEGORIES.includes(incident.category) ? incident.category : "Other",
          severity: incident.severity,
        }
      : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const bind = (name) => ({
    value: values[name],
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setErrors((errs) => ({ ...errs, [name]: undefined }));
    },
  });

  const submit = async (e) => {
    e.preventDefault();
    const clientErrors = validate(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setBusy(true);
    setFormError("");
    try {
      await onSubmit({ ...values, title: values.title.trim(), description: values.description.trim() });
    } catch (err) {
      const fieldErrors = err.fieldErrors || {};
      setErrors(fieldErrors);
      // Field problems are shown next to the inputs; only show a banner for other errors
      setFormError(Object.keys(fieldErrors).length ? "" : err.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={editing ? "Edit incident" : "Report an incident"}
      description={editing ? "Changes are recorded in the activity timeline." : "Describe what is broken and how bad it is."}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="incident-form" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Create incident"}
          </button>
        </>
      }
    >
      <form id="incident-form" className="form" onSubmit={submit} noValidate>
        {formError && <div className="alert alert-error" role="alert">{formError}</div>}
        <Field label="Title" error={errors.title} required>
          {(p) => <input {...p} {...bind("title")} placeholder="e.g. Checkout API returning 500 errors" maxLength={120} />}
        </Field>
        <Field label="Description" error={errors.description} required>
          {(p) => <textarea {...p} {...bind("description")} rows={4} placeholder="What is affected? When did it start? Who is impacted?" />}
        </Field>
        <div className="form-row">
          <Field label="Category" error={errors.category}>
            {(p) => (
              <select {...p} {...bind("category")}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Severity" error={errors.severity}>
            {(p) => (
              <select {...p} {...bind("severity")}>
                {SEVERITIES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
          </Field>
        </div>
      </form>
    </Modal>
  );
}
