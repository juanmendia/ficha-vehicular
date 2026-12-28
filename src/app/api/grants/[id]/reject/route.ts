import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { rejectGrant } from "@/lib/domain";
import { handleDomainError } from "@/lib/api";
import { jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["OWNER"]);
  if (!isUser(user)) return user;
  const { id } = await params;
  try {
    await withDb(contextFromUser(user), (client) => rejectGrant(client, user, id));
    return jsonOk({ ok: true });
  } catch (error) {
    return handleDomainError(error);
  }
}
