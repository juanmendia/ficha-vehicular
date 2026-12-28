import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function GET() {
  const user = await requireUser(["ADMIN"]);
  if (!isUser(user)) return user;
  try {
    const workshops = await withDb(contextFromUser(user), async (client) => {
      const result = await client.query(
        `SELECT w.id, w.name, w.slug, w.categories, w.verification_status, w.is_public_directory,
                w.address_text, l.name AS locality_name
           FROM workshops w
           LEFT JOIN localities l ON l.id = w.locality_id
          ORDER BY w.created_at DESC`,
      );
      return result.rows;
    });
    return jsonOk({ workshops });
  } catch (error) {
    return handleDomainError(error);
  }
}

export async function PATCH(request: Request) {
  const user = await requireUser(["ADMIN"]);
  if (!isUser(user)) return user;
  try {
    const body = (await request.json()) as {
      id?: string;
      verificationStatus?: "PENDING" | "VERIFIED" | "SUSPENDED";
      isPublicDirectory?: boolean;
    };
    if (!body.id) return jsonError("Falta el taller.");
    await withDb(contextFromUser(user), async (client) => {
      await client.query(
        `UPDATE workshops
            SET verification_status = COALESCE($2::workshop_verification, verification_status),
                is_public_directory = COALESCE($3, is_public_directory)
          WHERE id = $1`,
        [body.id, body.verificationStatus ?? null, body.isPublicDirectory ?? null],
      );
    });
    return jsonOk({ ok: true });
  } catch (error) {
    return handleDomainError(error);
  }
}
