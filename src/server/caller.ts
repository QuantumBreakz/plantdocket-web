import { createHmac } from "node:crypto";

/**
 * Signed caller context for private services. Must match plantdocket-backend
 * internal/platform/identity.ts: `v1.<service>.<principalId|->.<exp>.<hmac>`.
 */
export function signCaller(service: string, key: string, principalId: string | null, nowMs = Date.now()): string {
  const exp = Math.floor(nowMs / 1000) + 30;
  const payload = `v1.${service}.${principalId ?? "-"}.${exp}`;
  return `${payload}.${createHmac("sha256", key).update(payload).digest("base64url")}`;
}

export type Service = "library" | "transfer";
const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** Same-origin API routes the browser may reach, by method, and which private service owns them. */
const ALLOWED: [string, RegExp, Service][] = [
  ["GET", /^\/v1\/me$/, "library"],
  ["PUT", new RegExp(`^/v1/workspaces/${ID}/members/${ID}$`), "library"],
  ["DELETE", new RegExp(`^/v1/workspaces/${ID}/members/${ID}$`), "library"],
  // F03 uploads (Transfer)
  ["POST", new RegExp(`^/v1/workspaces/${ID}/uploads$`), "transfer"],
  ["GET", new RegExp(`^/v1/uploads/${ID}$`), "transfer"],
  ["DELETE", new RegExp(`^/v1/uploads/${ID}$`), "transfer"],
  ["POST", new RegExp(`^/v1/uploads/${ID}/parts:sign$`), "transfer"],
  ["POST", new RegExp(`^/v1/uploads/${ID}:complete$`), "transfer"],
  // F06 downloads (Transfer)
  ["POST", new RegExp(`^/v1/files/${ID}/downloads$`), "transfer"],
];

export function routeFor(method: string, path: string): Service | null {
  return ALLOWED.find(([m, re]) => m === method && re.test(path))?.[2] ?? null;
}

export function isAllowed(method: string, path: string): boolean {
  return routeFor(method, path) !== null;
}
