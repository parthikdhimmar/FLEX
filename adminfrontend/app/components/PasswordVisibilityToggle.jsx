"use client";

export default function PasswordVisibilityToggle({ visible, onToggle, label }) {
  const actionLabel = visible ? `Hide ${label}` : `Show ${label}`;

  return (
    <button
      type="button"
      className="auth-password-toggle"
      onClick={onToggle}
      onMouseDown={(event) => event.preventDefault()}
      suppressHydrationWarning
      aria-label={actionLabel}
      aria-pressed={visible}
      title={actionLabel}
    >
      {visible ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 12s3.5-5 10-5 10 5 10 5-3.5 5-10 5S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 3l18 18" />
          <path d="M10.6 6.9A10.8 10.8 0 0 1 12 7c6.5 0 10 5 10 5a17.8 17.8 0 0 1-3.2 3.3M6.2 6.3C3.6 7.8 2 12 2 12s3.5 5 10 5c1.4 0 2.6-.3 3.7-.7" />
        </svg>
      )}
    </button>
  );
}
