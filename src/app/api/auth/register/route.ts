import { CONSENT_VERSION } from "@/lib/constants";
import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { clientIp, clientUa, jsonError } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { normalizeEmail, normalizePhoneAr } from "@/lib/phone";
import { recordConsent } from "@/lib/domain";
import { createSession, sessionCookie } from "@/lib/session";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      displayName?: string;
      phone?: string;
      role?: "OWNER" | "WORKSHOP";
      consentAccepted?: boolean;
      workshopName?: string;
      workshopCategory?: string;
    };
    const email = normalizeEmail(body.email);
    if (!email || !body.password || body.password.length < 8) {
      return jsonError("Completá un correo válido y una contraseña de al menos 8 caracteres.");
    }
    if (!body.displayName?.trim()) return jsonError("Decinos cómo querés que te llamemos.");
    if (!body.consentAccepted) return jsonError("Tenés que aceptar el uso de tus datos para crear la cuenta.");
    const role = body.role === "WORKSHOP" ? "WORKSHOP" : "OWNER";
    const phone = normalizePhoneAr(body.phone);

    const result = await withDb({ role: "SYSTEM" }, async (client) => {
      const exists = await client.query(`SELECT id FROM users WHERE email = $1`, [email]);
      if (exists.rows[0]) throw Object.assign(new Error("Ya existe una cuenta con ese correo."), { status: 409 });
      const passwordHash = await hashPassword(body.password!);
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO users (email, phone_e164, password_hash, display_name, role, consent_version, consent_accepted_at)
         VALUES ($1,$2,$3,$4,$5,$6, now()) RETURNING id`,
        [email, phone, passwordHash, body.displayName!.trim(), role, CONSENT_VERSION],
      );
      const userId = inserted.rows[0].id;
      await recordConsent(client, userId, "ACCOUNT_CREATION", clientIp(request), clientUa(request));

      if (role === "WORKSHOP") {
        const name = body.workshopName?.trim() || body.displayName!.trim();
        const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${userId.slice(0, 6)}`;
        const locality = await client.query<{ id: string; province_id: string }>(
          `SELECT id, province_id FROM localities WHERE slug = 'santa-rosa' LIMIT 1`,
        );
        const workshop = await client.query<{ id: string }>(
          `INSERT INTO workshops (name, slug, categories, province_id, locality_id, verification_status, is_public_directory)
           VALUES ($1,$2,$3,$4,$5,'PENDING', false) RETURNING id`,
          [
            name,
            slug,
            [body.workshopCategory || "mecanica"],
            locality.rows[0]?.province_id ?? null,
            locality.rows[0]?.id ?? null,
          ],
        );
        await client.query(
          `INSERT INTO workshop_users (workshop_id, user_id, role, active) VALUES ($1,$2,'ADMIN', true)`,
          [workshop.rows[0].id, userId],
        );
      }

      const token = await createSession(client, userId, clientIp(request), clientUa(request));
      return { token, role };
    });

    const response = NextResponse.json({ ok: true, role: result.role });
    response.cookies.set(sessionCookie(result.token));
    return response;
  } catch (error) {
    if (error instanceof Error && "status" in error) {
      return jsonError(error.message, Number((error as { status: number }).status) || 400);
    }
    return handleDomainError(error);
  }
}
