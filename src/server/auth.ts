import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { config } from "./config";
import { getMe, type Me } from "./library";
import { csrfMatches, getSession, type Session } from "./session";

/**
 * Page guard: a live session and a principal Library still accepts. A disabled
 * account or expired session lands on /login. Deduplicated per request.
 */
export const requireEmployee = cache(async (): Promise<{ session: Session; me: Me }> => {
  const session = await getSession();
  if (!session) redirect("/login");
  const me = await getMe(session.principalId);
  if (!me) redirect("/login");
  return { session, me };
});

/**
 * Server Action guard (F01-A09): expected Origin plus the session CSRF token from
 * the form. Next.js also checks Origin against Host for actions; this pins it to
 * the configured employee origin.
 */
export async function requireMutation(form: FormData): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  const origin = (await headers()).get("origin");
  if (origin !== config().webOrigin || !csrfMatches(session, String(form.get("csrf") ?? ""))) {
    throw new Error("request forgery check failed");
  }
  return session;
}
