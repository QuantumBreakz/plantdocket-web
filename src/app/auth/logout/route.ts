import { NextResponse } from "next/server";
import { config } from "@/server/config";
import { csrfMatches, endSession, getSession, sameOrigin } from "@/server/session";

export async function POST(req: Request) {
  const session = await getSession();
  if (session) {
    const form = await req.formData();
    if (!sameOrigin(req) || !csrfMatches(session, String(form.get("csrf") ?? ""))) {
      return new NextResponse(null, { status: 403 });
    }
  }
  await endSession();
  return NextResponse.redirect(new URL("/login", config().webOrigin), 303);
}
