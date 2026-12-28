import { Pool, type PoolClient, type QueryResultRow } from "pg";

export type DbRole = "ADMIN" | "WORKSHOP" | "OWNER" | "SYSTEM" | null;

export type DbContext = {
  userId?: string | null;
  role?: DbRole;
  workshopId?: string | null;
};

let pool: Pool | null = null;

function sslConfig(connectionString: string) {
  try {
    const url = new URL(connectionString);
    const host = url.hostname;
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return undefined;
    }
    if (url.searchParams.get("sslmode") === "disable") {
      return undefined;
    }
    return { rejectUnauthorized: false };
  } catch {
    return { rejectUnauthorized: false };
  }
}

export function getPool(): Pool {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }
  pool = new Pool({
    connectionString,
    ssl: sslConfig(connectionString),
    max: 8,
  });
  return pool;
}

export async function withDb<T>(ctx: DbContext, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT expire_stale_grants()");
    await client.query("SELECT set_config('app.user_id', $1, true)", [ctx.userId ?? ""]);
    await client.query("SELECT set_config('app.role', $1, true)", [ctx.role ?? ""]);
    await client.query("SELECT set_config('app.workshop_id', $1, true)", [ctx.workshopId ?? ""]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function querySystem<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  return withDb({ role: "SYSTEM" }, async (client) => {
    const result = await client.query<T>(text, params);
    return result.rows;
  });
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
