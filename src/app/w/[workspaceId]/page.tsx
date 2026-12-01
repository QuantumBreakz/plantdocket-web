import { redirect } from "next/navigation";
import { apiGet, type Schemas } from "@/server/api";
import { requireEmployee } from "@/server/auth";

export default async function WorkspaceHome({ params }: PageProps<"/w/[workspaceId]">) {
  const { session } = await requireEmployee();
  const { workspaceId } = await params;
  const ws = await apiGet<Schemas["Workspace"]>(session.principalId, `/v1/workspaces/${workspaceId}`);
  redirect(`/w/${workspaceId}/f/${ws.rootFolderId}`);
}
