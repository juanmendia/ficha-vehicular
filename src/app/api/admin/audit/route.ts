import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function GET() {
  const user = await requireUser(["ADMIN"]);
  if (!isUser(user)) return user;
  try {
    const logs = await withDb(contextFromUser(user), async (client) => {
      const result = await client.query(
        `SELECT a.id, a.action, a.created_at, a.metadata_json, v.plate_normalized, w.name AS workshop_name
           FROM access_audit_logs a
           LEFT JOIN vehicles v ON v.id = a.vehicle_id
           LEFT JOIN workshops w ON w.id = a.workshop_id
          ORDER BY a.created_at DESC
          LIMIT 200`,
      );
      return result.rows;
    });
    return jsonOk({ logs });
  } catch (error) {
    return handleDomainError(error);
  }
}
