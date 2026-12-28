import { cookies } from "next/headers";
import type { PoolClient } from "pg";
import { SESSION_COOKIE, SESSION_DAYS } from "./constants";
import { randomToken, sha256 } from "./crypto";
import { withDb, type DbContext } from "./db";
import type { UserRole } from "./constants";

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  phoneE164: string | null;
  workshopId: string | null;
  workshopName: string | null;
};

export function cookieSecure(): boolean {
  return process.env.NODE_ENV === "production";
}

export async function createSession(
  client: PoolClient,
  userId: string,
  ip: string | null,
  ua: string | null,
): Promise<string> {
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await client.query(
    `INSERT INTO sessions (user_id, token_hash, expires_at, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, sha256(token), expires.toISOString(), ip, ua],
  );
  return token;
}

export function sessionCookie(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: cookieSecure(),
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

export function clearSessionCookie() {
  return {
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: cookieSecure(),
    maxAge: 0,
  };
}

export async function readSessionToken(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

export async function getSessionUserFromToken(token: string | null): Promise<SessionUser | null> {
  if (!token) return null;
  return withDb({ role: "SYSTEM" }, async (client) => {
    const result = await client.query<{
      id: string;
      email: string;
      display_name: string;
      role: UserRole;
      phone_e164: string | null;
      workshop_id: string | null;
      workshop_name: string | null;
    }>(
      `SELECT u.id, u.email, u.display_name, u.role, u.phone_e164,
              wu.workshop_id, w.name AS workshop_name
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN workshop_users wu ON wu.user_id = u.id AND wu.active = true
         LEFT JOIN workshops w ON w.id = wu.workshop_id
        WHERE s.token_hash = $1
          AND s.expires_at > now()
          AND u.deleted_at IS NULL
        LIMIT 1`,
      [sha256(token)],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      role: row.role,
      phoneE164: row.phone_e164,
      workshopId: row.workshop_id,
      workshopName: row.workshop_name,
    };
  });
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  return getSessionUserFromToken(await readSessionToken());
}

export function contextFromUser(user: SessionUser | null): DbContext {
  if (!user) return { role: "SYSTEM" };
  return {
    userId: user.id,
    role: user.role,
    workshopId: user.workshopId,
  };
}

export async function destroySession(token: string | null): Promise<void> {
  if (!token) return;
  await withDb({ role: "SYSTEM" }, async (client) => {
    await client.query(`DELETE FROM sessions WHERE token_hash = $1`, [sha256(token)]);
  });
}
