"use client";

export default function PasswordVisibilityToggle({ visible, onToggle, label = "password" }) {
  return (
    <button
      type="button"
      className="password-visibility-toggle"
      onClick={onToggle}
      suppressHydrationWarning
      aria-label={`${visible ? "Hide" : "Show"} ${label}`}
      title={`${visible ? "Hide" : "Show"} ${label}`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {visible ? (
          <>
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
          </>
        ) : (
          <>
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
            <path d="M9.9 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-4.2 4.8" />
            <path d="M6.1 6.1C4 7.6 2.5 9.6 2 12c0 0 3.5 7 10 7a10.8 10.8 0 0 0 4.2-.8" />
          </>
        )}
      </svg>
    </button>
  );
}
