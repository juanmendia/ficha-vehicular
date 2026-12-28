import { jsonError } from "./http";
import { getCurrentUser, type SessionUser } from "./session";
import type { UserRole } from "./constants";

export async function requireUser(roles?: UserRole[]): Promise<SessionUser | Response> {
  const user = await getCurrentUser();
  if (!user) return jsonError("Tenés que ingresar para continuar.", 401);
  if (roles && !roles.includes(user.role)) {
    return jsonError("No tenés permiso para esta acción.", 403);
  }
  return user;
}

export function isUser(value: SessionUser | Response): value is SessionUser {
  return !(value instanceof Response) && "id" in value;
}
