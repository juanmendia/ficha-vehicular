import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";
import { formatPlate } from "@/lib/plates";

export async function GET() {
  const user = await requireUser(["OWNER"]);
  if (!isUser(user)) return user;
  try {
    const reminders = await withDb(contextFromUser(user), async (client) => {
      const result = await client.query(
        `SELECT r.id, r.reminder_type, r.due_date, r.due_km_estimated, r.status, v.plate_normalized
           FROM maintenance_reminders r
           JOIN vehicles v ON v.id = r.vehicle_id
          WHERE r.owner_user_id = $1 AND r.status = 'SCHEDULED'
          ORDER BY r.due_date NULLS LAST, r.due_km_estimated NULLS LAST`,
        [user.id],
      );
      return result.rows.map((row) => ({ ...row, plate: formatPlate(row.plate_normalized) }));
    });
    return jsonOk({ reminders });
  } catch (error) {
    return handleDomainError(error);
  }
}
