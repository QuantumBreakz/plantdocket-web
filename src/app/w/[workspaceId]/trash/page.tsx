import { apiGet } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import type { paths } from "@/generated/plantdocket-api";
import { Banner, CsrfField, formatDate } from "../../../ui";
import { restoreFromTrash } from "../actions";

type Trash = paths["/v1/workspaces/{workspaceId}/trash"]["get"]["responses"]["200"]["content"]["application/json"];

export default async function TrashPage({ params, searchParams }: PageProps<"/w/[workspaceId]/trash">) {
  const { session } = await requireEmployee();
  const { workspaceId } = await params;
  const sp = await searchParams;
  const trash = await apiGet<Trash>(session.principalId, `/v1/workspaces/${workspaceId}/trash`);

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-8">
      <h1 className="text-xl font-semibold">Trash</h1>
      <p className="mt-1 text-sm text-muted">Documents you can manage that were moved to the trash. Restoring brings back the last approved revision; earlier guest links stay closed.</p>
      <Banner code={sp.error} />
      <table className="mt-6 w-full text-left text-sm">
        <caption className="sr-only">Trashed documents</caption>
        <thead className="border-b border-border text-muted">
          <tr>
            <th scope="col" className="py-2">Name</th>
            <th scope="col">Trashed</th>
            <th scope="col">By</th>
            <th scope="col">Deleted permanently after</th>
            <th scope="col">
              <span className="sr-only">Restore</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {trash.items.length === 0 && (
            <tr>
              <td colSpan={5} className="py-6 text-muted">
                The trash is empty.
              </td>
            </tr>
          )}
          {trash.items.map((t) => (
            <tr key={t.id} className="border-b border-border">
              <td className="py-2">{t.name}</td>
              <td>{formatDate(t.trashedAt)}</td>
              <td>{t.trashedBy ?? "—"}</td>
              <td>{formatDate(t.purgeAfter)}</td>
              <td>
                <form action={restoreFromTrash}>
                  <CsrfField token={session.csrfToken} />
                  <input type="hidden" name="workspaceId" value={workspaceId} />
                  <input type="hidden" name="fileId" value={t.id} />
                  <input type="hidden" name="back" value={`/w/${workspaceId}/trash`} />
                  <button type="submit" className="underline" aria-label={`Restore ${t.name}`}>
                    Restore
                  </button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
