import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { verifyGrantOtp } from "@/lib/domain";
import { handleDomainError } from "@/lib/api";
import { clientIp, clientUa, jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["WORKSHOP"]);
  if (!isUser(user)) return user;
  const { id } = await params;
  try {
    const body = (await request.json()) as { otp?: string };
    if (!body.otp) return jsonError("Ingresá el código de 6 números.");
    const result = await withDb(contextFromUser(user), (client) =>
      verifyGrantOtp(client, user, id, body.otp!, clientIp(request), clientUa(request)),
    );
    return jsonOk(result);
  } catch (error) {
    return handleDomainError(error);
  }
}
