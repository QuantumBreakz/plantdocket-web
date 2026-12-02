import { randomUUID } from "node:crypto";
import Link from "next/link";
import { apiGet, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import { Banner, CsrfField, formatBytes, formatDate, secondary } from "../../../../ui";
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

export default async function DocumentPage({ params, searchParams }: PageProps<"/w/[workspaceId]/d/[fileId]">) {
  const { session } = await requireEmployee();
  const { workspaceId, fileId } = await params;
  const sp = await searchParams;
  const [doc, versions] = await Promise.all([
    apiGet<Schemas["Document"]>(session.principalId, `/v1/files/${fileId}`),
    apiGet<Schemas["VersionList"]>(session.principalId, `/v1/files/${fileId}/versions`),
  ]);
  const here = `/w/${workspaceId}/d/${fileId}`;
  const eff = doc.effectiveRevision;
  const hidden = (
    <>
      <CsrfField token={session.csrfToken} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="fileId" value={fileId} />
      <input type="hidden" name="back" value={here} />
    </>
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap gap-1">
          {doc.breadcrumbs.map((b, i) => (
            <li key={b.id} className="flex gap-1">
              {i > 0 && <span aria-hidden>/</span>}
              <Link href={`/w/${workspaceId}/f/${b.id}`}>{b.name}</Link>
            </li>
          ))}
        </ol>
      </nav>
      <h1 className="mt-2 text-xl font-semibold">{doc.name}</h1>
      <Banner code={sp.error} />

      <section aria-labelledby="current-heading" className="mt-4 rounded border border-border p-4">
        <h2 id="current-heading" className="font-medium">
          Current approved revision
        </h2>
        {eff ? (
          <div className="mt-2 flex flex-wrap items-center gap-6 text-sm">
            <span>Revision {eff.number}</span>
            <span>{formatBytes(eff.byteSize)}</span>
            <span>{eff.mediaType ?? "unknown type"}</span>
            {eff.approvedAt && <span>Approved {formatDate(eff.approvedAt)}</span>}
            <DownloadButton fileId={fileId} versionId={eff.id} csrfToken={session.csrfToken} label="Download current revision" />
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">No revision of this document has been approved yet.</p>
        )}
      </section>

      {doc.access.canWrite && (
        <>
          <Uploader
            workspaceId={workspaceId}
            folderId={doc.folderId}
            fileId={fileId}
            expectedEffectiveRevisionId={eff?.id ?? null}
            heading="Upload a new revision"
            csrfToken={session.csrfToken}
            principalId={session.principalId}
          />
          <form action={trashDocument} className="mt-4">
            {hidden}
            <input type="hidden" name="folderId" value={doc.folderId} />
            <button type="submit" className={secondary}>
              Move to trash
            </button>
          </form>
        </>
      )}

      <table className="mt-8 w-full text-left text-sm">
        <caption className="mb-2 text-left font-medium">Revision history</caption>
        <thead className="border-b border-border text-muted">
          <tr>
            <th scope="col" className="py-2">Revision</th>
            <th scope="col">State</th>
            <th scope="col">Author</th>
            <th scope="col">Size</th>
            <th scope="col">Recorded</th>
            <th scope="col">Approved</th>
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {versions.items.map((v) => (
            <tr key={v.id} className="border-b border-border align-top">
              <td className="py-2">
                {v.number ?? "—"}
                {v.restoredFrom && <span className="block text-xs text-muted">restored from {v.restoredFrom.number}</span>}
              </td>
              <td>
                {STATE_LABEL[v.state] ?? v.state}
                {v.holdReason && <span className="block text-xs text-muted">{HOLD_LABEL[v.holdReason] ?? v.holdReason}</span>}
              </td>
              <td>{v.author.displayName}</td>
              <td>{formatBytes(v.byteSize)}</td>
              <td>{formatDate(v.registeredAt ?? v.createdAt)}</td>
              <td>{v.approvedAt ? formatDate(v.approvedAt) : "—"}</td>
              <td className="flex flex-col items-start gap-1 py-2">
                {v.downloadable && <DownloadButton fileId={fileId} versionId={v.id} csrfToken={session.csrfToken} label="Download" />}
                {doc.access.canWrite && v.downloadable && !v.isEffective && (
                  <form action={restoreVersion}>
                    {hidden}
                    <input type="hidden" name="versionId" value={v.id} />
                    <input type="hidden" name="expectedEffectiveRevisionId" value={eff?.id ?? ""} />
                    <input type="hidden" name="idem" value={randomUUID()} />
                    <button type="submit" className="underline" aria-label={`Restore revision ${v.number} as a new draft`}>
                      Restore as new draft
                    </button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
