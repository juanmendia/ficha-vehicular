import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { claimExpressVehicle } from "@/lib/domain";
import { handleDomainError } from "@/lib/api";
import { jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function POST(request: Request) {
  const user = await requireUser(["OWNER"]);
  if (!isUser(user)) return user;
  try {
    const body = (await request.json()) as { token?: string; brand?: string; model?: string; year?: number };
    if (!body.token) return jsonError("Falta el enlace de reclamo.");
    const result = await withDb(contextFromUser(user), (client) =>
      claimExpressVehicle(client, user, body.token!, {
        brand: body.brand,
        model: body.model,
        year: body.year,
      }),
    );
    return jsonOk(result);
  } catch (error) {
    return handleDomainError(error);
  }
}
