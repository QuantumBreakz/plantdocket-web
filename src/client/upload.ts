/**
 * Browser side of F03 resumable upload. Control calls go to the same-origin API
 * (/api/v1/...), part bytes go straight to the signed object-storage URL.
 * Memory stays bounded: one 16 MiB slice per in-flight part, two parts in flight.
 */
import { createSHA256 } from "hash-wasm";

const PARALLEL = 2;
const SIGN_BATCH = 10;
const MAX_ATTEMPTS = 4;
const HASH_SLICE = 8 * 1024 * 1024;

export type Session = { uploadId: string; state: string; byteSize: number; partSize: number; partCount: number; name: string; sha256: string };
export type Progress = { phase: "hashing" | "uploading" | "completing"; done: number; total: number };
export class UploadError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 0,
    readonly requestId?: string,
  ) {
    super(message);
  }
}

/** Opaque resume reference, scoped to the signed-in employee and this site (localStorage is per origin). */
export type ResumeRef = { uploadId: string; workspaceId: string; folderId: string; fileId?: string; name: string; byteSize: number; lastModified: number; sha256: string };
const refKey = (principalId: string) => `pd-uploads:${principalId}`;

export function loadRefs(principalId: string): ResumeRef[] {
  try {
    return JSON.parse(localStorage.getItem(refKey(principalId)) ?? "[]") as ResumeRef[];
  } catch {
    return [];
  }
}

export function saveRef(principalId: string, ref: ResumeRef) {
  const refs = loadRefs(principalId).filter((r) => r.uploadId !== ref.uploadId);
  localStorage.setItem(refKey(principalId), JSON.stringify([...refs, ref]));
}

export function dropRef(principalId: string, uploadId: string) {
  localStorage.setItem(refKey(principalId), JSON.stringify(loadRefs(principalId).filter((r) => r.uploadId !== uploadId)));
}

/** Byte range of a part; all parts except the last are exactly partSize (R2 requirement). */
export function partRange(s: Pick<Session, "byteSize" | "partSize" | "partCount">, n: number): [number, number] {
  const start = (n - 1) * s.partSize;
  return [start, n === s.partCount ? s.byteSize : start + s.partSize];
}

export function missingParts(partCount: number, accepted: number[]): number[] {
  const have = new Set(accepted);
  return Array.from({ length: partCount }, (_, i) => i + 1).filter((n) => !have.has(n));
}

export async function sha256OfFile(file: Blob, onProgress: (done: number) => void, signal?: AbortSignal): Promise<string> {
  const hasher = await createSHA256();
  hasher.init();
  for (let off = 0; off < file.size; off += HASH_SLICE) {
    if (signal?.aborted) throw new UploadError("aborted", "Stopped.");
    hasher.update(new Uint8Array(await file.slice(off, off + HASH_SLICE).arrayBuffer()));
    onProgress(Math.min(off + HASH_SLICE, file.size));
  }
  return hasher.digest("hex");
}

export function api(csrfToken: string) {
  return async function call<T>(method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const res = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body ? { "content-type": "application/json" } : {}),
        ...(method !== "GET" ? { "x-csrf-token": csrfToken } : {}),
        ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new UploadError(data.code ?? "unavailable", data.message ?? "The request failed.", res.status, data.requestId);
    return data as T;
  };
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new UploadError("aborted", "Paused."))), { once: true });
  });

/**
 * Send every part the service has not accepted yet, then complete. Safe to call again
 * after a pause, reload or network loss: it always starts from the server's accepted parts.
 */
export async function runUpload(file: Blob, s: Session, csrfToken: string, onProgress: (p: Progress) => void, signal: AbortSignal): Promise<Session> {
  const call = api(csrfToken);
  const status = await call<Session & { acceptedParts: { partNumber: number; size: number; etag: string }[] }>("GET", `/v1/uploads/${s.uploadId}`);
  if (status.state === "scan_pending" || status.state === "finalizing") return status;
  if (status.state !== "receiving") throw new UploadError(`upload_${status.state}`, `This upload is ${status.state}. Start it again.`);

  const etags = new Map(status.acceptedParts.map((p) => [p.partNumber, p.etag]));
  const queue = missingParts(s.partCount, [...etags.keys()]);
  let done = status.acceptedParts.reduce((n, p) => n + p.size, 0);
  onProgress({ phase: "uploading", done, total: s.byteSize });

  const urls = new Map<number, { url: string; until: number }>();
  async function urlFor(n: number): Promise<string> {
    const cached = urls.get(n);
    if (cached && cached.until > Date.now()) return cached.url;
    const batch = [n, ...queue.filter((q) => q !== n && !urls.has(q)).slice(0, SIGN_BATCH - 1)];
    const signed = await call<{ expiresInSeconds: number; parts: { partNumber: number; url: string }[] }>("POST", `/v1/uploads/${s.uploadId}/parts:sign`, {
      partNumbers: batch,
    });
    const until = Date.now() + (signed.expiresInSeconds - 30) * 1000; // refresh before the provider rejects it
    for (const p of signed.parts) urls.set(p.partNumber, { url: p.url, until });
    return urls.get(n)!.url;
  }

  async function sendPart(n: number) {
    const [start, end] = partRange(s, n);
    for (let attempt = 1; ; attempt++) {
      if (signal.aborted) throw new UploadError("aborted", "Paused.");
      try {
        const res = await fetch(await urlFor(n), { method: "PUT", body: file.slice(start, end), signal });
        if (!res.ok) {
          urls.delete(n); // expired or rejected URL: sign again
          throw new UploadError("part_failed", `Storage refused part ${n} (${res.status}).`, res.status);
        }
        const etag = res.headers.get("ETag");
        if (!etag) throw new UploadError("cors_etag", "Storage did not expose the ETag receipt. The bucket CORS rule must expose ETag.");
        etags.set(n, etag.replace(/"/g, ""));
        done += end - start;
        onProgress({ phase: "uploading", done, total: s.byteSize });
        return;
      } catch (err) {
        if (signal.aborted || (err instanceof UploadError && ["cors_etag", "upload_not_receiving", "upload_expired", "forbidden", "not_found"].includes(err.code))) throw err;
        if (attempt >= MAX_ATTEMPTS) throw err instanceof UploadError ? err : new UploadError("network", `Part ${n} failed after ${attempt} attempts. Check the connection and resume.`);
        await sleep(1000 * 2 ** (attempt - 1), signal);
      }
    }
  }

  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let n = queue.shift(); n !== undefined; n = queue.shift()) await sendPart(n);
    }),
  );

  onProgress({ phase: "completing", done: s.byteSize, total: s.byteSize });
  const parts = Array.from({ length: s.partCount }, (_, i) => ({ partNumber: i + 1, etag: etags.get(i + 1)! }));
  return call<Session>("POST", `/v1/uploads/${s.uploadId}:complete`, { parts }, `complete-${s.uploadId}`);
}
