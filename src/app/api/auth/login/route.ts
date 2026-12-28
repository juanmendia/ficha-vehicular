import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { clientIp, clientUa, jsonError } from "@/lib/http";
import { verifyPassword } from "@/lib/password";
import { normalizeEmail } from "@/lib/phone";
import { createSession, sessionCookie } from "@/lib/session";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = normalizeEmail(body.email);
    if (!email || !body.password) return jsonError("Completá correo y contraseña.");

    const result = await withDb({ role: "SYSTEM" }, async (client) => {
      const found = await client.query<{
        id: string;
        password_hash: string;
        role: string;
      }>(`SELECT id, password_hash, role FROM users WHERE email = $1 AND deleted_at IS NULL`, [email]);
      const user = found.rows[0];
      if (!user || !(await verifyPassword(body.password!, user.password_hash))) {
        return null;
      }
      const token = await createSession(client, user.id, clientIp(request), clientUa(request));
      return { token, role: user.role };
    });

    if (!result) return jsonError("Correo o contraseña incorrectos.", 401);
    const response = NextResponse.json({ ok: true, role: result.role });
    response.cookies.set(sessionCookie(result.token));
    return response;
  } catch (error) {
    return handleDomainError(error);
  }
}
