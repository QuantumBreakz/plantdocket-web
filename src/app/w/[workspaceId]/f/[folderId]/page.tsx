import { randomUUID } from "node:crypto";
import Link from "next/link";
import { apiGet, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import { Banner, CsrfField, button, formatBytes, formatDate, input, secondary } from "../../../../ui";
import { createFolder, renameFolder } from "../../actions";
import { Uploader } from "./uploader";

export default async function FolderPage({ params, searchParams }: PageProps<"/w/[workspaceId]/f/[folderId]">) {
  const { session } = await requireEmployee();
  const { workspaceId, folderId } = await params;
  const sp = await searchParams;
  const cursor = typeof sp.cursor === "string" ? sp.cursor : undefined;
  const base = `/v1/workspaces/${workspaceId}/folders/${folderId}`;
  const [folder, page] = await Promise.all([
    apiGet<Schemas["Folder"]>(session.principalId, base),
    apiGet<Schemas["CatalogPage"]>(session.principalId, `${base}/children${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`),
  ]);
  const here = `/w/${workspaceId}/f/${folderId}`;

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap gap-1">
          {folder.breadcrumbs.map((b, i) => (
            <li key={b.id} className="flex gap-1">
              {i > 0 && <span aria-hidden>/</span>}
              {b.id === folder.id ? <span aria-current="page">{b.name}</span> : <Link href={`/w/${workspaceId}/f/${b.id}`}>{b.name}</Link>}
            </li>
          ))}
        </ol>
      </nav>
      <div className="mt-2 flex items-center gap-3">
        <h1 className="text-xl font-semibold">{folder.name}</h1>
        {folder.restricted && <span className="rounded border border-border px-2 text-xs">Restricted</span>}
        {folder.access.canAdmin && (
          <Link href={`${here}/permissions`} className="ml-auto text-sm underline">
            Permissions
          </Link>
        )}
      </div>
      <Banner code={sp.error} />

      {folder.access.canWrite && (
        <div className="mt-4 flex flex-wrap gap-6">
          <form action={createFolder} className="flex items-end gap-2">
            <CsrfField token={session.csrfToken} />
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <input type="hidden" name="parentId" value={folderId} />
            <input type="hidden" name="back" value={here} />
            <input type="hidden" name="idem" value={randomUUID()} />
            <label className="flex flex-col gap-1 text-sm">
              New folder
              <input name="name" required maxLength={255} className={input} />
            </label>
            <button type="submit" className={button}>
              Create
            </button>
          </form>
          {!folder.isRoot && (
            <form action={renameFolder} className="flex items-end gap-2">
              <CsrfField token={session.csrfToken} />
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="folderId" value={folderId} />
              <input type="hidden" name="recordVersion" value={folder.recordVersion} />
              <input type="hidden" name="back" value={here} />
              <label className="flex flex-col gap-1 text-sm">
                Rename this folder
                <input name="name" required maxLength={255} defaultValue={folder.name} className={input} />
              </label>
              <button type="submit" className={secondary}>
                Rename
              </button>
            </form>
          )}
        </div>
      )}

      {folder.access.canWrite && <Uploader workspaceId={workspaceId} folderId={folderId} csrfToken={session.csrfToken} principalId={session.principalId} />}

      <table className="mt-6 w-full text-left text-sm">
        <caption className="sr-only">Contents of {folder.name}</caption>
        <thead className="border-b border-border text-muted">
          <tr>
            <th scope="col" className="py-2">Name</th>
            <th scope="col">Status</th>
            <th scope="col">Revision</th>
            <th scope="col">Type</th>
            <th scope="col">Size</th>
            <th scope="col">Updated</th>
          </tr>
        </thead>
        <tbody>
          {page.items.length === 0 && (
            <tr>
              <td colSpan={6} className="py-6 text-muted">
                This folder is empty.
              </td>
            </tr>
          )}
          {page.items.map((item) =>
            item.kind === "folder" ? (
              <tr key={item.id} className="border-b border-border">
                <td className="py-2">
                  <Link href={`/w/${workspaceId}/f/${item.id}`} className="font-medium underline-offset-4 hover:underline">
                    📁 {item.name}
                  </Link>
                </td>
                <td>Folder</td>
                <td />
                <td />
                <td />
                <td>{formatDate(item.updatedAt)}</td>
              </tr>
            ) : (
              <tr key={item.id} className="border-b border-border">
                <td className="py-2">
                  <Link href={`/w/${workspaceId}/d/${item.id}`} className="underline-offset-4 hover:underline">
                    {item.name}
                  </Link>
                </td>
                <td className="capitalize">{item.status}</td>
                <td>{item.effectiveRevision?.number ?? "—"}</td>
                <td>{item.effectiveRevision?.mediaType ?? "—"}</td>
                <td>{item.effectiveRevision ? formatBytes(item.effectiveRevision.byteSize) : "—"}</td>
                <td>{formatDate(item.updatedAt)}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      {page.nextCursor && (
        <Link href={`${here}?cursor=${encodeURIComponent(page.nextCursor)}`} className="mt-4 inline-block underline">
          Next page
        </Link>
      )}
    </main>
  );
}
