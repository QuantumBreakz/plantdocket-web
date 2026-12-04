import { UserPlus } from "lucide-react";
import { apiResult, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import { Avatar, Banner, CsrfField, StatusBadge, button, chromeBar, fieldLabel, input, panel, secondary, select, statusToneFor } from "../../../ui";
import { addMember, removeMember, setMemberRole } from "../actions";

const ROLES = [
  { value: "viewer", label: "Viewer" },
  { value: "contributor", label: "Contributor" },
  { value: "admin", label: "Admin" },
] as const;

export default async function MembersPage({ params, searchParams }: PageProps<"/w/[workspaceId]/members">) {
  const { session } = await requireEmployee();
  const { workspaceId } = await params;
  const sp = await searchParams;
  const here = `/w/${workspaceId}/members`;
  const r = await apiResult<{ items: Schemas["Member"][] }>(session.principalId, `/v1/workspaces/${workspaceId}/members`);
  if (!r.ok) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-ink">Members</h1>
        <Banner code={r.status === 403 ? "forbidden" : r.code} />
      </main>
    );
  }
  const hidden = (
    <>
      <CsrfField token={session.csrfToken} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="back" value={here} />
    </>
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="border-b border-ink pb-4">
        <p className="text-[13px] font-medium text-brand">Workspace access control</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-ink">Members</h1>
      </div>

      <Banner code={sp.error} />

      <form action={addMember} className={`${panel} mt-5 flex flex-wrap items-end gap-3 p-5`}>
        {hidden}
        <label className="flex min-w-[240px] flex-1 flex-col gap-1.5">
          <span className={fieldLabel}>Email of an existing account</span>
          <input name="email" type="email" required placeholder="name@plantdocket.test" className={input} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Role</span>
          <select name="role" defaultValue="viewer" className={select}>
            {ROLES.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={button}>
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Add member
        </button>
      </form>

      <div className={`${panel} mt-6 overflow-hidden`}>
        <div className={`${chromeBar} flex items-center justify-between text-[12px]`}>
          <span className="font-semibold text-ink">Directory</span>
          <span className="font-mono text-[11px] tabular-nums text-muted">
            {r.data.items.length} {r.data.items.length === 1 ? "member" : "members"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <caption className="sr-only">Workspace members</caption>
            <thead className="border-b border-border bg-chrome/60 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5">Name</th>
                <th scope="col" className="px-3 py-2.5">Email</th>
                <th scope="col" className="px-3 py-2.5">Account</th>
                <th scope="col" className="px-3 py-2.5">Role</th>
                <th scope="col" className="px-4 py-2.5 text-right">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {r.data.items.map((m) => (
                <tr key={m.principalId} className="transition-colors duration-100 hover:bg-row-hover">
                  <td className="px-4 py-3">
                    <div className="inline-flex items-center gap-2.5">
                      <Avatar name={m.displayName} tone="light" />
                      <span className="font-medium text-ink">{m.displayName}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-muted">{m.email}</td>
                  <td className="px-3 py-3 capitalize">
                    <StatusBadge label={m.status} tone={statusToneFor(m.status)} dot={m.status !== "disabled"} />
                  </td>
                  <td className="px-3 py-2.5">
                    <form action={setMemberRole} className="flex items-center gap-2">
                      {hidden}
                      <input type="hidden" name="principalId" value={m.principalId} />
                      <select name="role" defaultValue={m.role} aria-label={`Role for ${m.displayName}`} className={select}>
                        {ROLES.map((role) => (
                          <option key={role.value} value={role.value}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                      <button type="submit" className={secondary}>
                        Save
                      </button>
                    </form>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <form action={removeMember}>
                      {hidden}
                      <input type="hidden" name="principalId" value={m.principalId} />
                      <button
                        type="submit"
                        className="text-[13px] font-medium text-danger underline-offset-4 transition-colors hover:underline cursor-pointer"
                        aria-label={`Remove ${m.displayName}`}
                      >
                        Remove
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
