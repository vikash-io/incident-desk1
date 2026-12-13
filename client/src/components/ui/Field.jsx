import { useId } from "react";

/**
 * Labelled form control with an inline error message.
 * Usage: <Field label="Title" error={errors.title}>{(props) => <input {...props} />}</Field>
 */
export default function Field({ label, error, hint, children, required }) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className={`field ${error ? "field-invalid" : ""}`}>
      <label htmlFor={id}>
        {label}
        {required && <span className="required" aria-hidden="true"> *</span>}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": error || hint ? messageId : undefined,
        required,
      })}
      {(error || hint) && (
        <p id={messageId} className={error ? "field-error" : "field-hint"}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
