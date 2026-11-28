import { useId, type InputHTMLAttributes } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

/** Campo con etiqueta visible siempre (accesibilidad) y mensaje de error asociado. */
export function Input({ label, error, hint, id, ...rest }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;
  const message = error ?? hint;
  return (
    <div className={`sl-field ${error ? "sl-field--error" : ""}`}>
      <label className="sl-field__label" htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        className="sl-field__input"
        aria-invalid={!!error || undefined}
        aria-describedby={message ? msgId : undefined}
        {...rest}
      />
      {message && <span id={msgId} className="sl-field__msg">{message}</span>}
    </div>
  );
}
