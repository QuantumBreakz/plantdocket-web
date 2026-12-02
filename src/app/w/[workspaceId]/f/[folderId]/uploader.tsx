"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, dropRef, loadRefs, runUpload, saveRef, sha256OfFile, UploadError, type Progress, type ResumeRef, type Session } from "@/client/upload";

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
};

export function Uploader({ workspaceId, folderId, fileId, expectedEffectiveRevisionId = null, heading = "Upload a document", csrfToken, principalId }: Props) {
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
    <section aria-labelledby="upload-heading" className="mt-6 rounded border border-border p-4">
      <h2 id="upload-heading" className="font-medium">
        {heading}
      </h2>
      {pending
        .filter((r) => !(view.kind === "working" || view.kind === "paused") || r.uploadId !== view.session?.uploadId)
        .map((r) => (
          <div key={r.uploadId} className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span>
              Unfinished upload: <strong>{r.name}</strong>. Select the same file to resume.
            </span>
            <label className="underline">
              <span className="sr-only">Select {r.name} to resume</span>
              <input type="file" className="text-sm" disabled={busy} onChange={(e) => e.target.files?.[0] && resume(r, e.target.files[0])} aria-label={`Resume ${r.name}`} />
            </label>
            <button type="button" className="underline" onClick={() => cancel(r.uploadId)} disabled={busy}>
              Discard
            </button>
          </div>
        ))}

      {(view.kind === "idle" || view.kind === "done" || view.kind === "error") && (
        <label className="mt-3 flex flex-col gap-1 text-sm">
          Choose a file (up to 500 MB)
          <input type="file" onChange={(e) => e.target.files?.[0] && start(e.target.files[0])} />
        </label>
      )}

      {view.kind === "working" && (
        <div className="mt-3 text-sm" aria-live="polite">
          <p>
            {view.progress.phase === "hashing" ? "Checking" : view.progress.phase === "completing" ? "Finishing" : "Uploading"} {view.file.name}: {pct(view.progress)}%
          </p>
          <progress className="w-full" max={100} value={pct(view.progress)} aria-label={`Upload progress for ${view.file.name}`} />
          <div className="mt-2 flex gap-4">
            {view.session && view.progress.phase === "uploading" && (
              <button type="button" className="underline" onClick={() => abort.current?.abort()}>
                Pause
              </button>
            )}
            {view.session && view.progress.phase !== "completing" && (
              <button type="button" className="underline" onClick={() => cancel(view.session!.uploadId)}>
                Cancel
              </button>
            )}
          </div>
        </div>
      )}

      {view.kind === "paused" && (
        <div className="mt-3 flex gap-4 text-sm" aria-live="polite">
          <span>
            Paused {view.file.name} at {pct(view.progress)}%.
          </span>
          <button type="button" className="underline" onClick={() => upload(view.file, view.session)}>
            Resume
          </button>
          <button type="button" className="underline" onClick={() => cancel(view.session.uploadId)}>
            Cancel
          </button>
        </div>
      )}

      {view.kind === "done" && (
        <p role="status" className="mt-3 text-sm">
          {view.name} uploaded. It is waiting for the malware scan and will appear as a draft once it is clean.
        </p>
      )}
      {view.kind === "error" && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 rounded border border-red-400 px-3 py-2 text-sm">
          <span>{view.message}</span>
          {view.file && view.session && (
            <button type="button" className="underline" onClick={() => upload(view.file!, view.session!)}>
              Retry
            </button>
          )}
        </div>
      )}
    </section>
  );
}
