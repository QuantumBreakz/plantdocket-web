import { randomUUID } from "node:crypto";
import { Folder, GitBranch, ShieldCheck, Tag } from "lucide-react";
import { apiResult, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import {
  Avatar,
  Banner,
  CsrfField,
  StatusBadge,
  button,
  chromeBar,
  fieldLabel,
  formatDate,
  input,
  panel,
  secondary,
  select,
} from "../../../ui";
import { addTemplateVersion, assignApprovalTemplate, createApprovalTemplate } from "../actions";
import { TemplateBuilder } from "./template-builder";

export default async function ApprovalsPage({ params, searchParams }: PageProps<"/w/[workspaceId]/approvals">) {
  const { session } = await requireEmployee();
  const { workspaceId } = await params;
  const sp = await searchParams;
  const here = `/w/${workspaceId}/approvals`;

  const catalogRes = await apiResult<Schemas["ApprovalTemplateCatalog"]>(
    session.principalId,
    `/v1/workspaces/${workspaceId}/approval-templates`,
  );

  if (!catalogRes.ok) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-ink">Approvals</h1>
        <Banner code={catalogRes.status === 403 ? "forbidden" : catalogRes.code} />
      </main>
    );
  }

  const [membersRes, wsRes] = await Promise.all([
    apiResult<{ items: Schemas["Member"][] }>(session.principalId, `/v1/workspaces/${workspaceId}/members`),
    apiResult<Schemas["Workspace"]>(session.principalId, `/v1/workspaces/${workspaceId}`),
  ]);

  const activeMembers = (membersRes.ok ? membersRes.data.items : []).filter((m) => m.status === "active");
  const rootFolder = wsRes.ok ? { id: wsRes.data.rootFolderId, name: `${wsRes.data.name} (workspace root)` } : null;

  let childFolders: Array<{ id: string; name: string }> = [];
  if (wsRes.ok) {
    const childrenRes = await apiResult<Schemas["CatalogPage"]>(
      session.principalId,
      `/v1/workspaces/${workspaceId}/folders/${wsRes.data.rootFolderId}/children?limit=100`,
    );
    if (childrenRes.ok) {
      childFolders = childrenRes.data.items
        .filter((i): i is Extract<Schemas["CatalogItem"], { kind: "folder" }> => i.kind === "folder")
        .map((f) => ({ id: f.id, name: f.name }));
    }
  }

  const folderOptions = [...(rootFolder ? [rootFolder] : []), ...childFolders];
  const { templates, assignments } = catalogRes.data;

  const allVersions = templates.flatMap((t) =>
    t.versions.map((v) => ({
      id: v.id,
      label: `${t.name} · v${v.version} (${v.steps.map((s) => s.name).join(" → ")})`,
    })),
  );
  const versionLabelById = new Map(allVersions.map((v) => [v.id, v.label]));

  const assignedFolderKeys = new Set(assignments.filter((a) => a.scopeType === "folder").map((a) => a.scopeId));
  const unassignedFolders = folderOptions.filter((f) => !assignedFolderKeys.has(f.id));

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="border-b border-ink pb-4">
        <p className="text-[13px] font-medium text-brand">Release governance &amp; routing</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-ink">Approval templates &amp; routes</h1>
        <p className="mt-1 text-sm text-muted">
          Ordered multi-department sign-off templates. Updating a template publishes a new immutable version; in-flight reviews keep the snapshot they started with.
        </p>
      </div>

      <Banner code={sp.error} />

      {/* Section 1: Routing assignments */}
      <section aria-labelledby="routing-heading" className={`${panel} mt-6 overflow-hidden`}>
        <div className={`${chromeBar} flex items-center justify-between text-[12px]`}>
          <h2 id="routing-heading" className="inline-flex items-center gap-2 font-semibold text-ink">
            <GitBranch className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            Active approval routes
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-muted">
            Nearest folder route wins, then document category
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <caption className="sr-only">Approval template assignments</caption>
            <thead className="border-b border-border bg-chrome/60 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5">Scope</th>
                <th scope="col" className="px-3 py-2.5">Target</th>
                <th scope="col" className="px-3 py-2.5">Assigned template version</th>
                <th scope="col" className="px-4 py-2.5 text-right">Rev</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {assignments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-sm text-muted">
                    No folder or category routes are assigned yet. Assign one below so contributors can submit drafts for review.
                  </td>
                </tr>
              ) : (
                assignments.map((a) => (
                  <tr key={`${a.scopeType}:${a.scopeId}`} className="transition-colors hover:bg-row-hover">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge label={a.scopeType === "folder" ? "Folder" : "Category"} tone="neutral" />
                    </td>
                    <td className="px-3 py-3 font-medium text-ink">
                      <span className="inline-flex items-center gap-1.5">
                        {a.scopeType === "folder" ? (
                          <Folder className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                        ) : (
                          <Tag className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                        )}
                        {a.label ?? a.scopeId}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <form action={assignApprovalTemplate} className="flex flex-wrap items-center gap-2">
                        <CsrfField token={session.csrfToken} />
                        <input type="hidden" name="workspaceId" value={workspaceId} />
                        <input type="hidden" name="back" value={here} />
                        <input type="hidden" name="scopeType" value={a.scopeType} />
                        <input type="hidden" name="scopeId" value={a.scopeId} />
                        <input type="hidden" name="expectedRevision" value={String(a.revision)} />
                        <select
                          name="templateVersionId"
                          defaultValue={a.templateVersionId}
                          aria-label={`Template version for ${a.label ?? a.scopeId}`}
                          className={`${select} max-w-md`}
                        >
                          {allVersions.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className={secondary}>
                          Update route
                        </button>
                      </form>
                      {!versionLabelById.has(a.templateVersionId) && (
                        <p className="mt-1 font-mono text-[11px] text-subtle">{a.templateVersionId}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-muted">#{a.revision}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Add new folder or category assignment */}
        {allVersions.length > 0 && (
          <div className="grid gap-4 border-t border-border bg-chrome/40 p-5 md:grid-cols-2">
            {unassignedFolders.length > 0 && (
              <form action={assignApprovalTemplate} className="space-y-3 rounded-[2px] border border-border bg-surface p-4">
                <CsrfField token={session.csrfToken} />
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input type="hidden" name="back" value={here} />
                <input type="hidden" name="scopeType" value="folder" />
                <input type="hidden" name="expectedRevision" value="0" />
                <p className={fieldLabel}>Assign route to folder</p>
                <div className="flex flex-col gap-2.5">
                  <select name="scopeId" required className={select}>
                    {unassignedFolders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <select name="templateVersionId" required className={select}>
                    {allVersions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <div>
                    <button type="submit" className={button}>
                      Assign folder route
                    </button>
                  </div>
                </div>
              </form>
            )}

            <form action={assignApprovalTemplate} className="space-y-3 rounded-[2px] border border-border bg-surface p-4">
              <CsrfField token={session.csrfToken} />
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="back" value={here} />
              <input type="hidden" name="scopeType" value="category" />
              <input type="hidden" name="expectedRevision" value="0" />
              <p className={fieldLabel}>Assign route to category</p>
              <div className="flex flex-col gap-2.5">
                <input
                  name="scopeId"
                  type="text"
                  required
                  maxLength={60}
                  placeholder="e.g. Safety, Electrical, SOP"
                  className={input}
                />
                <select name="templateVersionId" required className={select}>
                  {allVersions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <div>
                  <button type="submit" className={button}>
                    Assign category route
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </section>

      {/* Section 2: Existing templates & immutable versions */}
      <section aria-labelledby="templates-heading" className="mt-8 space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="templates-heading" className="text-lg font-semibold tracking-[-0.02em] text-ink">
            Templates ({templates.length})
          </h2>
        </div>

        {templates.map((t) => {
          const latest = t.versions[0];
          return (
            <div key={t.id} className={`${panel} overflow-hidden`}>
              <div className={`${chromeBar} flex flex-wrap items-center justify-between gap-2 text-[12px]`}>
                <span className="inline-flex items-center gap-2 font-semibold text-ink">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  {t.name}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-muted">
                  Latest v{latest?.version ?? 1} · {t.versions.length} {t.versions.length === 1 ? "version" : "versions"}
                </span>
              </div>

              <div className="divide-y divide-border">
                {t.versions.map((v) => (
                  <div key={v.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-ink">Version {v.version}</span>
                      <span className="font-mono text-[11px] tabular-nums text-subtle">
                        Created {formatDate(v.createdAt)}
                      </span>
                    </div>
                    <ol className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {v.steps.map((s) => (
                        <li key={s.number} className="rounded-[2px] border border-border bg-chrome/40 p-3">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-ink font-mono text-[10px] font-bold text-white">
                              {s.number}
                            </span>
                            <span className="text-[13px] font-semibold text-ink">{s.name}</span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {s.approvers.map((a) => (
                              <span
                                key={a.id}
                                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface py-0.5 pl-0.5 pr-2 text-[11px] text-ink"
                              >
                                <Avatar name={a.displayName} tone="light" />
                                {a.displayName}
                              </span>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>

              {latest && activeMembers.length > 0 && (
                <details className="border-t border-border bg-chrome/35 px-4 py-3">
                  <summary className="text-xs font-semibold text-brand hover:text-ink cursor-pointer">
                    Publish version {latest.version + 1} for future submissions
                  </summary>
                  <div className="mt-4">
                    <TemplateBuilder
                      action={addTemplateVersion}
                      workspaceId={workspaceId}
                      csrfToken={session.csrfToken}
                      backPath={here}
                      members={activeMembers}
                      mode="version"
                      templateId={t.id}
                      initialSteps={latest.steps.map((s) => ({
                        name: s.name,
                        approvers: s.approvers.map((a) => a.id),
                      }))}
                      submitLabel={`Publish v${latest.version + 1}`}
                    />
                  </div>
                </details>
              )}
            </div>
          );
        })}
      </section>

      {/* Section 3: Create new template */}
      {activeMembers.length > 0 && (
        <section aria-labelledby="new-template-heading" className={`${panel} mt-8 overflow-hidden`}>
          <div className={`${chromeBar} text-[12px]`}>
            <h2 id="new-template-heading" className="font-semibold text-ink">
              Create new approval template
            </h2>
          </div>
          <div className="p-5">
            <TemplateBuilder
              action={createApprovalTemplate}
              workspaceId={workspaceId}
              csrfToken={session.csrfToken}
              backPath={here}
              members={activeMembers}
              mode="create"
              idemKey={randomUUID()}
              submitLabel="Create template"
            />
          </div>
        </section>
      )}
    </main>
  );
}
