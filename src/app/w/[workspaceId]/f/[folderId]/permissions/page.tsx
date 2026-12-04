import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { apiResult, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import { Avatar, Banner, CsrfField, RoleChip, button, chromeBar, fieldLabel, inlineLink, input, panel, select } from "../../../../../ui";
import { savePermissions } from "../../../actions";

const CHOICES = [
  { value: "", label: "Inherit" },
  { value: "none", label: "No access" },
  { value: "viewer", label: "Viewer" },
  { value: "contributor", label: "Contributor" },
];

export default async function PermissionsPage({ params, searchParams }: PageProps<"/w/[workspaceId]/f/[folderId]/permissions">) {
  const { session } = await requireEmployee();
  const { workspaceId, folderId } = await params;
  const sp = await searchParams;
  const here = `/w/${workspaceId}/f/${folderId}/permissions`;
  const [policy, members] = await Promise.all([
    apiResult<Schemas["FolderPolicy"]>(session.principalId, `/v1/workspaces/${workspaceId}/folders/${folderId}/permissions`),
    apiResult<{ items: Schemas["Member"][] }>(session.principalId, `/v1/workspaces/${workspaceId}/members`),
  ]);
  if (!policy.ok || !members.ok) {
    const failed = !policy.ok ? policy : (members as { status: number; code: string });
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-ink">Folder permissions</h1>
        <Banner code={failed.status === 403 ? "forbidden" : failed.status === 404 ? "not_found" : failed.code} />
      </main>
    );
  }
  const local = new Map(policy.data.grants.map((g) => [g.principalId, g.role]));

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <Link href={`/w/${workspaceId}/f/${folderId}`} className={`${inlineLink} inline-flex items-center gap-1.5`}>
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to folder
      </Link>

      <div className="mt-3 flex items-center gap-2.5 border-b border-ink pb-4">
        <Shield className="h-5 w-5 text-brand" aria-hidden="true" />
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-ink">Permissions: {policy.data.name}</h1>
      </div>

      <p className="mt-4 rounded-[3px] border border-border border-l-2 border-l-brand bg-canvas px-4 py-3 text-[13px] leading-relaxed text-ink/80">
        Folders inherit access from their parent. A restricted folder starts with no access; grants below add it back. Grants never
        exceed a person&apos;s workspace role. Managing permissions does not give you access to the folder&apos;s documents.
      </p>

      <Banner code={sp.error} />

      <form action={savePermissions} className="mt-6 flex flex-col gap-5">
        <CsrfField token={session.csrfToken} />
        <input type="hidden" name="workspaceId" value={workspaceId} />
        <input type="hidden" name="folderId" value={folderId} />
        <input type="hidden" name="policyRevision" value={policy.data.policyRevision} />
        <input type="hidden" name="back" value={here} />

        {!policy.data.isRoot && (
          <label className={`${panel} flex items-center gap-3 px-4 py-3.5 text-sm font-medium text-ink cursor-pointer`}>
            <input
              type="checkbox"
              name="restricted"
              defaultChecked={policy.data.restricted}
              className="h-4 w-4 accent-brand"
            />
            Restrict this folder (stop inheriting access)
          </label>
        )}

        <div className={`${panel} overflow-hidden`}>
          <div className={`${chromeBar} flex items-center justify-between text-[12px]`}>
            <span className="font-semibold text-ink">Member grants</span>
            <span className="font-mono text-[11px] tabular-nums text-muted">
              Policy rev {policy.data.policyRevision}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <caption className="sr-only">Local grants</caption>
              <thead className="border-b border-border bg-chrome/60 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Member</th>
                  <th scope="col" className="px-3 py-2.5">Workspace role</th>
                  <th scope="col" className="px-4 py-2.5">Grant on this folder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {members.data.items
                  .filter((m) => m.status === "active")
                  .map((m) => (
                    <tr key={m.principalId} className="transition-colors duration-100 hover:bg-row-hover">
                      <td className="px-4 py-3">
                        <div className="inline-flex items-center gap-2.5">
                          <Avatar name={m.displayName} tone="light" />
                          <span className="font-medium text-ink">{m.displayName}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <RoleChip role={m.role} />
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          name="grant"
                          defaultValue={local.has(m.principalId) ? `${m.principalId}:${local.get(m.principalId)}` : ""}
                          aria-label={`Grant for ${m.displayName}`}
                          className={select}
                        >
                          {CHOICES.map((c) => (
                            <option key={c.label} value={c.value ? `${m.principalId}:${c.value}` : ""}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={`${panel} flex flex-col gap-4 p-5`}>
          <label className="flex flex-col gap-1.5">
            <span className={fieldLabel}>Reason (recorded in the audit trail)</span>
            <input name="reason" maxLength={500} placeholder="e.g. Limit HR drafts to HR and plant admin" className={input} />
          </label>
          <div>
            <button type="submit" className={button}>
              Save permissions
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
