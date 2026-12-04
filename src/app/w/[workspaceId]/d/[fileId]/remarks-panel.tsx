"use client";

import { useMemo, useState } from "react";
import { CornerDownRight, MessageSquarePlus, X } from "lucide-react";
import type { components } from "@/generated/plantdocket-api";
import {
  Avatar,
  StatusBadge,
  button,
  chromeBar,
  fieldLabel,
  formatDate,
  input,
  panel,
  select,
} from "../../../../tokens";
import { addRemark } from "../../actions";

type Remark = components["schemas"]["Remark"];
type RevisionOption = { id: string; number: number | null; state: string };

type Props = {
  workspaceId: string;
  fileId: string;
  backPath: string;
  csrfToken: string;
  remarks: Remark[];
  revisions: RevisionOption[];
  defaultRevisionId?: string;
  idemKey: string;
};

export function RemarksPanel({
  workspaceId,
  fileId,
  backPath,
  csrfToken,
  remarks,
  revisions,
  defaultRevisionId,
  idemKey,
}: Props) {
  const [filter, setFilter] = useState<string>("all");
  const [scope, setScope] = useState<"document" | "revision">("document");
  const [revisionId, setRevisionId] = useState<string>(defaultRevisionId ?? revisions[0]?.id ?? "");
  const [correctsId, setCorrectsId] = useState<string>("");

  const numberedRevs = useMemo(() => revisions.filter((r) => r.number != null), [revisions]);
  const remarkById = useMemo(() => new Map(remarks.map((r) => [r.id, r])), [remarks]);

  const filtered = useMemo(() => {
    if (filter === "all") return remarks;
    if (filter === "document") return remarks.filter((r) => r.scope === "document");
    return remarks.filter((r) => r.revision?.id === filter);
  }, [remarks, filter]);

  const correcting = correctsId ? remarkById.get(correctsId) : undefined;

  return (
    <section aria-labelledby="remarks-heading" className={`${panel} mt-8 overflow-hidden`}>
      <div className={`${chromeBar} flex flex-wrap items-center justify-between gap-3 text-[12px]`}>
        <div className="flex items-center gap-2.5">
          <h2 id="remarks-heading" className="font-semibold text-ink">
            Document remarks
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-muted">
            {filtered.length} {filtered.length === 1 ? "remark" : "remarks"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-[2px] px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
              filter === "all" ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink"
            }`}
          >
            All ({remarks.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("document")}
            className={`rounded-[2px] px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
              filter === "document" ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink"
            }`}
          >
            Document-wide
          </button>
          {numberedRevs.slice(0, 4).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setFilter(r.id)}
              className={`rounded-[2px] px-2.5 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                filter === r.id ? "bg-brand text-white" : "bg-surface text-muted hover:text-ink"
              }`}
            >
              Rev {r.number}
            </button>
          ))}
        </div>
      </div>

      {/* Remarks timeline (append-only, oldest first) */}
      <div className="divide-y divide-border">
        {filtered.length === 0 ? (
          <div className="px-5 py-7 text-sm text-muted">
            No remarks recorded in this view yet. Remarks are append-only and stay attached to the document or revision for audit traceability.
          </div>
        ) : (
          filtered.map((r) => {
            const target = r.correctsRemarkId ? remarkById.get(r.correctsRemarkId) : undefined;
            return (
              <article key={r.id} id={`remark-${r.id}`} className="px-5 py-4 transition-colors hover:bg-row-hover/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Avatar name={r.author.displayName} tone="light" />
                    <span className="text-[13px] font-semibold text-ink">{r.author.displayName}</span>
                    {r.scope === "revision" && r.revision ? (
                      <StatusBadge label={`Rev ${r.revision.number ?? "—"}`} tone="warn" />
                    ) : (
                      <StatusBadge label="Document-wide" tone="neutral" />
                    )}
                    <time dateTime={r.createdAt} className="font-mono text-[11px] tabular-nums text-subtle">
                      {formatDate(r.createdAt)}
                    </time>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectsId(r.id);
                      if (r.scope === "revision" && r.revision) {
                        setScope("revision");
                        setRevisionId(r.revision.id);
                      } else {
                        setScope("document");
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-muted transition-colors hover:text-brand cursor-pointer"
                  >
                    <CornerDownRight className="h-3 w-3" aria-hidden="true" />
                    Post correction
                  </button>
                </div>

                {r.correctsRemarkId && (
                  <p className="mt-2 border-l-2 border-brand/40 bg-canvas px-2.5 py-1.5 text-[12px] text-muted">
                    <span className="font-semibold text-ink">Correction to {target ? target.author.displayName : "earlier remark"}:</span>{" "}
                    {target ? `“${target.text.slice(0, 120)}${target.text.length > 120 ? "…" : ""}”` : r.correctsRemarkId.slice(0, 8)}
                  </p>
                )}

                <p className="mt-2.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-ink">{r.text}</p>
              </article>
            );
          })
        )}
      </div>

      {/* Append-only remark composer */}
      <form action={addRemark} className="border-t border-border bg-chrome/50 p-5">
        <input type="hidden" name="csrf" value={csrfToken} />
        <input type="hidden" name="workspaceId" value={workspaceId} />
        <input type="hidden" name="fileId" value={fileId} />
        <input type="hidden" name="back" value={backPath} />
        <input type="hidden" name="idem" value={idemKey} />
        <input type="hidden" name="correctsRemarkId" value={correctsId} />

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5">
            <span className={fieldLabel}>Scope</span>
            <select
              name="scope"
              value={scope}
              onChange={(e) => setScope(e.target.value === "revision" ? "revision" : "document")}
              className={select}
            >
              <option value="document">Document-wide</option>
              {numberedRevs.length > 0 && <option value="revision">Specific revision</option>}
            </select>
          </label>

          {scope === "revision" && numberedRevs.length > 0 && (
            <label className="flex flex-col gap-1.5">
              <span className={fieldLabel}>Revision</span>
              <select
                name="revisionId"
                value={revisionId}
                onChange={(e) => setRevisionId(e.target.value)}
                className={select}
              >
                {numberedRevs.map((r) => (
                  <option key={r.id} value={r.id}>
                    Revision {r.number} ({r.state.replace("_", " ")})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {correcting && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-[2px] border border-brand/25 bg-surface px-3 py-2 text-xs text-ink">
            <span className="truncate">
              Posting correction to <strong>{correcting.author.displayName}</strong>: “{correcting.text.slice(0, 90)}
              {correcting.text.length > 90 ? "…" : ""}”
            </span>
            <button
              type="button"
              onClick={() => setCorrectsId("")}
              className="inline-flex items-center gap-1 text-muted hover:text-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        )}

        <label className="mt-3 flex flex-col gap-1.5">
          <span className={fieldLabel}>Remark</span>
          <textarea
            name="text"
            required
            rows={3}
            maxLength={4000}
            placeholder="Record an engineering observation, field note, or clarification…"
            className={`${input} w-full resize-y`}
          />
        </label>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-muted">
            Remarks are append-only and never approve or release a revision.
          </p>
          <button type="submit" className={button}>
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add remark
          </button>
        </div>
      </form>
    </section>
  );
}
