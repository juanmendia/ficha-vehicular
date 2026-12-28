import { withDb } from "@/lib/db";
import { jsonError } from "@/lib/http";
import { readSignedFileKey } from "@/lib/storage";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return jsonError("Enlace inválido.", 400);
  const key = readSignedFileKey(token);
  if (!key) return jsonError("El enlace del archivo venció.", 403);
  const file = await withDb({ role: "SYSTEM" }, async (client) => {
    const result = await client.query<{ mime_type: string; bytes: Buffer }>(
      `SELECT mime_type, bytes FROM storage_objects WHERE storage_key = $1`,
      [key],
    );
    return result.rows[0] ?? null;
  });
  if (!file) return jsonError("No encontramos el archivo.", 404);
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.mime_type,
      "Cache-Control": "private, max-age=60",
    },
  });
}
