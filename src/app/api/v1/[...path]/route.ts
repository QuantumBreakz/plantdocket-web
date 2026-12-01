import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { routeFor } from "@/server/caller";
import { callService } from "@/server/library";
import { csrfMatches, endSession, getSession, sameOrigin } from "@/server/session";

/**
 * Same-origin API edge: the browser calls /api/v1/..., this forwards allowlisted
 * routes to private services with the signed employee context. Authorization
 * itself stays in the backend services.
 */
const MAX_BODY = 64 * 1024;

async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const requestId = randomUUID();
  const fail = (status: number, code: string) => NextResponse.json({ code, requestId }, { status });
  const path = `/v1/${(await ctx.params).path.join("/")}`;
  const service = routeFor(req.method, path);
  if (!service) return fail(404, "not_found");

  const session = await getSession();
  if (!session) return fail(401, "unauthenticated");
  if (req.method !== "GET" && (!sameOrigin(req) || !csrfMatches(session, req.headers.get("x-csrf-token")))) {
    return fail(403, "csrf_failed");
  }

  let body: string | undefined;
  if (req.method !== "GET" && req.method !== "DELETE") {
    body = await req.text();
    if (body.length > MAX_BODY) return fail(413, "payload_too_large");
  }

  const search = new URL(req.url).search;
  let res: Response;
  try {
    const idempotencyKey = req.headers.get("idempotency-key")?.slice(0, 128) || undefined;
    res = await callService(service, path + search, { method: req.method, body, principalId: session.principalId, requestId, idempotencyKey });
  } catch {
    return fail(503, "unavailable");
  }
  if (res.status === 401) await endSession(); // disabled account or revoked identity
  return new NextResponse(res.status === 204 ? null : res.body, {
    status: res.status,
    headers: {
      "content-type": res.headers.get("content-type") ?? "application/json",
      "x-request-id": res.headers.get("x-request-id") ?? requestId,
      "cache-control": "no-store",
    },
  });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
