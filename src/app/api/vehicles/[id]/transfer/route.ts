import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { transferOwnership } from "@/lib/domain";
import { handleDomainError } from "@/lib/api";
import { jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["OWNER"]);
  if (!isUser(user)) return user;
  const { id } = await params;
  try {
    const body = (await request.json()) as { nextOwnerEmail?: string | null };
    const result = await withDb(contextFromUser(user), (client) =>
      transferOwnership(client, user, id, body.nextOwnerEmail?.trim() || null),
    );
    return jsonOk({ ok: true, ...result });
  } catch (error) {
    return handleDomainError(error);
  }
}
