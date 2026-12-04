import { messageFor } from "@/server/api";

export * from "./tokens";

export function Banner({ code }: { code?: string | string[] }) {
  const c = typeof code === "string" ? code : undefined;
  if (!c) return null;
  const ok: Record<string, string> = {
    saved: "Saved.",
    restored: "A new draft was created from the earlier revision. It needs approval before it becomes current.",
    trashed: "The document was moved to the trash. It can be restored from Trash until its retention period ends.",
    remark_added: "Remark recorded.",
    review_submitted: "Revision submitted for multi-step approval.",
    step_approved: "Approval recorded.",
    review_returned: "Revision returned to the author with your note.",
    review_canceled: "Review canceled. The revision is back in draft state.",
    template_created: "Approval template created.",
    template_versioned: "New approval template version published for future submissions.",
    assignment_saved: "Approval route saved.",
  };
  if (ok[c]) {
    return (
      <p role="status" className="mt-4 rounded-[3px] border border-ok/25 border-l-2 border-l-ok bg-ok-bg px-3.5 py-2.5 text-sm text-ok">
        {ok[c]}
      </p>
    );
  }
  return (
    <p role="alert" className="mt-4 rounded-[3px] border border-danger/25 border-l-2 border-l-danger bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
      {messageFor(c)}
    </p>
  );
}

export function CsrfField({ token }: { token: string }) {
  return <input type="hidden" name="csrf" value={token} />;
}
