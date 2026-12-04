export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function Avatar({ name, tone = "dark" }: { name: string; tone?: "dark" | "light" }) {
  const cls = tone === "dark" ? "bg-brand-light text-ink" : "bg-ink text-white";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tracking-[0.02em] ${cls}`}
    >
      {initialsOf(name)}
    </span>
  );
}

export function RoleChip({ role, dark = false }: { role: string; dark?: boolean }) {
  const cls = dark ? "border-white/15 bg-white/10 text-white/80" : "border-border bg-chrome text-ink/75";
  return (
    <span className={`inline-flex items-center rounded-[2px] border px-2 py-0.5 text-[11px] font-medium capitalize leading-tight ${cls}`}>
      {role}
    </span>
  );
}

export type BadgeTone = "ok" | "warn" | "danger" | "muted" | "neutral";

const BADGE_TONE: Record<BadgeTone, string> = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  danger: "bg-danger-bg text-danger",
  muted: "bg-black/[0.04] text-subtle line-through",
  neutral: "bg-black/[0.05] text-ink/70",
};

const DOT_TONE: Record<BadgeTone, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-danger",
  muted: "bg-subtle",
  neutral: "bg-muted",
};

export function StatusBadge({ label, tone = "neutral", dot = false }: { label: string; tone?: BadgeTone; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-tight ${BADGE_TONE[tone]}`}>
      {dot && <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${DOT_TONE[tone]}`} />}
      {label}
    </span>
  );
}

export function statusToneFor(state: string): BadgeTone {
  switch (state) {
    case "approved":
    case "effective":
    case "active":
      return "ok";
    case "superseded":
    case "disabled":
      return "muted";
    case "draft":
    case "in_review":
    case "pending":
    case "reserved":
    case "pending_registration":
      return "warn";
    case "held":
    case "returned":
      return "danger";
    default:
      return "neutral";
  }
}

export function formatMediaType(mime: string | null | undefined): string {
  if (!mime) return "—";
  const m = mime.toLowerCase().split(";")[0]?.trim() ?? "";
  const map: Record<string, string> = {
    "application/pdf": "PDF",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
    "application/msword": "DOC",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "XLSX",
    "application/vnd.ms-excel": "XLS",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PPTX",
    "application/vnd.ms-powerpoint": "PPT",
    "application/zip": "ZIP",
    "application/octet-stream": "BIN",
    "image/png": "PNG",
    "image/jpeg": "JPEG",
    "image/svg+xml": "SVG",
    "image/webp": "WEBP",
    "image/vnd.dwg": "DWG",
    "application/acad": "DWG",
    "text/plain": "TXT",
    "text/csv": "CSV",
  };
  if (map[m]) return map[m]!;
  const sub = m.split("/")[1];
  return sub ? sub.slice(0, 12).toUpperCase() : mime;
}

/* Shared SmartLogics Industrial-Editorial control tokens */
export const fieldLabel = "text-[10px] font-bold uppercase tracking-[0.14em] text-muted";
export const input =
  "rounded-[2px] border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-subtle transition-colors duration-150 focus:border-ink focus:outline-none";
export const select =
  "pd-select min-w-[140px] rounded-[2px] border border-border-strong bg-surface py-2 pl-3 pr-8 text-sm text-ink transition-colors duration-150 focus:border-ink focus:outline-none cursor-pointer";
export const button =
  "inline-flex items-center justify-center gap-1.5 rounded-[2px] bg-brand px-4 py-2 text-[13px] font-medium leading-tight text-white transition-colors duration-150 ease-out-quart hover:bg-ink disabled:opacity-50 cursor-pointer";
export const buttonInk =
  "inline-flex items-center justify-center gap-1.5 rounded-[2px] bg-ink px-4 py-2 text-[13px] font-medium leading-tight text-white transition-colors duration-150 ease-out-quart hover:bg-brand disabled:opacity-50 cursor-pointer";
export const secondary =
  "inline-flex items-center justify-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3.5 py-2 text-[13px] font-medium leading-tight text-ink transition-colors duration-150 ease-out-quart hover:border-ink hover:bg-ink hover:text-white disabled:opacity-50 cursor-pointer";
export const dangerButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[2px] border border-danger/30 bg-surface px-3.5 py-2 text-[13px] font-medium leading-tight text-danger transition-colors duration-150 ease-out-quart hover:border-danger hover:bg-danger hover:text-white disabled:opacity-50 cursor-pointer";
export const inlineLink =
  "text-[13px] font-medium text-brand underline-offset-4 transition-colors duration-150 hover:text-ink hover:underline cursor-pointer";
export const panel = "rounded-[3px] border border-border bg-surface";
export const chromeBar = "border-b border-border bg-chrome px-4 py-2.5";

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
