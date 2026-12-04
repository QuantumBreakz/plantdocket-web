import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Check, ChevronRight, FileText, RotateCcw, Trash2 } from "lucide-react";
import { BlueprintDiagram } from "@/components/BlueprintSheet";
import { apiGet, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import {
  Avatar,
  Banner,
  CsrfField,
  StatusBadge,
  chromeBar,
  dangerButton,
  fieldLabel,
  formatBytes,
  formatDate,
  formatMediaType,
  inlineLink,
  panel,
  statusToneFor,
} from "../../../../ui";
import { restoreVersion, trashDocument } from "../../actions";
import { Uploader } from "../../f/[folderId]/uploader";
import { DownloadButton } from "./download-button";

const STATE_LABEL: Record<string, string> = {
  effective: "Approved, current",
  superseded: "Approved, superseded",
  draft: "Draft",
  in_review: "In review",
  returned: "Returned",
  reserved: "Uploading",
  pending_registration: "Scanning",
  held: "Held",
};
const HOLD_LABEL: Record<string, string> = {
  malware_detected: "malware detected",
  digest_mismatch: "file content did not match",
  scan_limit: "too large or complex to scan",
  stale_signatures: "scanner signatures out of date",
  scanner_unavailable: "scanner unavailable",
  document_trashed: "document was trashed",
  uploader_access_revoked: "uploader lost access",
  copy_mismatch: "storage copy did not verify",
};

function schematicVariantFor(name: string, mediaType: string | null | undefined): "floorplan" | "wiring" | "policy" {
  const lower = name.toLowerCase();
  if (lower.includes("panel") || lower.includes("wiring") || lower.includes("terminal") || lower.includes("electrical")) return "wiring";
  if (lower.includes("policy") || lower.includes("sop") || (mediaType && mediaType.includes("word"))) return "policy";
  return "floorplan";
}

export default async function DocumentPage({ params, searchParams }: PageProps<"/w/[workspaceId]/d/[fileId]">) {
  const { session } = await requireEmployee();
  const { workspaceId, fileId } = await params;
  const sp = await searchParams;
  const [doc, versions] = await Promise.all([
    apiGet<Schemas["Document"]>(session.principalId, `/v1/files/${fileId}`),
    apiGet<Schemas["VersionList"]>(session.principalId, `/v1/files/${fileId}/versions`),
  ]);

  const siblingPage = await apiGet<Schemas["CatalogPage"]>(
    session.principalId,
    `/v1/workspaces/${workspaceId}/folders/${doc.folderId}/children?limit=25`,
  );
  const siblingDocs = siblingPage.items.filter((i) => i.kind === "document");

  const here = `/w/${workspaceId}/d/${fileId}`;
  const eff = doc.effectiveRevision;
  const latest = versions.items[0];
  const hidden = (
    <>
      <CsrfField token={session.csrfToken} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="fileId" value={fileId} />
      <input type="hidden" name="back" value={here} />
    </>
  );

  const custodySteps = [
    { label: "Uploaded", done: versions.items.length > 0, person: latest?.author.displayName },
    { label: "Malware scan", done: versions.items.some((v) => ["draft", "in_review", "returned", "effective", "superseded"].includes(v.state)), person: "AV" },
    { label: "Issued for use", done: Boolean(eff), person: latest?.author.displayName },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-7">
      <Banner code={sp.error} />

      {/* Signature SmartLogics ProductMock 3-Pane Document Control Workbench */}
      <div className="pd-workbench-shadow mt-2 overflow-hidden rounded-[3px] border border-black/10 bg-surface">
        {/* Window top chrome bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-chrome px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <div aria-hidden="true" className="hidden items-center gap-1.5 sm:flex">
              <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
            </div>
            <nav aria-label="Breadcrumb" className="min-w-0 text-[12px] text-muted">
              <ol className="flex flex-wrap items-center gap-1">
                <li className="inline-flex items-center gap-1">
                  <Link href="/" className="transition-colors hover:text-brand">
                    Workspaces
                  </Link>
                </li>
                {doc.breadcrumbs.map((b) => (
                  <li key={b.id} className="inline-flex items-center gap-1">
                    <ChevronRight className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
                    <Link href={`/w/${workspaceId}/f/${b.id}`} className="transition-colors hover:text-brand">
                      {b.name}
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {eff && (
              <DownloadButton
                fileId={fileId}
                versionId={eff.id}
                csrfToken={session.csrfToken}
                label="Download current revision"
                variant="primary"
              />
            )}
            {doc.access.canWrite && (
              <form action={trashDocument}>
                {hidden}
                <input type="hidden" name="folderId" value={doc.folderId} />
                <button type="submit" className={dangerButton}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Move to trash
                </button>
              </form>
            )}
          </div>
        </div>

        {/* 3-Pane SmartLogics Workbench Grid */}
        <div className="grid lg:grid-cols-[215px_1fr_248px]">
          {/* Pane 1: Folder sibling documents rail */}
          <aside className="hidden border-r border-border bg-surface py-3 lg:block">
            <p className="px-4 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-subtle">In this folder</p>
            <div className="space-y-0.5 px-2">
              {siblingDocs.map((item) => {
                const active = item.id === fileId;
                const inner = (
                  <>
                    <FileText className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${active ? "text-brand" : "text-subtle"}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className={`truncate text-[12px] leading-tight ${active ? "font-semibold text-ink" : "font-medium text-ink/75"}`}>
                        {item.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-subtle">
                        {item.effectiveRevision?.number != null ? `Rev ${item.effectiveRevision.number}` : item.status}
                      </p>
                    </div>
                  </>
                );
                return active ? (
                  <div key={item.id} className="flex items-start gap-2 rounded-[3px] bg-row-hover px-2.5 py-2">
                    {inner}
                  </div>
                ) : (
                  <Link
                    key={item.id}
                    href={`/w/${workspaceId}/d/${item.id}`}
                    className="flex items-start gap-2 rounded-[3px] px-2.5 py-2 transition-colors hover:bg-black/[0.03]"
                  >
                    {inner}
                  </Link>
                );
              })}
            </div>
          </aside>

          {/* Pane 2: Center Technical Blueprint Stage */}
          <section aria-labelledby="current-heading" className="flex min-w-0 flex-col justify-between bg-canvas">
            <div className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 id="current-heading" className="sr-only">
                    Current approved revision
                  </h2>
                  <h1 className="text-[20px] font-semibold leading-snug tracking-[-0.025em] text-ink">{doc.name}</h1>
                </div>
                {eff ? (
                  <StatusBadge label="Approved, current" tone="ok" dot />
                ) : (
                  <StatusBadge label="Unapproved" tone="warn" dot />
                )}
              </div>

              {/* Technical blueprint schematic with orange revision delta */}
              <div className="mt-4 overflow-hidden rounded-[2px] border border-brand/15 bg-canvas">
                <BlueprintDiagram
                  revLabel={eff ? String(eff.number) : "—"}
                  variant={schematicVariantFor(doc.name, eff?.mediaType)}
                />
              </div>
            </div>

            {/* Architectural Title-Block docked at bottom of blueprint canvas */}
            {eff ? (
              <dl className="grid grid-cols-2 divide-y divide-border border-t border-border bg-surface sm:grid-cols-[0.95fr_0.8fr_0.65fr_1.65fr_1fr] sm:divide-y-0 sm:divide-x">
                <div className="px-3.5 py-3">
                  <dt className={fieldLabel}>Revision</dt>
                  <dd className="mt-1 whitespace-nowrap font-mono text-xs font-semibold tabular-nums text-ink">Revision {eff.number}</dd>
                </div>
                <div className="px-3.5 py-3">
                  <dt className={fieldLabel}>Size</dt>
                  <dd className="mt-1 whitespace-nowrap font-mono text-xs tabular-nums text-ink">{formatBytes(eff.byteSize)}</dd>
                </div>
                <div className="px-3.5 py-3">
                  <dt className={fieldLabel}>Type</dt>
                  <dd className="mt-1 whitespace-nowrap font-mono text-xs font-medium text-ink" title={eff.mediaType ?? "unknown type"}>
                    {formatMediaType(eff.mediaType)}
                  </dd>
                </div>
                <div className="px-3.5 py-3">
                  <dt className={fieldLabel}>Approved</dt>
                  <dd className="mt-1 whitespace-nowrap font-mono text-[11px] tabular-nums text-ink">
                    {eff.approvedAt ? formatDate(eff.approvedAt) : "—"}
                  </dd>
                </div>
                <div className="col-span-2 px-3.5 py-3 sm:col-span-1">
                  <dt className={fieldLabel}>SHA-256</dt>
                  <dd className="mt-1 truncate font-mono text-[11px] text-muted" title={eff.sha256}>
                    {eff.sha256.slice(0, 10)}…
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="border-t border-border bg-surface px-5 py-4 text-sm text-muted">
                No revision of this document has been approved yet.
              </p>
            )}
          </section>

          {/* Pane 3: Right Inspector Rail (Revisions + Custody Chain) */}
          <aside className="flex flex-col justify-between border-t border-border bg-surface p-4 lg:border-t-0 lg:border-l">
            <div>
              <p className={fieldLabel}>Revisions</p>
              <div className="mt-2.5 space-y-2 text-[12px]">
                {versions.items.slice(0, 5).map((v) => {
                  const isCurrent = v.state === "effective";
                  const isSuperseded = v.state === "superseded";
                  return (
                    <div key={v.id} className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-xs ${
                          isCurrent ? "font-semibold text-ink" : isSuperseded ? "text-subtle line-through" : "text-ink/80"
                        }`}
                      >
                        {v.number != null ? `Rev ${v.number}` : "Pending"}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          isCurrent ? "text-ok" : v.state === "held" ? "text-danger" : isSuperseded ? "text-subtle" : "text-warn"
                        }`}
                      >
                        {isCurrent ? "Current" : isSuperseded ? "Superseded" : STATE_LABEL[v.state] ?? v.state}
                      </span>
                    </div>
                  );
                })}
              </div>

              <p className={`${fieldLabel} mt-6`}>Custody &amp; release</p>
              <div className="mt-2.5 space-y-2.5 text-[12px]">
                {custodySteps.map((step) => (
                  <div key={step.label} className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-2 ${step.done ? "font-medium text-ink" : "text-muted"}`}>
                      {step.done ? (
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="inline-flex h-4 w-4 rounded-full border border-dashed border-black/30" aria-hidden="true" />
                      )}
                      {step.label}
                    </span>
                    {step.person && step.person !== "AV" ? (
                      <Avatar name={step.person} tone="light" />
                    ) : (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/[0.06] font-mono text-[9px] font-bold text-black/55">
                        {step.person ?? "—"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 border-t border-border pt-3 text-[11px] leading-relaxed text-muted">
              Immutable bytes verified via SHA-256. Restoring an earlier revision creates a new draft for approval.
            </div>
          </aside>
        </div>
      </div>

      {doc.access.canWrite && (
        <Uploader
          workspaceId={workspaceId}
          folderId={doc.folderId}
          fileId={fileId}
          expectedEffectiveRevisionId={eff?.id ?? null}
          heading="Upload a new revision"
          csrfToken={session.csrfToken}
          principalId={session.principalId}
        />
      )}

      {/* Full Revision History Ledger */}
      <div className={`${panel} mt-8 overflow-hidden`}>
        <div className={`${chromeBar} flex items-center justify-between text-[12px]`}>
          <span className="font-semibold text-ink">Revision ledger</span>
          <span className="font-mono text-[11px] tabular-nums text-muted">
            {versions.items.length} {versions.items.length === 1 ? "revision" : "revisions"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <caption className="sr-only">Revision history</caption>
            <thead className="border-b border-border bg-chrome/60 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5">Revision</th>
                <th scope="col" className="px-3 py-2.5">State</th>
                <th scope="col" className="px-3 py-2.5">Author</th>
                <th scope="col" className="px-3 py-2.5 pr-6 text-right">Size</th>
                <th scope="col" className="px-3 py-2.5">Recorded</th>
                <th scope="col" className="px-3 py-2.5">Approved</th>
                <th scope="col" className="px-4 py-2.5">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {versions.items.map((v) => (
                <tr key={v.id} className="align-top transition-colors duration-100 hover:bg-row-hover">
                  <td className="px-4 py-3 font-mono text-xs font-semibold tabular-nums text-ink">
                    {v.number ?? "—"}
                    {v.restoredFrom && (
                      <span className="mt-0.5 block font-sans text-[11px] font-normal text-muted">
                        restored from {v.restoredFrom.number}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <StatusBadge label={STATE_LABEL[v.state] ?? v.state} tone={statusToneFor(v.state)} dot={v.state !== "superseded"} />
                    {v.holdReason && (
                      <span className="mt-1 block text-xs text-danger">
                        {HOLD_LABEL[v.holdReason] ?? v.holdReason}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <Avatar name={v.author.displayName} tone="light" />
                      <span className="text-ink">{v.author.displayName}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 pr-6 whitespace-nowrap text-right font-mono text-xs tabular-nums text-muted">
                    {formatBytes(v.byteSize)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap font-mono text-xs tabular-nums text-muted">
                    {formatDate(v.registeredAt ?? v.createdAt)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap font-mono text-xs tabular-nums text-muted">
                    {v.approvedAt ? formatDate(v.approvedAt) : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex flex-col items-start gap-1.5">
                      {v.downloadable && <DownloadButton fileId={fileId} versionId={v.id} csrfToken={session.csrfToken} label="Download" />}
                      {doc.access.canWrite && v.downloadable && !v.isEffective && (
                        <form action={restoreVersion}>
                          {hidden}
                          <input type="hidden" name="versionId" value={v.id} />
                          <input type="hidden" name="expectedEffectiveRevisionId" value={eff?.id ?? ""} />
                          <input type="hidden" name="idem" value={randomUUID()} />
                          <button
                            type="submit"
                            className={`${inlineLink} inline-flex items-center gap-1`}
                            aria-label={`Restore revision ${v.number} as a new draft`}
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            Restore as new draft
                          </button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
