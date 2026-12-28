import { DomainError } from "./domain";
import { jsonError } from "./http";

export function appUrlFrom(request: Request): string {
  return process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
}

export function handleDomainError(error: unknown) {
  if (error instanceof DomainError) {
    return jsonError(error.message, error.status);
  }
  console.error(error);
  return jsonError("No se pudo completar la acción. Probá de nuevo.", 500);
}
