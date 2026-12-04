"use client";

import { AlertTriangle } from "lucide-react";
import { button } from "./tokens";

/** Shown when a required service cannot answer. Never falls back to stale data (F01-A07). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-[3px] border border-border border-t-2 border-t-danger bg-surface p-8">
        <div className="flex items-center gap-2 text-danger">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <span className="text-[11px] font-bold uppercase tracking-[0.12em]">Service unavailable</span>
        </div>
        <h1 className="mt-3 text-xl font-semibold tracking-[-0.025em] text-ink">
          PlantDocket is temporarily unavailable
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          A required service did not respond. Nothing was changed. Try again in a moment.
        </p>
        {error.digest && (
          <p className="mt-3 font-mono text-xs text-subtle">Reference: {error.digest}</p>
        )}
        <button type="button" onClick={reset} className={`${button} mt-6`}>
          Try again
        </button>
      </div>
    </main>
  );
}
