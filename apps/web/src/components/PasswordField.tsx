"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

type PasswordFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  revealLabel?: string;
  hideLabel?: string;
};

/** Masked secret input with a control beside it to reveal the typed value. Does not load stored hashes. */
export function PasswordField({
  id,
  className = "",
  revealLabel = "Show",
  hideLabel = "Hide",
  ...props
}: PasswordFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  const label = visible ? hideLabel : revealLabel;

  return (
    <div className="field-secret">
      <input
        {...props}
        id={inputId}
        type={visible ? "text" : "password"}
        className={`field ${className}`.trim()}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
      />
      <button
        type="button"
        className="field-secret-toggle"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={inputId}
        title={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff size={16} strokeWidth={1.75} aria-hidden /> : <Eye size={16} strokeWidth={1.75} aria-hidden />}
        <span>{label}</span>
      </button>
    </div>
  );
}
