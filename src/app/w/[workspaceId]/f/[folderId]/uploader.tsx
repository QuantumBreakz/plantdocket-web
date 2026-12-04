"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Upload, X } from "lucide-react";
import { api, dropRef, loadRefs, runUpload, saveRef, sha256OfFile, UploadError, type Progress, type ResumeRef, type Session } from "@/client/upload";
import { fieldLabel, inlineLink } from "../../../../tokens";

const MAX_BYTES = 500_000_000;
const MESSAGES: Record<string, string> = {
  storage_unavailable: "File storage is not configured for this installation yet.",
  name_conflict: "A document or folder with this name already exists here.",
  quota_exceeded: "This workspace does not have enough storage left for this file.",
  file_too_large: "Files can be at most 500 MB.",
  forbidden: "You no longer have permission to upload here.",
  upload_expired: "This upload expired. Start it again.",
  size_mismatch: "Storage received a different size than expected. Start the upload again.",
  stale_effective_revision: "A newer revision was approved meanwhile. Reload the page and upload again.",
  unavailable: "The service is temporarily unavailable. Resume in a moment.",
};

type View =
  | { kind: "idle" }
  | { kind: "working"; file: File; progress: Progress; session?: Session }
  | { kind: "paused"; file: File; session: Session; progress: Progress }
  | { kind: "done"; name: string }
  | { kind: "error"; message: string; file?: File; session?: Session };

const pct = (p: Progress) => (p.total ? Math.floor((p.done / p.total) * 100) : 0);

type Props = {
  workspaceId: string;
  folderId: string;
  /** Set to upload a new revision of an existing document (F03 replacement, F05). */
  fileId?: string;
  expectedEffectiveRevisionId?: string | null;
  heading?: string;
  csrfToken: string;
  principalId: string;
  compact?: boolean;
};

export function Uploader({
  workspaceId,
  folderId,
  fileId,
  expectedEffectiveRevisionId = null,
  heading = "Upload a document",
  csrfToken,
  principalId,
  compact = false,
}: Props) {
  const router = useRouter();
  const [view, setView] = useState<View>({ kind: "idle" });
  const [pending, setPending] = useState<ResumeRef[]>([]);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    // localStorage is only readable after mount (and differs per employee and site).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPending(loadRefs(principalId).filter((r) => (fileId ? r.fileId === fileId : r.folderId === folderId && !r.fileId)));
  }, [principalId, folderId, fileId]);

  const fail = (err: unknown, file?: File, session?: Session) => {
    if (err instanceof UploadError && err.code === "aborted" && file && session) return;
    const e = err instanceof UploadError ? err : new UploadError("network", "The connection was interrupted.");
    const message = (MESSAGES[e.code] ?? e.message) + (e.requestId ? ` (reference ${e.requestId})` : "");
    setView({ kind: "error", message, file, session });
  };

  async function upload(file: File, session: Session) {
    const ctrl = new AbortController();
    abort.current = ctrl;
    let last: Progress = { phase: "uploading", done: 0, total: file.size };
    try {
      const done = await runUpload(file, session, csrfToken, (p) => setView({ kind: "working", file, session, progress: (last = p) }), ctrl.signal);
      dropRef(principalId, session.uploadId);
      setPending((p) => p.filter((r) => r.uploadId !== session.uploadId));
      setView({ kind: "done", name: done.name });
      router.refresh();
    } catch (err) {
      if (ctrl.signal.aborted) setView({ kind: "paused", file, session, progress: last });
      else fail(err, file, session);
    }
  }

  async function start(file: File) {
    if (file.size === 0) return setView({ kind: "error", message: "Empty files cannot be uploaded." });
    if (file.size > MAX_BYTES) return setView({ kind: "error", message: MESSAGES.file_too_large! });
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const sha256 = await sha256OfFile(file, (done) => setView({ kind: "working", file, progress: { phase: "hashing", done, total: file.size } }), ctrl.signal);
      const session = await api(csrfToken)<Session>(
        "POST",
        `/v1/workspaces/${workspaceId}/uploads`,
        fileId ? { fileId, expectedEffectiveRevisionId, name: file.name, byteSize: file.size, sha256 } : { folderId, name: file.name, byteSize: file.size, sha256 },
        crypto.randomUUID(),
      );
      saveRef(principalId, { uploadId: session.uploadId, workspaceId, folderId, fileId, name: file.name, byteSize: file.size, lastModified: file.lastModified, sha256 });
      await upload(file, session);
    } catch (err) {
      if (ctrl.signal.aborted) setView({ kind: "idle" });
      else fail(err);
    }
  }

  /** Resume after reload: the same file must be selected again; size and SHA-256 must match the original. */
  async function resume(ref: ResumeRef, file: File) {
    if (file.size !== ref.byteSize) return setView({ kind: "error", message: `That is not the same file: ${ref.name} was ${ref.byteSize} bytes.` });
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const sha256 = await sha256OfFile(file, (done) => setView({ kind: "working", file, progress: { phase: "hashing", done, total: file.size } }), ctrl.signal);
      if (sha256 !== ref.sha256) return setView({ kind: "error", message: `That file's content differs from ${ref.name}. Choose the original file.` });
      const session = await api(csrfToken)<Session>("GET", `/v1/uploads/${ref.uploadId}`);
      await upload(file, session);
    } catch (err) {
      if (err instanceof UploadError && ["not_found", "upload_canceled", "upload_expired", "upload_rejected"].includes(err.code)) {
        dropRef(principalId, ref.uploadId);
        setPending((p) => p.filter((r) => r.uploadId !== ref.uploadId));
      }
      fail(err);
    }
  }

  async function cancel(uploadId: string) {
    abort.current?.abort();
    try {
      await api(csrfToken)("DELETE", `/v1/uploads/${uploadId}`);
    } catch (err) {
      if (!(err instanceof UploadError && err.code === "not_found")) return fail(err);
    }
    dropRef(principalId, uploadId);
    setPending((p) => p.filter((r) => r.uploadId !== uploadId));
    setView({ kind: "idle" });
    router.refresh();
  }

  const busy = view.kind === "working";
  return (
    <section
      aria-labelledby="upload-heading"
      className={`${compact ? "" : "mt-6"} rounded-[3px] border border-border bg-canvas p-4`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Upload className="h-4 w-4 text-brand" aria-hidden="true" />
          <h2 id="upload-heading" className="text-[13px] font-semibold text-ink">
            {heading}
          </h2>
        </div>
        <span className="font-mono text-[11px] text-muted">Max 500 MB · 16 MiB resumable</span>
      </div>

      {pending
        .filter((r) => !(view.kind === "working" || view.kind === "paused") || r.uploadId !== view.session?.uploadId)
        .map((r) => (
          <div key={r.uploadId} className="mt-3 flex flex-wrap items-center gap-3 rounded-[2px] border border-warn/30 bg-warn-bg px-3 py-2 text-[13px] text-warn">
            <span>
              Unfinished upload: <strong>{r.name}</strong>. Select the same file to resume.
            </span>
            <label className="font-medium text-ink underline underline-offset-4 cursor-pointer">
              <span className="sr-only">Select {r.name} to resume</span>
              <input type="file" className="text-xs" disabled={busy} onChange={(e) => e.target.files?.[0] && resume(r, e.target.files[0])} aria-label={`Resume ${r.name}`} />
            </label>
            <button type="button" className="text-xs font-medium text-danger underline underline-offset-4 cursor-pointer" onClick={() => cancel(r.uploadId)} disabled={busy}>
              Discard
            </button>
          </div>
        ))}

      {(view.kind === "idle" || view.kind === "done" || view.kind === "error") && (
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) start(f);
          }}
          className="group mt-3 flex items-center justify-between gap-3 rounded-[2px] border border-dashed border-border-strong bg-surface px-3.5 py-2.5 transition-colors duration-150 hover:border-brand hover:bg-row-hover cursor-pointer"
        >
          <span className="flex flex-col">
            <span className={fieldLabel}>Choose a file (up to 500 MB)</span>
            <span className="mt-0.5 text-[12px] text-muted">Click to browse or drop a drawing, PDF, or policy file</span>
          </span>
          <span className="shrink-0 rounded-[2px] bg-brand px-3 py-1.5 text-xs font-medium text-white transition-colors group-hover:bg-ink">
            Select file
          </span>
          <input type="file" className="sr-only" onChange={(e) => e.target.files?.[0] && start(e.target.files[0])} />
        </label>
      )}

      {view.kind === "working" && (
        <div className="mt-3 rounded-[2px] border border-border bg-surface p-3 text-sm" aria-live="polite">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[13px] font-medium text-ink">
              {view.progress.phase === "hashing" ? "Checking" : view.progress.phase === "completing" ? "Finishing" : "Uploading"} {view.file.name}: {pct(view.progress)}%
            </p>
            <span className="font-mono text-xs tabular-nums text-brand">{pct(view.progress)}%</span>
          </div>
          <progress className="pd-progress mt-2 w-full" max={100} value={pct(view.progress)} aria-label={`Upload progress for ${view.file.name}`} />
          <div className="mt-2.5 flex items-center gap-4">
            {view.session && view.progress.phase === "uploading" && (
              <button type="button" className={`${inlineLink} inline-flex items-center gap-1`} onClick={() => abort.current?.abort()}>
                <Pause className="h-3 w-3" aria-hidden="true" />
                Pause
              </button>
            )}
            {view.session && view.progress.phase !== "completing" && (
              <button type="button" className="inline-flex items-center gap-1 text-[13px] font-medium text-danger underline-offset-4 hover:underline cursor-pointer" onClick={() => cancel(view.session!.uploadId)}>
                <X className="h-3 w-3" aria-hidden="true" />
                Cancel
              </button>
            )}
          </div>
        </div>
      )}

      {view.kind === "paused" && (
        <div className="mt-3 flex flex-wrap items-center gap-4 rounded-[2px] border border-border bg-surface px-3 py-2.5 text-[13px]" aria-live="polite">
          <span className="font-medium text-ink">
            Paused {view.file.name} at {pct(view.progress)}%.
          </span>
          <button type="button" className={`${inlineLink} inline-flex items-center gap-1`} onClick={() => upload(view.file, view.session)}>
            <Play className="h-3 w-3" aria-hidden="true" />
            Resume
          </button>
          <button type="button" className="inline-flex items-center gap-1 text-[13px] font-medium text-danger underline-offset-4 hover:underline cursor-pointer" onClick={() => cancel(view.session.uploadId)}>
            <X className="h-3 w-3" aria-hidden="true" />
            Cancel
          </button>
        </div>
      )}

      {view.kind === "done" && (
        <p role="status" className="mt-3 rounded-[2px] border border-ok/25 border-l-2 border-l-ok bg-ok-bg px-3 py-2 text-[13px] text-ok">
          {view.name} uploaded. It is waiting for the malware scan and will appear as a draft once it is clean.
        </p>
      )}
      {view.kind === "error" && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 rounded-[2px] border border-danger/25 border-l-2 border-l-danger bg-danger-bg px-3 py-2 text-[13px] text-danger">
          <span>{view.message}</span>
          {view.file && view.session && (
            <button type="button" className="inline-flex items-center gap-1 font-medium text-ink underline underline-offset-4 cursor-pointer" onClick={() => upload(view.file!, view.session!)}>
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      )}
    </section>
  );
}
