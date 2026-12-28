import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";
import { formatPlate } from "@/lib/plates";

export async function GET() {
  const user = await requireUser(["OWNER", "WORKSHOP"]);
  if (!isUser(user)) return user;
  try {
    const grants = await withDb(contextFromUser(user), async (client) => {
      if (user.role === "OWNER") {
        const result = await client.query(
          `SELECT g.id, g.status, g.auth_method, g.expires_at, g.created_at, g.granted_at,
                  w.name AS workshop_name, v.plate_normalized, v.id AS vehicle_id
             FROM access_grants g
             JOIN workshops w ON w.id = g.workshop_id
             JOIN vehicles v ON v.id = g.vehicle_id
            WHERE g.owner_user_id = $1
            ORDER BY g.created_at DESC`,
          [user.id],
        );
        return result.rows.map((row) => ({
          ...row,
          plate: formatPlate(row.plate_normalized),
        }));
      }
      const result = await client.query(
        `SELECT g.id, g.status, g.expires_at, g.created_at, v.plate_normalized, v.id AS vehicle_id
           FROM access_grants g
           JOIN vehicles v ON v.id = g.vehicle_id
          WHERE g.workshop_id = $1
          ORDER BY g.created_at DESC
          LIMIT 30`,
        [user.workshopId],
      );
      return result.rows.map((row) => ({
        id: row.id,
        status: row.status,
        expires_at: row.expires_at,
        created_at: row.created_at,
        vehicle_id: row.status === "ACTIVE" ? row.vehicle_id : null,
        plate: formatPlate(row.plate_normalized),
      }));
    });
    return jsonOk({ grants });
  } catch (error) {
    return handleDomainError(error);
  }
}
