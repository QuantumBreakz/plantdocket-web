import { NextResponse } from "next/server";
import { config } from "@/server/config";
import { callLibrary } from "@/server/library";
import { sameOrigin, startSession } from "@/server/session";

// ponytail: per-process limiter; Library's per-account lockout is the durable control.
// Move to the gateway or a shared store when the web tier runs more than one replica.
const attempts = new Map<string, { n: number; reset: number }>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = Number(process.env.PD_LOGIN_ATTEMPTS_PER_MINUTE ?? 10);

function limited(ip: string): boolean {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || a.reset < now) {
    attempts.set(ip, { n: 1, reset: now + WINDOW_MS });
    return false;
  }
  return ++a.n > MAX_PER_WINDOW;
}

const back = (error: string) => NextResponse.redirect(new URL(`/login?error=${error}`, config().webOrigin), 303);

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (limited(ip)) return back("throttled");

  const form = await req.formData();
  const email = String(form.get("email") ?? "").slice(0, 320);
  const password = String(form.get("password") ?? "").slice(0, 256);
  if (!email || !password) return back("invalid");

  const res = await callLibrary("/internal/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    principalId: null,
  });
  if (res.status === 401) return back("invalid");
  if (!res.ok) return back("unavailable");

  const { principalId } = (await res.json()) as { principalId: string };
  await startSession(principalId);
  return NextResponse.redirect(new URL("/", config().webOrigin), 303);
}
