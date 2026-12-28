import { NextResponse } from "next/server";
import { clearSessionCookie, destroySession, readSessionToken } from "@/lib/session";

export async function POST() {
  const token = await readSessionToken();
  await destroySession(token);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(clearSessionCookie());
  return response;
}
