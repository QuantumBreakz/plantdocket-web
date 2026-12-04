import { notFound } from "next/navigation";
import { requireEmployee } from "@/server/auth";
import { Header } from "../../header";
import { WorkspaceNav } from "./nav";

export default async function WorkspaceLayout({ children, params }: LayoutProps<"/w/[workspaceId]">) {
  const { session, me } = await requireEmployee();
  const { workspaceId } = await params;
  const membership = me.memberships.find((m) => m.workspaceId === workspaceId);
  if (!membership) notFound(); // conceal workspaces the employee cannot see

  return (
    <>
      <Header me={me} csrfToken={session.csrfToken} />
      <WorkspaceNav workspaceId={workspaceId} workspaceName={membership.workspaceName} role={membership.role} />
      <div className="flex-1">{children}</div>
    </>
  );
}
