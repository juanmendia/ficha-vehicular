import type { PoolClient } from "pg";
import { randomToken, signPayload, verifySignedPayload } from "./crypto";

const SIGNED_TTL_SECONDS = 120;

function supabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "fichavehicular-private";
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key, bucket };
}

export async function storePrivateFile(opts: {
  client: PoolClient;
  bytes: Buffer;
  mimeType: string;
  visibility: "TECHNICAL_SHARED" | "OWNER_PRIVATE";
  userId: string;
  prefix: string;
}): Promise<string> {
  const key = `${opts.prefix}/${randomToken(12)}`;
  const supabase = supabaseConfig();
  if (supabase) {
    const response = await fetch(
      `${supabase.url}/storage/v1/object/${supabase.bucket}/${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${supabase.key}`,
          apikey: supabase.key,
          "Content-Type": opts.mimeType,
          "x-upsert": "false",
        },
        body: new Uint8Array(opts.bytes),
      },
    );
    if (!response.ok) {
      throw new Error("No se pudo guardar el archivo en el almacenamiento");
    }
    return key;
  }

  await opts.client.query(
    `INSERT INTO storage_objects (storage_key, mime_type, bytes, visibility, created_by_user_id)
     VALUES ($1, $2, $3, $4, $5)`,
    [key, opts.mimeType, opts.bytes, opts.visibility, opts.userId],
  );
  return key;
}

export async function signedFileUrl(storageKey: string): Promise<string> {
  const supabase = supabaseConfig();
  if (supabase) {
    const response = await fetch(
      `${supabase.url}/storage/v1/object/sign/${supabase.bucket}/${encodeURIComponent(storageKey)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${supabase.key}`,
          apikey: supabase.key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiresIn: SIGNED_TTL_SECONDS }),
      },
    );
    if (!response.ok) {
      throw new Error("No se pudo firmar la URL del archivo");
    }
    const data = (await response.json()) as { signedURL?: string; signedUrl?: string };
    const signed = data.signedURL || data.signedUrl;
    if (!signed) throw new Error("URL firmada inválida");
    return signed.startsWith("http") ? signed : `${supabase.url}/storage/v1${signed}`;
  }

  const token = signPayload(storageKey, SIGNED_TTL_SECONDS);
  return `/api/files?token=${encodeURIComponent(token)}`;
}

export function readSignedFileKey(token: string): string | null {
  return verifySignedPayload(token);
}
