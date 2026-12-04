"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderOpen, Search, Trash2, Users } from "lucide-react";
import { RoleChip } from "../../tokens";

type Props = {
  workspaceId: string;
  workspaceName: string;
  role: string;
};

export function WorkspaceNav({ workspaceId, workspaceName, role }: Props) {
  const pathname = usePathname();
  const base = `/w/${workspaceId}`;

  const isBrowse = pathname === base || pathname.startsWith(`${base}/f/`) || pathname.startsWith(`${base}/d/`);
  const isSearch = pathname.startsWith(`${base}/search`);
  const isTrash = pathname.startsWith(`${base}/trash`);
  const isMembers = pathname.startsWith(`${base}/members`);

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 border-b-2 py-2.5 text-[13px] font-medium transition-colors duration-150 ${
      active
        ? "border-brand text-ink"
        : "border-transparent text-muted hover:text-ink"
    }`;

  return (
    <nav aria-label="Workspace" className="border-b border-border bg-chrome">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-6 px-6">
        <span className="truncate py-2.5 pr-2 text-[13px] font-semibold tracking-[-0.015em] text-ink">
          {workspaceName}
        </span>
        <span aria-hidden="true" className="h-4 w-px bg-border" />
        <div className="flex items-center gap-5">
          <Link href={base} className={tabClass(isBrowse)}>
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Browse
          </Link>
          <Link href={`${base}/search`} className={tabClass(isSearch)}>
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            Search
          </Link>
          {role !== "viewer" && (
            <Link href={`${base}/trash`} className={tabClass(isTrash)}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Trash
            </Link>
          )}
          {role === "admin" && (
            <Link href={`${base}/members`} className={tabClass(isMembers)}>
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Members
            </Link>
          )}
        </div>
        <div className="ml-auto py-2">
          <RoleChip role={role} />
        </div>
      </div>
    </nav>
  );
}
