import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";
import { signedFileUrl, storePrivateFile } from "@/lib/storage";

export async function POST(request: Request) {
  const user = await requireUser(["OWNER", "WORKSHOP"]);
  if (!isUser(user)) return user;
  try {
    const form = await request.formData();
    const file = form.get("file");
    const visibility = form.get("visibility") === "OWNER_PRIVATE" ? "OWNER_PRIVATE" : "TECHNICAL_SHARED";
    if (!(file instanceof File)) return jsonError("Adjuntá un archivo.");
    if (file.size > 4_000_000) return jsonError("El archivo es demasiado grande.");
    const bytes = Buffer.from(await file.arrayBuffer());
    const stored = await withDb(contextFromUser(user), async (client) => {
      const key = await storePrivateFile({
        client,
        bytes,
        mimeType: file.type || "application/octet-stream",
        visibility,
        userId: user.id,
        prefix: visibility === "OWNER_PRIVATE" ? "receipts" : "photos",
      });
      const url = await signedFileUrl(key);
      return { key, url };
    });
    return jsonOk(stored, 201);
  } catch (error) {
    return handleDomainError(error);
  }
}
