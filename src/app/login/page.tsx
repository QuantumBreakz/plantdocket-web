import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { FlowField } from "@/components/FlowField";
import { LoginWorkbenchPreview } from "@/components/BlueprintSheet";
import { getSession } from "@/server/session";
import { button, fieldLabel } from "../tokens";

const MESSAGES: Record<string, string> = {
  invalid: "Invalid credentials or too many attempts. Try again later or ask your site administrator.",
  throttled: "Too many sign-in attempts from this device. Wait a minute and try again.",
  unavailable: "Sign-in is temporarily unavailable. Try again shortly.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getSession()) redirect("/");
  const error = (await searchParams).error;
  const message = typeof error === "string" ? MESSAGES[error] : undefined;

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden bg-white text-[#101014]">
      {/* Interactive SmartLogics FlowField behind onboarding hero */}
      <FlowField tone="paper" className="opacity-45" />

      {/* SmartLogics left architectural page spine */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-y-0 left-10 z-10 hidden w-px bg-black/10 xl:block">
        <div className="mt-[26vh] -ml-[0.5px] h-24 w-[2px] bg-brand" />
      </div>

      {/* Top brand bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1360px] items-center justify-between px-6 pt-7 xl:pl-[92px]">
        <div className="field-panel inline-flex items-center gap-2.5 rounded-[2px]">
          <BrandMark tone="light" className="h-[22px] w-auto" />
          <span className="font-display text-[19px] font-bold tracking-[-0.03em] text-ink">
            Plant<span className="text-brand">Docket</span>
          </span>
          <span className="ml-2 hidden border-l border-black/15 pl-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-black/45 sm:inline">
            by SmartLogics
          </span>
        </div>
        <span className="field-panel hidden items-center gap-1.5 rounded-[2px] font-mono text-[11px] text-black/55 sm:inline-flex">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ok" />
          Site-managed access
        </span>
      </div>

      {/* Split-screen SmartLogics onboarding hero */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1360px] flex-1 items-center gap-12 px-6 py-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.15fr)] lg:gap-14 xl:pl-[92px]">
        {/* Left column: editorial thesis + sign-in form */}
        <div className="max-w-[440px]">
          <div className="field-panel block rounded-[2px]">
            <p className="text-[16px] font-normal tracking-[-0.01em] text-brand">Factory document control</p>
            <h1 className="mt-3 text-[2.45rem] font-light leading-[1.06] tracking-[-0.04em] text-ink sm:text-[3rem]">
              Every drawing. Every revision.{" "}
              <span className="font-normal text-brand">One place.</span>
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-black/65">
              Sign in to your employee workspace for approved drawings, controlled revisions, and audit-ready history.
            </p>
          </div>

          <div className="rounded-[3px] border border-black/10 border-t-2 border-t-[#2b6eb8] bg-white p-7 text-[#101014] shadow-[0_24px_60px_-32px_rgba(16,16,20,0.18)] mt-7">
            {message && (
              <p
                role="alert"
                className="mb-5 rounded-[2px] border border-danger/25 border-l-2 border-l-danger bg-danger-bg px-3.5 py-2.5 text-sm text-danger"
              >
                {message}
              </p>
            )}

            <form method="post" action="/auth/login" className="flex flex-col gap-5">
              <label className="pd-field flex flex-col gap-1 pb-1.5">
                <span className={fieldLabel}>Email</span>
                <input
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="name@plantdocket.test"
                  required
                  className="bg-transparent py-1 text-[16px] font-medium tracking-[-0.015em] text-ink placeholder:font-normal placeholder:text-black/30 focus:outline-none"
                />
              </label>

              <label className="pd-field flex flex-col gap-1 pb-1.5">
                <span className={fieldLabel}>Password</span>
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  className="bg-transparent py-1 text-[16px] font-medium tracking-[-0.015em] text-ink placeholder:font-normal placeholder:text-black/30 focus:outline-none"
                />
              </label>

              <button type="submit" className={`${button} mt-2 w-full py-3 text-[14px]`}>
                Sign in
              </button>
            </form>

            <div className="mt-5 flex items-center gap-2 border-t border-black/10 pt-4 text-[12px] text-black/50">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span>Employee workspace · HttpOnly session with strict role isolation</span>
            </div>
          </div>
        </div>

        {/* Right column: ProductMock 3-pane blueprint workbench showcase */}
        <div className="hidden lg:block">
          <LoginWorkbenchPreview />
          <div className="field-panel mt-5 flex items-center justify-between rounded-[2px] px-2 py-1 text-[12px] text-black/55">
            <span className="border-l-2 border-brand pl-3">
              Superseded revisions stay preserved — only approved copies become current.
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-black/45">SHA-256 · ClamAV</span>
          </div>
        </div>
      </div>

      {/* Bottom SmartLogics industrial discipline strip */}
      <footer className="relative z-10 border-t border-black/10 bg-white/95">
        <div className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-4 px-6 py-4 text-[12px] text-black/55 xl:pl-[92px]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-black/40">Built for</span>
            <span>Floor plans</span>
            <span>Panel &amp; electrical wiring</span>
            <span>Engineering drawings</span>
            <span>HR &amp; safety policies</span>
          </div>
          <span className="font-mono text-[11px] text-black/40">PlantDocket · Controlled Document System</span>
        </div>
      </footer>
    </main>
  );
}
