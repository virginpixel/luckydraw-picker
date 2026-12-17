"use client";

import { useEffect, useRef } from "react";
import styles from "./page.module.css";

type ConfirmBarProps = {
  title: string;
  detail: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

// Inline "are you sure" bar for actions that throw away results.
// Cancel gets focus first, and Escape cancels, so a stray key press never confirms.
export default function ConfirmBar({
  title,
  detail,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmBarProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <div
      className={styles.restartConfirm}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-detail"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onCancel();
        }
      }}
    >
      <div>
        <strong id="confirm-title">{title}</strong>
        <span id="confirm-detail">{detail}</span>
      </div>
      <div>
        <button
          ref={cancelRef}
          className={styles.secondaryButton}
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
        <button className={styles.dangerButton} onClick={onConfirm} type="button">
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
