"use client";

export default function GlobalError({ error, reset }) {
  return (
    <html lang="en">
      <body>
        <main className="global-error-page">
          <section className="global-error-card">
            <p className="global-error-kicker">Something went wrong</p>
            <h1>FLEX could not load this page.</h1>
            <p>{error?.message || "Please try again."}</p>
            <button type="button" onClick={reset}>
              TRY AGAIN
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
