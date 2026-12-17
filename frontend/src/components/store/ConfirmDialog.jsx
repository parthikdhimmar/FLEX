"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./Icons";

export default function ConfirmDialog({
  open,
  eyebrow = "CONFIRM ACTION",
  title = "Are you sure?",
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  icon = "alert",
  confirmIcon,
  variant = "",
  onConfirm,
  onCancel,
}) {
  const cancelButtonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const previousActiveElement = document.activeElement;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onCancel();
      }
    };

    document.body.classList.add("confirm-dialog-open");
    document.addEventListener("keydown", handleKeyDown);
    cancelButtonRef.current?.focus();

    return () => {
      document.body.classList.remove("confirm-dialog-open");
      document.removeEventListener("keydown", handleKeyDown);
      previousActiveElement?.focus?.();
    };
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="confirm-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        aria-describedby="confirm-dialog-message"
        aria-labelledby="confirm-dialog-title"
        aria-modal="true"
        className={`confirm-dialog${variant ? ` confirm-dialog--${variant}` : ""}`}
        role="alertdialog"
      >
        <div className="confirm-dialog__icon" aria-hidden="true">
          <Icon name={icon} size={22} strokeWidth={2} />
        </div>
        <p className="confirm-dialog__eyebrow">{eyebrow}</p>
        <h2 id="confirm-dialog-title">{title}</h2>
        <p id="confirm-dialog-message">{message}</p>
        <div className="confirm-dialog__actions">
          <button
            className="confirm-dialog__cancel"
            onClick={onCancel}
            ref={cancelButtonRef}
            type="button"
          >
            {cancelLabel}
          </button>
          <button
            className="confirm-dialog__confirm"
            onClick={onConfirm}
            type="button"
          >
            <Icon name={confirmIcon || (icon === "logout" ? "logout" : "trash")} size={16} />
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
