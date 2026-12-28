import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function GET() {
  const user = await requireUser(["OWNER", "WORKSHOP", "ADMIN"]);
  if (!isUser(user)) return user;
  try {
    const notifications = await withDb(contextFromUser(user), async (client) => {
      const result = await client.query(
        `SELECT id, channel, title, body, action_url, payload_json, read_at, created_at
           FROM local_notifications
          WHERE user_id = $1
          ORDER BY created_at DESC
          LIMIT 50`,
        [user.id],
      );
      return result.rows;
    });
    return jsonOk({ notifications });
  } catch (error) {
    return handleDomainError(error);
  }
}
