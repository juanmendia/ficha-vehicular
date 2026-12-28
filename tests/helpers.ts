import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { Client } from "pg";

export const TEST_PORT = 3456;
export const TEST_URL = `http://127.0.0.1:${TEST_PORT}`;

export function testDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Definí TEST_DATABASE_URL o DATABASE_URL para correr los tests.");
  }
  return url;
}

export function randomPassword() {
  return `T${randomBytes(9).toString("base64url")}9a`;
}

export async function withPg<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    await client.query(`SELECT set_config('app.role', 'SYSTEM', false)`);
    return await fn(client);
  } finally {
    await client.end();
  }
}

export async function waitFor(url: string, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok || response.status === 404 || response.status === 401) return;
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`No respondió ${url}`);
}

export async function startApp(): Promise<ChildProcess> {
  const { spawnSync } = await import("node:child_process");
  spawnSync("pkill", ["-f", `next start -p ${TEST_PORT}`]);
  await new Promise((resolve) => setTimeout(resolve, 400));
  const child = spawn("npx", ["next", "start", "-p", String(TEST_PORT)], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl(),
      APP_SECRET: process.env.APP_SECRET || randomBytes(24).toString("hex"),
      NEXT_PUBLIC_APP_URL: TEST_URL,
      NODE_ENV: "production",
    },
    stdio: "pipe",
  });
  await waitFor(`${TEST_URL}/`);
  return child;
}

export function cookieJar() {
  let cookie = "";
  return {
    async fetch(path: string, init: RequestInit = {}) {
      const headers = new Headers(init.headers);
      if (cookie) headers.set("cookie", cookie);
      const response = await fetch(`${TEST_URL}${path}`, { ...init, headers });
      const setCookie = response.headers.get("set-cookie");
      if (setCookie) cookie = setCookie.split(";")[0];
      return response;
    },
  };
}
