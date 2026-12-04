import { FileText, RotateCcw } from "lucide-react";
import { apiGet } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import type { paths } from "@/generated/plantdocket-api";
import { Banner, CsrfField, chromeBar, formatDate, panel, secondary } from "../../../ui";
import { restoreFromTrash } from "../actions";

type Trash = paths["/v1/workspaces/{workspaceId}/trash"]["get"]["responses"]["200"]["content"]["application/json"];

export default async function TrashPage({ params, searchParams }: PageProps<"/w/[workspaceId]/trash">) {
  const { session } = await requireEmployee();
  const { workspaceId } = await params;
  const sp = await searchParams;
  const trash = await apiGet<Trash>(session.principalId, `/v1/workspaces/${workspaceId}/trash`);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="border-b border-ink pb-4">
        <p className="text-[13px] font-medium text-brand">Retention queue</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-ink">Trash</h1>
      </div>

      <p className="mt-4 rounded-[3px] border border-border border-l-2 border-l-warn bg-canvas px-4 py-3 text-[13px] leading-relaxed text-ink/80">
        Documents you can manage that were moved to the trash. Restoring brings back the last approved revision; earlier guest links stay closed.
      </p>

      <Banner code={sp.error} />

      <div className={`${panel} mt-6 overflow-hidden`}>
        <div className={`${chromeBar} flex items-center justify-between text-[12px]`}>
          <span className="font-semibold text-ink">Trashed documents</span>
          <span className="font-mono text-[11px] tabular-nums text-muted">
            {trash.items.length} {trash.items.length === 1 ? "item" : "items"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <caption className="sr-only">Trashed documents</caption>
            <thead className="border-b border-border bg-chrome/60 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5">Name</th>
                <th scope="col" className="px-3 py-2.5">Trashed</th>
                <th scope="col" className="px-3 py-2.5">By</th>
                <th scope="col" className="px-3 py-2.5">Deleted permanently after</th>
                <th scope="col" className="px-4 py-2.5 text-right">
                  <span className="sr-only">Restore</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {trash.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted">
                    The trash is empty.
                  </td>
                </tr>
              )}
              {trash.items.map((t) => (
                <tr key={t.id} className="transition-colors duration-100 hover:bg-row-hover">
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-2.5 font-medium text-ink">
                      <FileText className="h-4 w-4 shrink-0 text-subtle" aria-hidden="true" />
                      {t.name}
                    </span>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap font-mono text-xs tabular-nums text-muted">{formatDate(t.trashedAt)}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-muted">{t.trashedBy ?? "—"}</td>
                  <td className="px-3 py-3 whitespace-nowrap font-mono text-xs tabular-nums text-danger">{formatDate(t.purgeAfter)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <form action={restoreFromTrash}>
                      <CsrfField token={session.csrfToken} />
                      <input type="hidden" name="workspaceId" value={workspaceId} />
                      <input type="hidden" name="fileId" value={t.id} />
                      <input type="hidden" name="back" value={`/w/${workspaceId}/trash`} />
                      <button type="submit" className={secondary} aria-label={`Restore ${t.name}`}>
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </button>
                    </form>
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
