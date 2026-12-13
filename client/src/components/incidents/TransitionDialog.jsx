import { useState } from "react";
import Modal from "../ui/Modal";
import Field from "../ui/Field";

const CONFIG = {
  resolve: {
    title: "Resolve incident",
    description: "Explain the fix so the team can learn from it.",
    label: "Resolution notes",
    placeholder: "Root cause and what was done to fix it…",
    min: 10,
    button: "Mark as resolved",
  },
  reopen: {
    title: "Reopen incident",
    description: "Reopening moves the incident back to Open.",
    label: "Reason for reopening",
    placeholder: "e.g. The errors came back after the deploy…",
    min: 5,
    button: "Reopen incident",
  },
};

/** Asks for the note that resolving or reopening requires, then calls onSubmit(note). */
export default function TransitionDialog({ action, onSubmit, onClose }) {
  const config = CONFIG[action];
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (note.trim().length < config.min) {
      setError(`Please write at least ${config.min} characters`);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(note.trim());
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={config.title}
      description={config.description}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="transition-form" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : config.button}
          </button>
        </>
      }
    >
      <form id="transition-form" className="form" onSubmit={submit} noValidate>
        <Field label={config.label} error={error} required>
          {(p) => (
            <textarea
              {...p}
              rows={5}
              value={note}
              placeholder={config.placeholder}
              onChange={(e) => {
                setNote(e.target.value);
                setError("");
              }}
            />
          )}
        </Field>
      </form>
    </Modal>
  );
}
