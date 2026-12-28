import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { activeGrantForWorkshop, currentOwnership, loadOwnerHistory, loadTechnicalHistory, loadVehiclePublic } from "@/lib/history";
import { jsonError, jsonOk } from "@/lib/http";
import { stripWorkshopForbidden } from "@/lib/privacy";
import { contextFromUser } from "@/lib/session";
import { writeAudit } from "@/lib/audit";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["OWNER", "WORKSHOP", "ADMIN"]);
  if (!isUser(user)) return user;
  const { id } = await params;
  try {
    const payload = await withDb(contextFromUser(user), async (client) => {
      if (user.role === "OWNER") {
        const ownership = await currentOwnership(client, id);
        if (!ownership || ownership.owner_user_id !== user.id) {
          return { error: "No encontramos ese vehículo en tu ficha.", status: 404 as const };
        }
        const vehicle = await loadVehiclePublic(client, id);
        const events = await loadOwnerHistory(client, id, user.id);
        const grants = await client.query(
          `SELECT g.id, g.status, g.expires_at, g.granted_at, w.name AS workshop_name
             FROM access_grants g
             JOIN workshops w ON w.id = g.workshop_id
            WHERE g.vehicle_id = $1 AND g.owner_user_id = $2
            ORDER BY g.created_at DESC`,
          [id, user.id],
        );
        return { vehicle, events, grants: grants.rows, view: "owner" as const };
      }

      if (user.role === "WORKSHOP") {
        if (!user.workshopId) return { error: "Tu usuario no está asociado a un taller.", status: 403 as const };
        const grant = await activeGrantForWorkshop(client, id, user.workshopId);
        if (!grant) return { error: "El acceso venció o fue revocado. Pedile al dueño uno nuevo.", status: 403 as const };
        const vehicle = await loadVehiclePublic(client, id);
        if (!vehicle) return { error: "El acceso venció o fue revocado. Pedile al dueño uno nuevo.", status: 403 as const };
        const events = await loadTechnicalHistory(client, id);
        await writeAudit(client, {
          vehicleId: id,
          grantId: grant.id,
          actorUserId: user.id,
          workshopId: user.workshopId,
          action: "HISTORY_VIEWED",
        });
        return stripWorkshopForbidden({
          vehicle,
          events,
          grant: { id: grant.id, expiresAt: grant.expires_at },
          view: "workshop" as const,
        });
      }

      const vehicle = await loadVehiclePublic(client, id);
      const events = await loadTechnicalHistory(client, id);
      return { vehicle, events, view: "admin" as const };
    });

    if ("error" in payload && payload.error) return jsonError(String(payload.error), payload.status ?? 400);
    return jsonOk(payload);
  } catch (error) {
    return handleDomainError(error);
  }
}
