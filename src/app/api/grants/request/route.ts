import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { requestAccessByPlate } from "@/lib/domain";
import { appUrlFrom, handleDomainError } from "@/lib/api";
import { clientIp, clientUa, jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function POST(request: Request) {
  const user = await requireUser(["WORKSHOP"]);
  if (!isUser(user)) return user;
  try {
    const body = (await request.json()) as { plate?: string };
    if (!body.plate) return jsonError("Ingresá la patente.");
    const result = await withDb(contextFromUser(user), (client) =>
      requestAccessByPlate(client, user, body.plate!, clientIp(request), clientUa(request), appUrlFrom(request)),
    );
    return jsonOk(result);
  } catch (error) {
    return handleDomainError(error);
  }
}
