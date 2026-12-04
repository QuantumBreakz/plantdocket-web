import Link from "next/link";
import { FileText, Search } from "lucide-react";
import { apiGet, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import { Banner, button, chromeBar, fieldLabel, formatBytes, formatDate, formatMediaType, input, panel, secondary } from "../../../ui";

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function SearchPage({ params, searchParams }: PageProps<"/w/[workspaceId]/search">) {
  const { session } = await requireEmployee();
  const { workspaceId } = await params;
  const sp = await searchParams;
  const q = one(sp.q).slice(0, 200);
  const type = one(sp.type).slice(0, 200);
  const from = one(sp.from);
  const to = one(sp.to);
  const cursor = one(sp.cursor);

  const qs = new URLSearchParams();
  if (q) qs.set("q", q);
  if (type) qs.set("type", type);
  // Date inputs are calendar days; search treats them as UTC day boundaries (to is exclusive, so add a day).
  if (from) qs.set("from", `${from}T00:00:00Z`);
  if (to) qs.set("to", new Date(Date.parse(`${to}T00:00:00Z`) + 86_400_000).toISOString());
  const searched = q || type || from || to;
  const page = searched
    ? await apiGet<Schemas["CatalogPage"]>(session.principalId, `/v1/workspaces/${workspaceId}/search?${qs}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`)
    : null;
  const keep = new URLSearchParams({ q, type, from, to });

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="border-b border-ink pb-4">
        <p className="text-[13px] font-medium text-brand">Approved catalog lookup</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-ink">Search approved documents</h1>
      </div>

      <Banner code={sp.error} />

      <form role="search" className={`${panel} mt-5 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.1fr_0.9fr_0.9fr_auto] lg:items-end`}>
        <label className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Name contains</span>
          <input name="q" defaultValue={q} maxLength={200} placeholder="e.g. panel, floor plan" className={input} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Media type</span>
          <input name="type" defaultValue={type} placeholder="application/pdf" maxLength={200} className={input} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Approved from</span>
          <input name="from" type="date" defaultValue={from} className={input} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Approved to</span>
          <input name="to" type="date" defaultValue={to} className={input} />
        </label>
        <button type="submit" className={button}>
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          Search
        </button>
      </form>

      {page && (
        <>
          <div className={`${panel} mt-6 overflow-hidden`}>
            <div className={`${chromeBar} flex items-center justify-between text-[12px]`}>
              <span className="font-semibold text-ink">Results</span>
              <span className="font-mono text-[11px] tabular-nums text-muted">
                {page.items.length} {page.items.length === 1 ? "document" : "documents"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <caption className="sr-only">Search results</caption>
                <thead className="border-b border-border bg-chrome/60 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">Name</th>
                    <th scope="col" className="px-3 py-2.5">Revision</th>
                    <th scope="col" className="px-3 py-2.5">Type</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Size</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Approved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {page.items.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted">
                        No approved documents match.
                      </td>
                    </tr>
                  )}
                  {page.items.map((item) =>
                    item.kind === "document" && item.effectiveRevision ? (
                      <tr key={item.id} className="transition-colors duration-100 hover:bg-row-hover">
                        <td className="px-4 py-3">
                          <Link href={`/w/${workspaceId}/d/${item.id}`} className="group inline-flex items-center gap-2.5 text-ink">
                            <FileText className="h-4 w-4 shrink-0 text-muted group-hover:text-brand" aria-hidden="true" />
                            <span className="group-hover:text-brand group-hover:underline underline-offset-4">{item.name}</span>
                          </Link>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-mono text-xs tabular-nums text-ink">
                          {item.effectiveRevision.number != null ? `Rev ${item.effectiveRevision.number}` : "—"}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] font-medium text-muted" title={item.effectiveRevision.mediaType ?? undefined}>
                          {formatMediaType(item.effectiveRevision.mediaType)}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-right font-mono text-xs tabular-nums text-muted">
                          {formatBytes(item.effectiveRevision.byteSize)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right font-mono text-xs tabular-nums text-muted">
                          {formatDate(item.effectiveRevision.approvedAt)}
                        </td>
                      </tr>
                    ) : null,
                  )}
                </tbody>
              </table>
            </div>
          </div>
          {page.nextCursor && (
            <div className="mt-4 flex justify-end">
              <Link href={`?${keep}&cursor=${encodeURIComponent(page.nextCursor)}`} className={secondary}>
                Next page
              </Link>
            </div>
          )}
        </>
      )}
    </main>
  );
}
