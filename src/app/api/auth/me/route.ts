import { jsonError, jsonOk } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("Tenés que ingresar para continuar.", 401);
  return jsonOk({
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    workshopId: user.workshopId,
    workshopName: user.workshopName,
  });
}
