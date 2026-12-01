import Link from "next/link";
import { apiResult, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import { Banner, CsrfField, button, input } from "../../../../../ui";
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
      <main className="mx-auto w-full max-w-3xl px-6 py-8">
        <h1 className="text-xl font-semibold">Folder permissions</h1>
        <Banner code={failed.status === 403 ? "forbidden" : failed.status === 404 ? "not_found" : failed.code} />
      </main>
    );
  }
  const local = new Map(policy.data.grants.map((g) => [g.principalId, g.role]));

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-8">
      <Link href={`/w/${workspaceId}/f/${folderId}`} className="text-sm underline">
        Back to folder
      </Link>
      <h1 className="mt-2 text-xl font-semibold">Permissions: {policy.data.name}</h1>
      <p className="mt-1 text-sm text-muted">
        Folders inherit access from their parent. A restricted folder starts with no access; grants below add it back. Grants never
        exceed a person&apos;s workspace role. Managing permissions does not give you access to the folder&apos;s documents.
      </p>
      <Banner code={sp.error} />
      <form action={savePermissions} className="mt-6 flex flex-col gap-4">
        <CsrfField token={session.csrfToken} />
        <input type="hidden" name="workspaceId" value={workspaceId} />
        <input type="hidden" name="folderId" value={folderId} />
        <input type="hidden" name="policyRevision" value={policy.data.policyRevision} />
        <input type="hidden" name="back" value={here} />
        {!policy.data.isRoot && (
          <label className="flex items-center gap-2">
            <input type="checkbox" name="restricted" defaultChecked={policy.data.restricted} />
            Restrict this folder (stop inheriting access)
          </label>
        )}
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Local grants</caption>
          <thead className="border-b border-border text-muted">
            <tr>
              <th scope="col" className="py-2">Member</th>
              <th scope="col">Workspace role</th>
              <th scope="col">Grant on this folder</th>
            </tr>
          </thead>
          <tbody>
            {members.data.items
              .filter((m) => m.status === "active")
              .map((m) => (
                <tr key={m.principalId} className="border-b border-border">
                  <td className="py-2">{m.displayName}</td>
                  <td className="capitalize">{m.role}</td>
                  <td>
                    <select name="grant" defaultValue={local.has(m.principalId) ? `${m.principalId}:${local.get(m.principalId)}` : ""} aria-label={`Grant for ${m.displayName}`} className={input}>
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
        <label className="flex flex-col gap-1 text-sm">
          Reason (recorded in the audit trail)
          <input name="reason" maxLength={500} className={input} />
        </label>
        <div>
          <button type="submit" className={button}>
            Save permissions
          </button>
        </div>
      </form>
    </main>
  );
}
