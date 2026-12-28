import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ChildProcess } from "node:child_process";
import { cookieJar, randomPassword, startApp, testDatabaseUrl, withPg } from "../helpers";

let server: ChildProcess | undefined;

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl();
  const migrate = spawnSync("npx", ["tsx", "scripts/migrate.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    encoding: "utf8",
  });
  if (migrate.status !== 0) {
    throw new Error(migrate.stderr || migrate.stdout || "migrate failed");
  }
  server = await startApp();
}, 120000);

afterAll(() => {
  server?.kill("SIGTERM");
});

async function register(role: "OWNER" | "WORKSHOP", suffix: string, password: string) {
  const jar = cookieJar();
  const email = `${role.toLowerCase()}-${suffix}@test.fichavehicular.local`;
  const response = await jar.fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      displayName: `${role} ${suffix}`,
      phone: `2954${Math.floor(100000 + Math.random() * 899999)}`,
      role,
      workshopName: role === "WORKSHOP" ? `Taller ${suffix}` : undefined,
      consentAccepted: true,
    }),
  });
  expect(response.status).toBe(200);
  return { jar, email };
}

describe("MVP integridad y privacidad", () => {
  it("el trigger bloquea UPDATE y DELETE en service_events", async () => {
    await withPg(async (client) => {
      const vehicle = await client.query<{ id: string }>(
        `INSERT INTO vehicles (plate_normalized, vehicle_type) VALUES ($1, 'AUTO') RETURNING id`,
        [`ZZ${Math.floor(100 + Math.random() * 899)}ZZ`],
      );
      const user = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, display_name, role)
         VALUES ($1, 'scrypt$00$00', 'Trigger', 'OWNER') RETURNING id`,
        [`trigger-${Date.now()}@test.fichavehicular.local`],
      );
      const event = await client.query<{ id: string }>(
        `INSERT INTO service_events
          (vehicle_id, origin_seal, created_by_user_id, odometer_km, category, summary_title)
         VALUES ($1, 'OWNER_SELF_REPORTED', $2, 1000, 'MECANICA', 'Prueba')
         RETURNING id`,
        [vehicle.rows[0].id, user.rows[0].id],
      );
      const { spawnSync } = await import("node:child_process");
      const update = spawnSync(
        "sudo",
        ["-u", "postgres", "psql", "-d", "fichavehicular_test", "-v", "ON_ERROR_STOP=1", "-c", `UPDATE service_events SET summary_title = 'hack' WHERE id = '${event.rows[0].id}'`],
        { encoding: "utf8" },
      );
      expect(update.status).not.toBe(0);
      expect(`${update.stderr}${update.stdout}`).toMatch(/append-only/);
      const del = spawnSync(
        "sudo",
        ["-u", "postgres", "psql", "-d", "fichavehicular_test", "-v", "ON_ERROR_STOP=1", "-c", `DELETE FROM service_events WHERE id = '${event.rows[0].id}'`],
        { encoding: "utf8" },
      );
      expect(del.status).not.toBe(0);
      expect(`${del.stderr}${del.stdout}`).toMatch(/append-only/);
    });
  });

  it("normaliza patentes y aísla precios entre talleres", async () => {
    const ownerPass = randomPassword();
    const tallerAPass = randomPassword();
    const tallerBPass = randomPassword();
    const owner = await register("OWNER", `o${Date.now()}`, ownerPass);
    const tallerA = await register("WORKSHOP", `a${Date.now()}`, tallerAPass);
    const tallerB = await register("WORKSHOP", `b${Date.now()}`, tallerBPass);

    const plate = `AB${String(Date.now()).slice(-3)}CD`;
    const created = await owner.jar.fetch("/api/vehicles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plate, vehicleType: "CAMIONETA", brand: "Toyota", model: "Hilux", currentOdometerKm: 80000 }),
    });
    expect(created.status).toBe(201);
    const vehicle = (await created.json()).vehicle;
    expect(vehicle.plateNormalized).toBe(plate);

    await withPg(async (client) => {
      await client.query(`UPDATE users SET dni = '30111222', address = 'Calle Falsa 123' WHERE email = $1`, [owner.email]);
    });

    const qrRes = await owner.jar.fetch(`/api/vehicles/${vehicle.id}/qr`, { method: "POST" });
    const qr = await qrRes.json();
    const scanA = await tallerA.jar.fetch("/api/grants/qr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: qr.token }),
    });
    expect(scanA.status).toBe(200);

    const secretPrice = "987654.32";
    const secretInvoice = "FAC-TALLER-A-999";
    const saveA = await tallerA.jar.fetch(`/api/vehicles/${vehicle.id}/services`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "LUBRICENTRO",
        odometerKm: 81000,
        summaryTitle: "Cambio de aceite",
        amountArs: Number(secretPrice),
        invoiceNumber: secretInvoice,
      }),
    });
    expect(saveA.status).toBe(201);

    const requestB = await tallerB.jar.fetch("/api/grants/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plate }),
    });
    const pending = await requestB.json();
    expect(pending.grantId).toBeTruthy();

    const inbox = await owner.jar.fetch("/api/inbox");
    const notes = (await inbox.json()).notifications as Array<{ payload_json: { otp?: string; grantId?: string } }>;
    const otp = notes.find((note) => note.payload_json?.grantId === pending.grantId)?.payload_json?.otp;
    expect(otp).toMatch(/^\d{6}$/);

    const otpRes = await tallerB.jar.fetch(`/api/grants/${pending.grantId}/otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ otp }),
    });
    expect(otpRes.status).toBe(200);

    const historyB = await tallerB.jar.fetch(`/api/vehicles/${vehicle.id}`);
    expect(historyB.status).toBe(200);
    const historyJson = await historyB.json();
    const raw = JSON.stringify(historyJson);
    expect(raw).not.toContain(secretPrice);
    expect(raw).not.toContain(secretInvoice);
    expect(raw).not.toContain("30111222");
    expect(raw).not.toContain("Calle Falsa 123");
    expect(raw).not.toContain(owner.email);
    expect(historyJson.events.length).toBeGreaterThan(0);

    const revoke = await owner.jar.fetch(`/api/grants/${pending.grantId}/revoke`, { method: "POST" });
    expect(revoke.status).toBe(200);
    const blocked = await tallerB.jar.fetch(`/api/vehicles/${vehicle.id}`);
    expect(blocked.status).toBe(403);
  });

  it("transfiere la titularidad y oculta finanzas del dueño anterior", async () => {
    const ownerPass = randomPassword();
    const nextPass = randomPassword();
    const owner = await register("OWNER", `t1${Date.now()}`, ownerPass);
    const next = await register("OWNER", `t2${Date.now()}`, nextPass);
    const created = await owner.jar.fetch("/api/vehicles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plate: `XYZ${String(Date.now()).slice(-3)}`, vehicleType: "AUTO", currentOdometerKm: 12000 }),
    });
    const vehicle = (await created.json()).vehicle;
    expect(vehicle.plateNormalized).toMatch(/^XYZ\d{3}$/);

    await owner.jar.fetch(`/api/vehicles/${vehicle.id}/services`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "MECANICA",
        odometerKm: 12100,
        summaryTitle: "Pastillas",
        amountArs: 55555,
        invoiceNumber: "DUENO-PRIVADO-1",
      }),
    });

    const transfer = await owner.jar.fetch(`/api/vehicles/${vehicle.id}/transfer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nextOwnerEmail: next.email }),
    });
    expect(transfer.status).toBe(200);

    const oldView = await owner.jar.fetch(`/api/vehicles/${vehicle.id}`);
    expect(oldView.status).toBe(404);

    const newView = await next.jar.fetch(`/api/vehicles/${vehicle.id}`);
    expect(newView.status).toBe(200);
    const payload = await newView.json();
    const raw = JSON.stringify(payload);
    expect(raw).toContain("Pastillas");
    expect(raw).not.toContain("55555");
    expect(raw).not.toContain("DUENO-PRIVADO-1");
  });
});
