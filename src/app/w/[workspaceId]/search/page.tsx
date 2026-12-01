import Link from "next/link";
import { apiGet, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import { Banner, button, formatBytes, formatDate, input } from "../../../ui";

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
    <main className="mx-auto w-full max-w-5xl px-6 py-8">
      <h1 className="text-xl font-semibold">Search approved documents</h1>
      <Banner code={sp.error} />
      <form role="search" className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Name contains
          <input name="q" defaultValue={q} maxLength={200} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Media type
          <input name="type" defaultValue={type} placeholder="application/pdf" maxLength={200} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Approved from
          <input name="from" type="date" defaultValue={from} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Approved to
          <input name="to" type="date" defaultValue={to} className={input} />
        </label>
        <button type="submit" className={button}>
          Search
        </button>
      </form>

      {page && (
        <>
          <table className="mt-6 w-full text-left text-sm">
            <caption className="sr-only">Search results</caption>
            <thead className="border-b border-border text-muted">
              <tr>
                <th scope="col" className="py-2">Name</th>
                <th scope="col">Revision</th>
                <th scope="col">Type</th>
                <th scope="col">Size</th>
                <th scope="col">Approved</th>
              </tr>
            </thead>
            <tbody>
              {page.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-muted">
                    No approved documents match.
                  </td>
                </tr>
              )}
              {page.items.map((item) =>
                item.kind === "document" && item.effectiveRevision ? (
                  <tr key={item.id} className="border-b border-border">
                    <td className="py-2">
                      <Link href={`/w/${workspaceId}/f/${item.folderId}`} className="underline-offset-4 hover:underline">
                        {item.name}
                      </Link>
                    </td>
                    <td>{item.effectiveRevision.number ?? "—"}</td>
                    <td>{item.effectiveRevision.mediaType ?? "—"}</td>
                    <td>{formatBytes(item.effectiveRevision.byteSize)}</td>
                    <td>{formatDate(item.effectiveRevision.approvedAt)}</td>
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
          {page.nextCursor && (
            <Link href={`?${keep}&cursor=${encodeURIComponent(page.nextCursor)}`} className="mt-4 inline-block underline">
              Next page
            </Link>
          )}
        </>
      )}
    </main>
  );
}
