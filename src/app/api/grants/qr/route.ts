import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { consumeQrToken } from "@/lib/domain";
import { handleDomainError } from "@/lib/api";
import { clientIp, clientUa, jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function POST(request: Request) {
  const user = await requireUser(["WORKSHOP"]);
  if (!isUser(user)) return user;
  try {
    const body = (await request.json()) as { token?: string };
    if (!body.token) return jsonError("Pegá o escaneá el código del dueño.");
    const result = await withDb(contextFromUser(user), (client) =>
      consumeQrToken(client, user, body.token!, clientIp(request), clientUa(request)),
    );
    return jsonOk(result);
  } catch (error) {
    return handleDomainError(error);
  }
}
