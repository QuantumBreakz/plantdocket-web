import { messageFor } from "@/server/api";

export function Banner({ code }: { code?: string | string[] }) {
  const c = typeof code === "string" ? code : undefined;
  if (!c) return null;
  const ok: Record<string, string> = {
    saved: "Saved.",
    restored: "A new draft was created from the earlier revision. It needs approval before it becomes current.",
    trashed: "The document was moved to the trash. It can be restored from Trash until its retention period ends.",
  };
  if (ok[c]) {
    return (
      <p role="status" className="mt-4 rounded border border-green-600 px-3 py-2 text-sm">
        {ok[c]}
      </p>
    );
  }
  return (
    <p role="alert" className="mt-4 rounded border border-red-400 px-3 py-2 text-sm">
      {messageFor(c)}
    </p>
  );
}

export function CsrfField({ token }: { token: string }) {
  return <input type="hidden" name="csrf" value={token} />;
}

export function formatBytes(n: number): string {
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let v = n;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
}

export const input = "rounded border border-border bg-transparent px-3 py-2";
export const button = "rounded bg-accent px-4 py-2 font-medium text-white";
export const secondary = "rounded border border-border px-3 py-2";
