import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ChevronRight, FileText, Folder, FolderPlus, Lock, Pencil, Shield } from "lucide-react";
import { apiGet, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import {
  Banner,
  CsrfField,
  RoleChip,
  StatusBadge,
  button,
  fieldLabel,
  formatBytes,
  formatDate,
  formatMediaType,
  input,
  panel,
  secondary,
  statusToneFor,
} from "../../../../ui";
import { createFolder, renameFolder } from "../../actions";
import { Uploader } from "./uploader";

export default async function FolderPage({ params, searchParams }: PageProps<"/w/[workspaceId]/f/[folderId]">) {
  const { session } = await requireEmployee();
  const { workspaceId, folderId } = await params;
  const sp = await searchParams;
  const cursor = typeof sp.cursor === "string" ? sp.cursor : undefined;
  const base = `/v1/workspaces/${workspaceId}/folders/${folderId}`;
  const [workspace, folder, page] = await Promise.all([
    apiGet<Schemas["Workspace"]>(session.principalId, `/v1/workspaces/${workspaceId}`),
    apiGet<Schemas["Folder"]>(session.principalId, base),
    apiGet<Schemas["CatalogPage"]>(session.principalId, `${base}/children${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`),
  ]);

  // Inside subfolders, fetch root folders for the ProductMock left navigation rail (never duplicating root table links).
  const rootFolders = !folder.isRoot
    ? (await apiGet<Schemas["CatalogPage"]>(session.principalId, `/v1/workspaces/${workspaceId}/folders/${workspace.rootFolderId}/children`)).items.filter(
        (i) => i.kind === "folder",
      )
    : [];

  const here = `/w/${workspaceId}/f/${folderId}`;
  const folderCount = page.items.filter((i) => i.kind === "folder").length;
  const docCount = page.items.length - folderCount;
  const activeAncestorId = folder.breadcrumbs[1]?.id ?? folder.id;

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-7">
      <Banner code={sp.error} />

      {/* ProductMock-inspired elevated workbench window */}
      <div className="pd-workbench-shadow mt-2 overflow-hidden rounded-[3px] border border-black/10 bg-surface">
        {/* Top window chrome bar */}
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
                {folder.breadcrumbs.map((b) => (
                  <li key={b.id} className="inline-flex items-center gap-1">
                    <ChevronRight className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
                    {b.id === folder.id ? (
                      <span aria-current="page" className="font-semibold text-ink">
                        {b.name}
                      </span>
                    ) : (
                      <Link href={`/w/${workspaceId}/f/${b.id}`} className="transition-colors hover:text-brand">
                        {b.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {folder.restricted && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warn-bg px-2.5 py-0.5 text-[11px] font-semibold text-warn">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Restricted
              </span>
            )}
            {folder.access.canAdmin && (
              <Link href={`${here}/permissions`} className={secondary}>
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Permissions
              </Link>
            )}
          </div>
        </div>

        {/* 2-pane workbench body */}
        <div className="grid lg:grid-cols-[224px_1fr]">
          {/* Left rail: folder switcher on subfolders, site summary on root */}
          <aside className="hidden border-r border-border bg-surface lg:flex lg:flex-col lg:justify-between">
            <div className="p-3">
              {!folder.isRoot ? (
                <>
                  <p className="px-2.5 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-subtle">
                    Site folders
                  </p>
                  <div className="space-y-0.5">
                    {rootFolders.map((rf) => {
                      const active = rf.id === activeAncestorId;
                      return (
                        <Link
                          key={rf.id}
                          href={`/w/${workspaceId}/f/${rf.id}`}
                          className={`flex items-center gap-2.5 rounded-[3px] px-2.5 py-2 text-[12.5px] transition-colors ${
                            active
                              ? "bg-row-hover font-semibold text-ink"
                              : "font-medium text-ink/75 hover:bg-black/[0.03] hover:text-ink"
                          }`}
                        >
                          <Folder className={`h-3.5 w-3.5 shrink-0 ${active ? "text-brand" : "text-subtle"}`} aria-hidden="true" />
                          <span className="truncate">{rf.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="space-y-4 px-1.5 py-1">
                  <div>
                    <p className={fieldLabel}>Site overview</p>
                    <p className="mt-1.5 text-[14px] font-semibold text-ink">{workspace.name}</p>
                    <div className="mt-2">
                      <RoleChip role={workspace.role} />
                    </div>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 border-t border-border pt-3.5">
                    <div className="rounded-[2px] bg-canvas px-2.5 py-2">
                      <dt className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted">Folders</dt>
                      <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-ink">{folderCount}</dd>
                    </div>
                    <div className="rounded-[2px] bg-canvas px-2.5 py-2">
                      <dt className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted">Files</dt>
                      <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-ink">{docCount}</dd>
                    </div>
                  </dl>
                  <p className="border-t border-border pt-3 text-[11.5px] leading-relaxed text-muted">
                    Select any folder on the right to inspect controlled drawings, approved policies, and revision trails.
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-border bg-chrome/60 px-4 py-3 text-[11px] text-muted">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-subtle">Revision policy</p>
              <p className="mt-1 leading-snug">Effective approved copies remain active until a new revision passes review.</p>
            </div>
          </aside>

          {/* Right main pane */}
          <div className="min-w-0">
            {/* Folder heading + count header */}
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border bg-canvas/55 px-5 py-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-brand">
                  {folder.isRoot ? "Workspace root" : "Controlled folder"}
                </p>
                <h1 className="mt-0.5 text-[22px] font-semibold leading-tight tracking-[-0.03em] text-ink">{folder.name}</h1>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-muted">
                {page.items.length} {page.items.length === 1 ? "item" : "items"}
              </span>
            </div>

            {/* Catalog table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <caption className="sr-only">Contents of {folder.name}</caption>
                <thead className="border-b border-border bg-chrome/60 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-2.5">Name</th>
                    <th scope="col" className="px-3 py-2.5">Status</th>
                    <th scope="col" className="px-3 py-2.5">Revision</th>
                    <th scope="col" className="px-3 py-2.5">Type</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Size</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {page.items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-12 text-center text-sm text-muted">
                        This folder is empty.
                      </td>
                    </tr>
                  )}
                  {page.items.map((item) =>
                    item.kind === "folder" ? (
                      <tr key={item.id} className="transition-colors duration-100 hover:bg-row-hover">
                        <td className="px-5 py-3">
                          <Link href={`/w/${workspaceId}/f/${item.id}`} className="group inline-flex items-center gap-2.5 font-medium text-ink">
                            <Folder className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                            <span className="group-hover:text-brand group-hover:underline underline-offset-4">{item.name}</span>
                          </Link>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-muted">Folder</td>
                        <td className="px-3 py-3 whitespace-nowrap font-mono text-xs text-subtle">—</td>
                        <td className="px-3 py-3 whitespace-nowrap text-subtle">—</td>
                        <td className="px-3 py-3 whitespace-nowrap text-right font-mono text-xs text-subtle">—</td>
                        <td className="px-5 py-3 whitespace-nowrap text-right font-mono text-xs tabular-nums text-muted">
                          {formatDate(item.updatedAt)}
                        </td>
                      </tr>
                    ) : (
                      <tr key={item.id} className="transition-colors duration-100 hover:bg-row-hover">
                        <td className="px-5 py-3">
                          <Link href={`/w/${workspaceId}/d/${item.id}`} className="group inline-flex items-center gap-2.5 text-ink">
                            <FileText className="h-4 w-4 shrink-0 text-muted group-hover:text-brand" aria-hidden="true" />
                            <span className="group-hover:text-brand group-hover:underline underline-offset-4">{item.name}</span>
                          </Link>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap capitalize">
                          <StatusBadge label={item.status} tone={statusToneFor(item.status)} dot />
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-mono text-xs tabular-nums text-ink">
                          {item.effectiveRevision?.number != null ? `Rev ${item.effectiveRevision.number}` : "—"}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] font-medium text-muted" title={item.effectiveRevision?.mediaType ?? undefined}>
                          {formatMediaType(item.effectiveRevision?.mediaType)}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-right font-mono text-xs tabular-nums text-muted">
                          {item.effectiveRevision ? formatBytes(item.effectiveRevision.byteSize) : "—"}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap text-right font-mono text-xs tabular-nums text-muted">
                          {formatDate(item.updatedAt)}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>

            {page.nextCursor && (
              <div className="flex justify-end border-t border-border bg-chrome/40 px-5 py-3">
                <Link href={`${here}?cursor=${encodeURIComponent(page.nextCursor)}`} className={secondary}>
                  Next page
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contributor actions docked cleanly below the workbench */}
      {folder.access.canWrite && (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className={`${panel} flex flex-col justify-between p-4`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FolderPlus className="h-4 w-4 text-brand" aria-hidden="true" />
                <span className="text-[13px] font-semibold text-ink">Folder actions</span>
              </div>
              <span className="font-mono text-[11px] text-muted">{folder.isRoot ? "Create subfolder" : "Create or rename"}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-4">
              <form action={createFolder} className="flex flex-1 flex-wrap items-end gap-2.5">
                <CsrfField token={session.csrfToken} />
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input type="hidden" name="parentId" value={folderId} />
                <input type="hidden" name="back" value={here} />
                <input type="hidden" name="idem" value={randomUUID()} />
                <label className="flex min-w-[180px] flex-1 flex-col gap-1.5">
                  <span className={fieldLabel}>New folder</span>
                  <input name="name" required maxLength={255} placeholder="Folder name" className={input} />
                </label>
                <button type="submit" className={button}>
                  <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Create
                </button>
              </form>

              {!folder.isRoot && (
                <form
                  action={renameFolder}
                  className="flex flex-1 flex-wrap items-end gap-2.5 border-t border-border pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4"
                >
                  <CsrfField token={session.csrfToken} />
                  <input type="hidden" name="workspaceId" value={workspaceId} />
                  <input type="hidden" name="folderId" value={folderId} />
                  <input type="hidden" name="recordVersion" value={folder.recordVersion} />
                  <input type="hidden" name="back" value={here} />
                  <label className="flex min-w-[160px] flex-1 flex-col gap-1.5">
                    <span className={fieldLabel}>Rename this folder</span>
                    <input name="name" required maxLength={255} defaultValue={folder.name} className={input} />
                  </label>
                  <button type="submit" className={secondary}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Rename
                  </button>
                </form>
              )}
            </div>
          </div>

          <Uploader workspaceId={workspaceId} folderId={folderId} csrfToken={session.csrfToken} principalId={session.principalId} compact />
        </div>
      )}
    </main>
  );
}
