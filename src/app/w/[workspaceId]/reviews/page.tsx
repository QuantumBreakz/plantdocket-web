import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, FileText } from "lucide-react";
import { apiGet, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import { Banner, StatusBadge, button, chromeBar, formatDate, panel, secondary } from "../../../ui";

export default async function ReviewQueuePage({ params, searchParams }: PageProps<"/w/[workspaceId]/reviews">) {
  const { session } = await requireEmployee();
  const { workspaceId } = await params;
  const sp = await searchParams;
  const cursor = typeof sp.cursor === "string" ? sp.cursor : undefined;
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const page = await apiGet<Schemas["ReviewQueuePage"]>(
    session.principalId,
    `/v1/workspaces/${workspaceId}/review-queue${qs}`,
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="border-b border-ink pb-4">
        <p className="text-[13px] font-medium text-brand">Multi-step revision control</p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-ink">Pending reviews</h1>
          <span className="font-mono text-xs tabular-nums text-muted">
            {page.items.length} {page.items.length === 1 ? "item" : "items"} waiting for your decision
          </span>
        </div>
      </div>

      <Banner code={sp.error} />

      {page.items.length === 0 ? (
        <div className={`${panel} mt-6 flex flex-col items-center px-6 py-12 text-center`}>
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ok-bg text-ok">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-ink">Your approval queue is clear</h2>
          <p className="mt-1 max-w-md text-sm text-muted">
            Revisions assigned to your department step will appear here automatically, ordered oldest first.
          </p>
          <Link href={`/w/${workspaceId}`} className={`${secondary} mt-5`}>
            Browse workspace files
          </Link>
        </div>
      ) : (
        <div className={`${panel} mt-6 overflow-hidden`}>
          <div className={`${chromeBar} flex items-center justify-between text-[12px]`}>
            <span className="font-semibold text-ink">Assigned to you · Oldest first</span>
            <span className="font-mono text-[11px] text-muted">
              Only the final department approval updates the current copy
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <caption className="sr-only">Pending review queue</caption>
              <thead className="border-b border-border bg-chrome/60 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Document</th>
                  <th scope="col" className="px-3 py-2.5">Revision</th>
                  <th scope="col" className="px-3 py-2.5">Active step</th>
                  <th scope="col" className="px-3 py-2.5">Submitted by</th>
                  <th scope="col" className="px-3 py-2.5">Waiting since</th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {page.items.map((item) => (
                  <tr key={item.reviewId} className="transition-colors duration-100 hover:bg-row-hover">
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/w/${workspaceId}/d/${item.document.id}`}
                        className="group inline-flex items-start gap-2.5"
                      >
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                        <div>
                          <span className="font-semibold text-ink group-hover:text-brand group-hover:underline">
                            {item.document.name}
                          </span>
                          {item.document.siteReference && (
                            <span className="mt-0.5 block font-mono text-[11px] text-subtle">
                              {item.document.siteReference}
                            </span>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap font-mono text-xs font-semibold tabular-nums text-ink">
                      Rev {item.revision.number}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <StatusBadge
                        label={`Step ${item.step.number}/${item.totalSteps} · ${item.step.name}`}
                        tone="warn"
                        dot
                      />
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap text-ink">{item.submitter}</td>
                    <td className="px-3 py-3.5 whitespace-nowrap font-mono text-xs tabular-nums text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
                        {formatDate(item.stepActiveSince)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <Link href={`/w/${workspaceId}/d/${item.document.id}`} className={button}>
                        Inspect &amp; decide
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {page.nextCursor && (
            <div className="flex justify-end border-t border-border bg-chrome/40 px-4 py-3">
              <Link
                href={`/w/${workspaceId}/reviews?cursor=${encodeURIComponent(page.nextCursor)}`}
                className={secondary}
              >
                Next page
              </Link>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
