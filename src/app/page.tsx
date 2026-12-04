import Link from "next/link";
import { ArrowUpRight, Building2, ShieldCheck } from "lucide-react";
import { FlowField } from "@/components/FlowField";
import { requireEmployee } from "@/server/auth";
import { Header } from "./header";
import { Avatar, RoleChip, panel } from "./tokens";

export default async function WorkspacesPage() {
  const { session, me } = await requireEmployee();

  return (
    <>
      <Header me={me} csrfToken={session.csrfToken} />

      {/* SmartLogics interactive FlowField hero band */}
      <section className="relative overflow-hidden border-b border-border bg-white text-[#101014]">
        <FlowField tone="paper" className="opacity-40" />
        <div className="relative z-10 mx-auto grid w-full max-w-6xl items-end gap-8 px-6 py-12 lg:grid-cols-[1fr_320px]">
          <div className="field-panel max-w-xl">
            <p className="text-[15px] font-normal tracking-[-0.01em] text-brand">Controlled document spaces</p>
            <h1 className="mt-2 text-[2.4rem] font-light leading-[1.06] tracking-[-0.04em] text-ink sm:text-[2.9rem]">
              Workspaces
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-black/65">
              Select a plant workspace to browse approved drawings, inspect revision trails, or manage controlled access.
            </p>
          </div>

          {/* Dark SmartLogics ink summary card */}
          <div className="rounded-[3px] border border-white/10 bg-ink p-5 text-white shadow-[0_28px_60px_-36px_rgba(16,16,20,0.6)]">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2.5">
                <Avatar name={me.principal.displayName} tone="dark" />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-white">{me.principal.displayName}</p>
                  <p className="truncate font-mono text-[11px] text-white/45">{me.principal.email}</p>
                </div>
              </div>
              <span className="font-mono text-[11px] font-bold text-brand-light">
                {String(me.memberships.length).padStart(2, "0")}
              </span>
            </div>
            <div className="mt-3.5 flex items-center gap-2 text-[12px] text-white/65">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand-light" aria-hidden="true" />
              <span>Workspace isolation active · Only authorized sites are visible</span>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        {me.memberships.length === 0 ? (
          <div className={`${panel} border-t-2 border-t-ink p-8`}>
            <p className="text-sm text-muted">
              You are not a member of any workspace yet. Ask a workspace administrator for access.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {me.memberships.map((m, idx) => (
              <Link
                key={m.workspaceId}
                href={`/w/${m.workspaceId}`}
                className="group relative flex flex-col justify-between overflow-hidden rounded-[3px] border border-border border-t-2 border-t-ink bg-surface p-6 transition-colors duration-150 hover:border-brand/40 hover:border-t-brand"
              >
                {/* Subtle corner blueprint grid strip */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 right-0 h-20 w-28 opacity-45"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(43,110,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(43,110,184,0.12) 1px, transparent 1px)",
                    backgroundSize: "14px 14px",
                  }}
                />
                <div className="relative flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[2px] border border-border bg-canvas text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-brand">
                        Site {String(idx + 1).padStart(2, "0")}
                      </p>
                      <h2 className="mt-0.5 text-[19px] font-semibold tracking-[-0.025em] text-ink group-hover:text-brand">
                        {m.workspaceName}
                      </h2>
                    </div>
                  </div>
                  <RoleChip role={m.role} />
                </div>

                <div className="relative mt-7 flex items-end justify-between">
                  <span className="pd-underline-link">
                    <span>Open workspace</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-subtle">
                    Controlled catalog
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
