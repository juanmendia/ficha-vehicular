import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { addAmendment } from "@/lib/domain";
import { handleDomainError } from "@/lib/api";
import { jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["WORKSHOP", "OWNER", "ADMIN"]);
  if (!isUser(user)) return user;
  const { id } = await params;
  try {
    const body = (await request.json()) as { reason?: string; correction?: Record<string, unknown> };
    if (!body.reason?.trim()) return jsonError("Indicá el motivo de la enmienda.");
    await withDb(contextFromUser(user), (client) =>
      addAmendment(client, user, id, body.reason!.trim(), body.correction ?? {}),
    );
    return jsonOk({ ok: true });
  } catch (error) {
    return handleDomainError(error);
  }
}
