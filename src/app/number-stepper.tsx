"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./page.module.css";

type NumberStepperProps = {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  // Told whenever the typed value becomes valid or invalid, so the page can
  // stop the draw from starting with a number that was not accepted.
  onValidityChange?: (invalid: boolean) => void;
  disabled?: boolean;
};

// A number box with − and + on either side. Typing is allowed; the value is
// only saved when it is a whole number in range, and anything else shows why.
export default function NumberStepper({
  id,
  label,
  value,
  min,
  max,
  onChange,
  onValidityChange,
  disabled = false,
}: NumberStepperProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(value);
  const typed = Number(shown);
  const invalid =
    draft !== null &&
    (shown === "" || !Number.isInteger(typed) || typed < min || typed > max);

  const reportRef = useRef(onValidityChange);
  useEffect(() => {
    reportRef.current = onValidityChange;
  });
  useEffect(() => {
    reportRef.current?.(invalid);
  }, [invalid]);
  useEffect(() => () => reportRef.current?.(false), []);

  function step(change: number) {
    setDraft(null);
    onChange(Math.min(max, Math.max(min, value + change)));
  }

  return (
    <div className={styles.stepperField}>
      <div className={styles.stepper}>
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={disabled || value <= min}
          aria-label={`Decrease ${label.toLowerCase()}`}
        >
          −
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={shown}
          disabled={disabled}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          onChange={(input) => {
            const next = input.target.value.replace(/\D/g, "");
            setDraft(next);
            const number = Number(next);
            if (next !== "" && number >= min && number <= max) {
              onChange(number);
            }
          }}
          onBlur={() => {
            // Keep a bad value on screen so it has to be fixed, not silently undone.
            if (!invalid) setDraft(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp") {
              event.preventDefault();
              step(event.shiftKey ? 10 : 1);
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              step(event.shiftKey ? -10 : -1);
            }
          }}
        />
        <button
          type="button"
          onClick={() => step(1)}
          disabled={disabled || value >= max}
          aria-label={`Increase ${label.toLowerCase()}`}
        >
          +
        </button>
      </div>
      {invalid ? (
        <p className={styles.error} id={`${id}-error`} role="alert">
          Enter a whole number from {min} to {max.toLocaleString()}.
        </p>
      ) : null}
    </div>
  );
}
