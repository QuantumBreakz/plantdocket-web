"use server";

import { redirect } from "next/navigation";
import { apiResult, type Schemas } from "@/server/api";
import { requireMutation } from "@/server/auth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function field(form: FormData, name: string): string {
  return String(form.get(name) ?? "");
}

function id(form: FormData, name: string): string {
  const v = field(form, name);
  if (!UUID.test(v)) throw new Error(`invalid ${name}`);
  return v;
}

/** Return to an in-app page only (no open redirects), optionally with an error code. */
function back(form: FormData, error?: string): never {
  const target = field(form, "back");
  const safe = target.startsWith("/w/") && !target.startsWith("//") ? target.split("?")[0]! : "/";
  redirect(error ? `${safe}?error=${encodeURIComponent(error)}` : safe);
}

export async function createFolder(form: FormData) {
  const session = await requireMutation(form);
  const ws = id(form, "workspaceId");
  const r = await apiResult<Schemas["FolderCreated"]>(session.principalId, `/v1/workspaces/${ws}/folders`, {
    method: "POST",
    body: { parentId: id(form, "parentId"), name: field(form, "name") },
    idempotencyKey: field(form, "idem") || undefined,
  });
  if (!r.ok) back(form, r.code);
  redirect(`/w/${ws}/f/${r.data.id}`);
}

export async function renameFolder(form: FormData) {
  const session = await requireMutation(form);
  const ws = id(form, "workspaceId");
  const r = await apiResult(session.principalId, `/v1/workspaces/${ws}/folders/${id(form, "folderId")}`, {
    method: "PATCH",
    body: { name: field(form, "name"), recordVersion: Number(field(form, "recordVersion")) },
  });
  back(form, r.ok ? undefined : r.code);
}

export async function savePermissions(form: FormData) {
  const session = await requireMutation(form);
  const ws = id(form, "workspaceId");
  const grants = form
    .getAll("grant")
    .map(String)
    .map((v) => v.split(":"))
    .filter(([pid, role]) => UUID.test(pid ?? "") && ["none", "viewer", "contributor"].includes(role ?? ""))
    .map(([principalId, role]) => ({ principalId: principalId!, role: role as "none" | "viewer" | "contributor" }));
  const r = await apiResult(session.principalId, `/v1/workspaces/${ws}/folders/${id(form, "folderId")}/permissions`, {
    method: "PUT",
    body: {
      policyRevision: Number(field(form, "policyRevision")),
      restricted: form.get("restricted") === "on",
      grants,
      reason: field(form, "reason").slice(0, 500) || undefined,
    },
  });
  back(form, r.ok ? "saved" : r.code);
}

export async function addMember(form: FormData) {
  const session = await requireMutation(form);
  const ws = id(form, "workspaceId");
  const found = await apiResult<{ principalId: string }>(
    session.principalId,
    `/v1/workspaces/${ws}/principals?email=${encodeURIComponent(field(form, "email").slice(0, 320))}`,
  );
  if (!found.ok) back(form, found.code);
  const r = await apiResult(session.principalId, `/v1/workspaces/${ws}/members/${found.data.principalId}`, {
    method: "PUT",
    body: { role: field(form, "role") },
  });
  back(form, r.ok ? undefined : r.code);
}

export async function setMemberRole(form: FormData) {
  const session = await requireMutation(form);
  const ws = id(form, "workspaceId");
  const r = await apiResult(session.principalId, `/v1/workspaces/${ws}/members/${id(form, "principalId")}`, {
    method: "PUT",
    body: { role: field(form, "role") },
  });
  back(form, r.ok ? undefined : r.code);
}

export async function removeMember(form: FormData) {
  const session = await requireMutation(form);
  const ws = id(form, "workspaceId");
  const r = await apiResult(session.principalId, `/v1/workspaces/${ws}/members/${id(form, "principalId")}`, { method: "DELETE" });
  back(form, r.ok ? undefined : r.code);
}

// ---------- F05 documents ----------

export async function restoreVersion(form: FormData) {
  const session = await requireMutation(form);
  const effective = field(form, "expectedEffectiveRevisionId");
  const r = await apiResult(session.principalId, `/v1/files/${id(form, "fileId")}/versions/${id(form, "versionId")}:restore`, {
    method: "POST",
    body: { expectedEffectiveRevisionId: UUID.test(effective) ? effective : null },
    idempotencyKey: field(form, "idem") || undefined,
  });
  back(form, r.ok ? "restored" : r.code);
}

export async function trashDocument(form: FormData) {
  const session = await requireMutation(form);
  const r = await apiResult(session.principalId, `/v1/files/${id(form, "fileId")}:trash`, { method: "POST" });
  if (!r.ok) back(form, r.code);
  redirect(`/w/${id(form, "workspaceId")}/f/${id(form, "folderId")}?error=trashed`);
}

export async function restoreFromTrash(form: FormData) {
  const session = await requireMutation(form);
  const r = await apiResult<{ folderId: string }>(session.principalId, `/v1/files/${id(form, "fileId")}:restore-from-trash`, { method: "POST", body: {} });
  if (!r.ok) back(form, r.code);
  redirect(`/w/${id(form, "workspaceId")}/d/${id(form, "fileId")}`);
}
