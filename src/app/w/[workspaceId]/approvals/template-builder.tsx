"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { button, fieldLabel, input, secondary } from "../../../tokens";

type MemberOption = { principalId: string; displayName: string; email: string; role: string };
type StepDraft = { name: string; approvers: string[] };

type Props = {
  action: (form: FormData) => Promise<void>;
  workspaceId: string;
  csrfToken: string;
  backPath: string;
  members: MemberOption[];
  mode: "create" | "version";
  templateId?: string;
  initialSteps?: StepDraft[];
  idemKey?: string;
  submitLabel: string;
};

export function TemplateBuilder({
  action,
  workspaceId,
  csrfToken,
  backPath,
  members,
  mode,
  templateId,
  initialSteps,
  idemKey,
  submitLabel,
}: Props) {
  const [steps, setSteps] = useState<StepDraft[]>(
    initialSteps && initialSteps.length > 0
      ? initialSteps
      : [
          { name: "Engineering", approvers: members[0] ? [members[0].principalId] : [] },
          { name: "Maintenance", approvers: members[1] ? [members[1].principalId] : members[0] ? [members[0].principalId] : [] },
        ],
  );

  function updateName(index: number, name: string) {
    setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, name } : s)));
  }

  function toggleApprover(index: number, principalId: string) {
    setSteps((prev) =>
      prev.map((s, i) => {
        if (i !== index) return s;
        const exists = s.approvers.includes(principalId);
        return {
          ...s,
          approvers: exists ? s.approvers.filter((id) => id !== principalId) : [...s.approvers, principalId],
        };
      }),
    );
  }

  function addStep() {
    if (steps.length >= 10) return;
    setSteps((prev) => [...prev, { name: `Department ${prev.length + 1}`, approvers: [] }]);
  }

  function removeStep(index: number) {
    if (steps.length <= 1) return;
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="csrf" value={csrfToken} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="back" value={backPath} />
      {templateId && <input type="hidden" name="templateId" value={templateId} />}
      {idemKey && <input type="hidden" name="idem" value={idemKey} />}
      <input type="hidden" name="stepsJson" value={JSON.stringify(steps)} />

      {mode === "create" && (
        <label className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Template name</span>
          <input
            name="name"
            type="text"
            required
            maxLength={120}
            placeholder="e.g. Safety-critical three-step"
            className={`${input} max-w-md`}
          />
        </label>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className={fieldLabel}>Ordered approval steps ({steps.length}/10)</span>
          <button type="button" onClick={addStep} disabled={steps.length >= 10} className={secondary}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add step
          </button>
        </div>

        {steps.map((step, idx) => (
          <div key={idx} className="rounded-[2px] border border-border bg-chrome/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-[220px] flex-1 items-center gap-2.5">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-[11px] font-bold text-white">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  value={step.name}
                  onChange={(e) => updateName(idx, e.target.value)}
                  required
                  maxLength={60}
                  aria-label={`Step ${idx + 1} department name`}
                  placeholder="Department name"
                  className={`${input} w-full max-w-xs`}
                />
              </div>
              {steps.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeStep(idx)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-danger hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>

            <div className="mt-3">
              <p className="text-[11px] font-medium text-muted">Designated approvers (at least one active member):</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {members.map((m) => {
                  const checked = step.approvers.includes(m.principalId);
                  return (
                    <label
                      key={m.principalId}
                      className={`inline-flex items-center gap-2 rounded-[2px] border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                        checked
                          ? "border-brand bg-brand/10 font-medium text-ink"
                          : "border-border bg-surface text-muted hover:text-ink"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleApprover(idx, m.principalId)}
                        className="accent-brand"
                      />
                      <span>{m.displayName}</span>
                      <span className="font-mono text-[10px] text-subtle">({m.role})</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end pt-1">
        <button type="submit" className={button}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
