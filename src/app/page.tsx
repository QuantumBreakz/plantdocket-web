import Link from "next/link";
import { requireEmployee } from "@/server/auth";
import { Header } from "./header";

export default async function WorkspacesPage() {
  const { session, me } = await requireEmployee();

  return (
    <>
      <Header me={me} csrfToken={session.csrfToken} />
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <h1 className="text-xl font-semibold">Workspaces</h1>
        {me.memberships.length === 0 ? (
          <p className="mt-4 text-muted">You are not a member of any workspace yet. Ask a workspace administrator for access.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border rounded border border-border">
            {me.memberships.map((m) => (
              <li key={m.workspaceId}>
                <Link href={`/w/${m.workspaceId}`} className="flex justify-between px-4 py-3 hover:bg-black/5 dark:hover:bg-white/5">
                  <span>{m.workspaceName}</span>
                  <span className="text-sm capitalize text-muted">{m.role}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
