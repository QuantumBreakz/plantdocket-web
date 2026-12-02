import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEmployee } from "@/server/auth";
import { Header } from "../../header";

export default async function WorkspaceLayout({ children, params }: LayoutProps<"/w/[workspaceId]">) {
  const { session, me } = await requireEmployee();
  const { workspaceId } = await params;
  const membership = me.memberships.find((m) => m.workspaceId === workspaceId);
  if (!membership) notFound(); // conceal workspaces the employee cannot see

  return (
    <>
      <Header me={me} csrfToken={session.csrfToken} />
      <nav aria-label="Workspace" className="flex items-center gap-6 border-b border-border px-6 py-2 text-sm">
        <span className="font-medium">{membership.workspaceName}</span>
        <Link href={`/w/${workspaceId}`} className="underline-offset-4 hover:underline">
          Browse
        </Link>
        <Link href={`/w/${workspaceId}/search`} className="underline-offset-4 hover:underline">
          Search
        </Link>
        {membership.role !== "viewer" && (
          <Link href={`/w/${workspaceId}/trash`} className="underline-offset-4 hover:underline">
            Trash
          </Link>
        )}
        {membership.role === "admin" && (
          <Link href={`/w/${workspaceId}/members`} className="underline-offset-4 hover:underline">
            Members
          </Link>
        )}
        <span className="ml-auto capitalize text-muted">{membership.role}</span>
      </nav>
      {children}
    </>
  );
}
