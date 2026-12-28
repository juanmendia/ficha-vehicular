import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { approveGrant } from "@/lib/domain";
import { handleDomainError } from "@/lib/api";
import { clientIp, clientUa, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["OWNER"]);
  if (!isUser(user)) return user;
  const { id } = await params;
  try {
    const result = await withDb(contextFromUser(user), (client) =>
      approveGrant(client, user, id, clientIp(request), clientUa(request)),
    );
    return jsonOk(result);
  } catch (error) {
    return handleDomainError(error);
  }
}
