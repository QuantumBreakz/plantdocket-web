import { apiResult, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";
import { Banner, CsrfField, button, input, secondary } from "../../../ui";
import { addMember, removeMember, setMemberRole } from "../actions";

const ROLES = ["viewer", "contributor", "admin"] as const;

export default async function MembersPage({ params, searchParams }: PageProps<"/w/[workspaceId]/members">) {
  const { session } = await requireEmployee();
  const { workspaceId } = await params;
  const sp = await searchParams;
  const here = `/w/${workspaceId}/members`;
  const r = await apiResult<{ items: Schemas["Member"][] }>(session.principalId, `/v1/workspaces/${workspaceId}/members`);
  if (!r.ok) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-8">
        <h1 className="text-xl font-semibold">Members</h1>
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
    <main className="mx-auto w-full max-w-4xl px-6 py-8">
      <h1 className="text-xl font-semibold">Members</h1>
      <Banner code={sp.error} />
      <form action={addMember} className="mt-4 flex flex-wrap items-end gap-2">
        {hidden}
        <label className="flex flex-col gap-1 text-sm">
          Email of an existing account
          <input name="email" type="email" required className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Role
          <select name="role" defaultValue="viewer" className={input}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={button}>
          Add member
        </button>
      </form>

      <table className="mt-6 w-full text-left text-sm">
        <caption className="sr-only">Workspace members</caption>
        <thead className="border-b border-border text-muted">
          <tr>
            <th scope="col" className="py-2">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Account</th>
            <th scope="col">Role</th>
            <th scope="col">
              <span className="sr-only">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {r.data.items.map((m) => (
            <tr key={m.principalId} className="border-b border-border">
              <td className="py-2">{m.displayName}</td>
              <td>{m.email}</td>
              <td className="capitalize">{m.status}</td>
              <td>
                <form action={setMemberRole} className="flex gap-2">
                  {hidden}
                  <input type="hidden" name="principalId" value={m.principalId} />
                  <select name="role" defaultValue={m.role} aria-label={`Role for ${m.displayName}`} className={input}>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className={secondary}>
                    Save
                  </button>
                </form>
              </td>
              <td>
                <form action={removeMember}>
                  {hidden}
                  <input type="hidden" name="principalId" value={m.principalId} />
                  <button type="submit" className="underline" aria-label={`Remove ${m.displayName}`}>
                    Remove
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
