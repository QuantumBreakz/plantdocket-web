"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Activation and password reset. The secret arrives in the URL fragment so it never reaches server logs. */
export default function ActivatePage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm"))) return setError("The passwords do not match.");
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (!token) return setError("This link is incomplete. Ask your site administrator for a new one.");

    setBusy(true);
    setError(null);
    const res = await fetch("/auth/activate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    setBusy(false);
    if (res.ok) {
      router.replace("/");
      return;
    }
    const body = (await res.json().catch(() => ({}))) as { message?: string; requestId?: string };
    setError(body.message ?? `Could not set the password. Reference: ${body.requestId ?? "unknown"}`);
  }

  return (
    <main className="mx-auto mt-24 w-full max-w-sm px-4">
      <h1 className="text-2xl font-semibold">Set your password</h1>
      <p className="mt-1 text-sm text-muted">Use at least 15 characters. A passphrase works well.</p>
      {error && (
        <p role="alert" className="mt-6 rounded border border-red-400 px-3 py-2 text-sm">
          {error}
        </p>
      )}
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          New password
          <input name="password" type="password" autoComplete="new-password" minLength={15} maxLength={128} required className="rounded border border-border bg-transparent px-3 py-2" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Confirm password
          <input name="confirm" type="password" autoComplete="new-password" minLength={15} maxLength={128} required className="rounded border border-border bg-transparent px-3 py-2" />
        </label>
        <button type="submit" disabled={busy} className="rounded bg-accent px-4 py-2 font-medium text-white disabled:opacity-60">
          {busy ? "Saving…" : "Set password and sign in"}
        </button>
      </form>
    </main>
  );
}
