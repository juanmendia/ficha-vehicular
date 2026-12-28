import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["OWNER", "WORKSHOP"]);
  if (!isUser(user)) return user;
  const { id } = await params;
  try {
    const grant = await withDb(contextFromUser(user), async (client) => {
      const result = await client.query<{
        id: string;
        status: string;
        vehicle_id: string;
        expires_at: string | null;
        workshop_id: string;
        owner_user_id: string;
      }>(`SELECT id, status, vehicle_id, expires_at, workshop_id, owner_user_id FROM access_grants WHERE id = $1`, [id]);
      return result.rows[0] ?? null;
    });
    if (!grant) return jsonError("No encontramos ese pedido.", 404);
    if (user.role === "WORKSHOP" && grant.workshop_id !== user.workshopId) {
      return jsonError("No encontramos ese pedido.", 404);
    }
    if (user.role === "OWNER" && grant.owner_user_id !== user.id) {
      return jsonError("No encontramos ese pedido.", 404);
    }
    return jsonOk({
      id: grant.id,
      status: grant.status,
      vehicleId: grant.status === "ACTIVE" ? grant.vehicle_id : null,
      expiresAt: grant.expires_at,
    });
  } catch (error) {
    return handleDomainError(error);
  }
}
