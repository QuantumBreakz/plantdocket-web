import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { config } from "./config";
import { db } from "./db";

/**
 * Server-held employee sessions (F01 FR3). The cookie carries only a random ID;
 * the database stores its SHA-256. Host-only, HttpOnly, Secure on https.
 */
const IDLE_MINUTES = 30;
const ABSOLUTE_HOURS = 12;
const TOUCH_AFTER_SECONDS = 60;

export type Session = { principalId: string; csrfToken: string };

function cookieName(): string {
  // __Host- forces Secure, Path=/ and no Domain, i.e. host-only. Plain name for http://localhost dev.
  return config().secureCookies ? "__Host-pd_session" : "pd_session";
}

const digest = (id: string) => createHash("sha256").update(id).digest();

export async function getSession(): Promise<Session | null> {
  const id = (await cookies()).get(cookieName())?.value;
  if (!id || id.length > 100) return null;
  const pool = await db();
  const { rows } = await pool.query<{ principal_id: string; csrf_token: string; stale: boolean }>(
    `SELECT principal_id, csrf_token, last_seen_at < now() - make_interval(secs => $2) AS stale
       FROM sessions
      WHERE id_sha256 = $1 AND expires_at > now() AND last_seen_at > now() - make_interval(mins => $3)`,
    [digest(id), TOUCH_AFTER_SECONDS, IDLE_MINUTES],
  );
  const row = rows[0];
  if (!row) return null;
  if (row.stale) await pool.query("UPDATE sessions SET last_seen_at = now() WHERE id_sha256 = $1", [digest(id)]);
  return { principalId: row.principal_id, csrfToken: row.csrf_token };
}

/** Always issues a fresh ID and drops any previous one (rotation at login, F01-A10). */
export async function startSession(principalId: string): Promise<void> {
  await endSession();
  const id = randomBytes(32).toString("base64url");
  const pool = await db();
  await pool.query(
    `INSERT INTO sessions (id_sha256, principal_id, csrf_token, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(hours => $4))`,
    [digest(id), principalId, randomBytes(32).toString("base64url"), ABSOLUTE_HOURS],
  );
  (await cookies()).set(cookieName(), id, {
    httpOnly: true,
    secure: config().secureCookies,
    sameSite: "lax",
    path: "/",
    maxAge: ABSOLUTE_HOURS * 3600,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const id = store.get(cookieName())?.value;
  if (id) await (await db()).query("DELETE FROM sessions WHERE id_sha256 = $1", [digest(id)]);
  store.delete(cookieName());
}

/** Mutations need the expected Origin (F01-A09). Login has no session yet, so this is its only CSRF check. */
export function sameOrigin(req: Request): boolean {
  return req.headers.get("origin") === config().webOrigin;
}

export function csrfMatches(session: Session, given: string | null | undefined): boolean {
  if (!given) return false;
  const a = Buffer.from(session.csrfToken);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
