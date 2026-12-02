"use client";

/** Shown when a required service cannot answer. Never falls back to stale data (F01-A07). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto mt-24 w-full max-w-md px-4">
      <h1 className="text-xl font-semibold">PlantDocket is temporarily unavailable</h1>
      <p className="mt-2 text-muted">A required service did not respond. Nothing was changed. Try again in a moment.</p>
      {error.digest && <p className="mt-2 text-sm text-muted">Reference: {error.digest}</p>}
      <button type="button" onClick={reset} className="mt-6 rounded bg-accent px-4 py-2 font-medium text-white">
        Try again
      </button>
    </main>
  );
}
