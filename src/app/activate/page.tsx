"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { FlowField } from "@/components/FlowField";
import { LoginWorkbenchPreview } from "@/components/BlueprintSheet";
import { button, fieldLabel } from "../tokens";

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
    <main className="relative flex flex-1 flex-col overflow-hidden bg-white text-[#101014]">
      <FlowField tone="paper" className="opacity-45" />

      <div aria-hidden="true" className="pointer-events-none fixed inset-y-0 left-10 z-10 hidden w-px bg-black/10 xl:block">
        <div className="mt-[26vh] -ml-[0.5px] h-24 w-[2px] bg-brand" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-[1360px] items-center justify-between px-6 pt-7 xl:pl-[92px]">
        <div className="field-panel inline-flex items-center gap-2.5 rounded-[2px]">
          <BrandMark tone="light" className="h-[22px] w-auto" />
          <span className="font-display text-[19px] font-bold tracking-[-0.03em] text-ink">
            Plant<span className="text-brand">Docket</span>
          </span>
        </div>
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-[1360px] flex-1 items-center gap-12 px-6 py-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.15fr)] lg:gap-14 xl:pl-[92px]">
        <div className="max-w-[440px]">
          <div className="field-panel inline-block">
            <p className="text-[16px] font-normal tracking-[-0.01em] text-brand">Account activation</p>
            <h1 className="mt-3 text-[2.25rem] font-light leading-[1.08] tracking-[-0.04em] text-ink sm:text-[2.75rem]">
              Set your password
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-black/65">
              Use at least 15 characters. A passphrase works well.
            </p>
          </div>

          <div className="mt-7 rounded-[3px] border border-black/10 border-t-2 border-t-[#2b6eb8] bg-white p-7 text-[#101014] shadow-[0_24px_60px_-32px_rgba(16,16,20,0.18)]">
            {error && (
              <p role="alert" className="mb-5 rounded-[2px] border border-danger/25 border-l-2 border-l-danger bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
                {error}
              </p>
            )}

            <form onSubmit={submit} className="flex flex-col gap-5">
              <label className="pd-field flex flex-col gap-1 pb-1.5">
                <span className={fieldLabel}>New password</span>
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={15}
                  maxLength={128}
                  required
                  className="bg-transparent py-1 text-[16px] font-medium tracking-[-0.015em] text-ink focus:outline-none"
                />
              </label>

              <label className="pd-field flex flex-col gap-1 pb-1.5">
                <span className={fieldLabel}>Confirm password</span>
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={15}
                  maxLength={128}
                  required
                  className="bg-transparent py-1 text-[16px] font-medium tracking-[-0.015em] text-ink focus:outline-none"
                />
              </label>

              <button type="submit" disabled={busy} className={`${button} mt-2 w-full py-3 text-[14px]`}>
                {busy ? "Saving…" : "Set password and sign in"}
              </button>
            </form>

            <div className="mt-5 flex items-center gap-2 border-t border-black/10 pt-4 text-[12px] text-black/50">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span>One-time activation token · never logged by the server</span>
            </div>
          </div>
        </div>

        <div className="hidden lg:block">
          <LoginWorkbenchPreview />
        </div>
      </div>
    </main>
  );
}
