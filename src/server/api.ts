import "server-only";
import { notFound, redirect } from "next/navigation";
import type { components } from "@/generated/plantdocket-api";
import { callLibrary } from "./library";

export type Schemas = components["schemas"];
export type ApiFailure = { ok: false; status: number; code: string; message?: string; requestId?: string };
export type ApiResult<T> = { ok: true; status: number; data: T } | ApiFailure;

/** Call Library as the employee; returns a result for actions to report. 401 always means sign in again. */
export async function apiResult<T>(principalId: string, path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}): Promise<ApiResult<T>> {
  const res = await callLibrary(path, {
    method: init.method,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    principalId,
    idempotencyKey: init.idempotencyKey,
  });
  if (res.status === 401) redirect("/login");
  if (res.status === 204) return { ok: true, status: 204, data: undefined as T };
  const body = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true, status: res.status, data: body as T };
  return { ok: false, status: res.status, code: body.code ?? "unavailable", message: body.message, requestId: body.requestId };
}

/** For pages: concealed or missing resources render 404; other failures go to the error page. */
export async function apiGet<T>(principalId: string, path: string): Promise<T> {
  const r = await apiResult<T>(principalId, path);
  if (r.ok) return r.data;
  if (r.status === 404) notFound();
  if (r.status === 403) throw Object.assign(new Error("forbidden"), { status: 403 });
  throw new Error(`library ${path} failed: ${r.status} ${r.code} ${r.requestId ?? ""}`);
}

const MESSAGES: Record<string, string> = {
  name_conflict: "That name is already in use in this folder.",
  version_conflict: "Someone changed this folder. Refresh and try again.",
  invalid_name: "Names need 1-255 characters and cannot contain / \\ or control characters.",
  root_rename: "The workspace root folder cannot be renamed.",
  last_admin: "A workspace needs at least one administrator.",
  stale_policy: "Permissions changed since you loaded them. Review the current settings and save again.",
  grant_exceeds_role: "A folder grant cannot exceed the person's workspace role.",
  invalid_principal: "Grants can only name active members of this workspace.",
  duplicate_grant: "Each person can appear only once.",
  root_restricted: "The workspace root cannot be restricted.",
  not_found: "No active account uses that email.",
  forbidden: "You do not have permission to do that.",
  invalid_request: "Check the form and try again.",
  invalid_cursor: "That page link expired. Start again from the first page.",
  unavailable: "The service is temporarily unavailable. Nothing was changed.",
  stale_effective_revision: "A newer revision was approved meanwhile. Review the history and try again.",
  retention_expired: "This document is past its trash retention period and can no longer be restored.",
  not_trashable: "This document is still being uploaded and cannot be trashed yet.",
  invalid_text: "Remarks need 1–4,000 characters.",
  invalid_scope: "Choose either a document-wide remark or a specific revision.",
  invalid_template: "A template needs 1–10 distinct department steps, each with at least one active workspace approver.",
  invalid_template_version: "That approval template version could not be found in this workspace.",
  invalid_category: "Category names need 1–60 letters, numbers, spaces, underscores or hyphens.",
  stale_assignment: "The approval route changed since you loaded it. Reload and try again.",
  not_submittable: "Only a clean draft revision that is not already under review can be submitted.",
  review_active: "Another revision of this document is already under review.",
  no_approval_template: "No approval route is assigned to this folder or category. Ask an administrator to assign one under Approvals.",
  review_closed: "This review is already closed.",
  step_not_active: "That step is no longer the active step of this review.",
  stale_review: "This review changed meanwhile. Reload and inspect the latest status before deciding.",
  not_eligible: "You are not an eligible approver for this step (submitters cannot approve their own revisions).",
  revision_changed: "The revision under review changed state and can no longer be decided.",
  reason_required: "A reason is required to return or cancel a review.",
  invalid_note: "Notes are limited to 4,000 characters.",
};

export function messageFor(code: string | undefined): string | undefined {
  return code ? (MESSAGES[code] ?? "Something went wrong. Nothing was changed.") : undefined;
}
