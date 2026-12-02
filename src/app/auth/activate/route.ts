import { NextResponse } from "next/server";
import { callLibrary } from "@/server/library";
import { sameOrigin, startSession } from "@/server/session";

/** Redeem an activation or reset secret (token comes from the URL fragment, never the query). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ code: "forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { token?: unknown; password?: unknown } | null;
  if (typeof body?.token !== "string" || typeof body.password !== "string") {
    return NextResponse.json({ code: "invalid_request" }, { status: 400 });
  }
  const res = await callLibrary("/internal/v1/auth/redeem", {
    method: "POST",
    body: JSON.stringify({ token: body.token.slice(0, 128), password: body.password.slice(0, 256) }),
    principalId: null,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { code?: string; message?: string; requestId?: string };
    const status = res.status === 400 ? 400 : 503;
    return NextResponse.json({ code: err.code ?? "unavailable", message: err.message, requestId: err.requestId }, { status });
  }
  const { principalId } = (await res.json()) as { principalId: string };
  await startSession(principalId);
  return NextResponse.json({ ok: true });
}
