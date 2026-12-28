import { Client } from "pg";
import { hashPassword } from "../src/lib/password";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Falta ${name}. El seed no corre sin las contraseñas de demostración en variables de entorno.`);
    process.exit(1);
  }
  return value;
}

function sslConfig(connectionString: string) {
  try {
    const url = new URL(connectionString);
    if (["localhost", "127.0.0.1", "::1"].includes(url.hostname)) return undefined;
    if (url.searchParams.get("sslmode") === "disable") return undefined;
    return { rejectUnauthorized: false };
  } catch {
    return { rejectUnauthorized: false };
  }
}

async function upsertUser(
  client: Client,
  email: string,
  password: string,
  displayName: string,
  role: "ADMIN" | "WORKSHOP" | "OWNER",
  phone: string | null,
) {
  const hash = await hashPassword(password);
  const result = await client.query<{ id: string }>(
    `INSERT INTO users (email, phone_e164, password_hash, display_name, role, consent_version, consent_accepted_at)
     VALUES ($1,$2,$3,$4,$5,'2026-12-28.1', now())
     ON CONFLICT (email) DO UPDATE SET display_name = EXCLUDED.display_name
     RETURNING id`,
    [email, phone, hash, displayName, role],
  );
  return result.rows[0].id;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("Falta DATABASE_URL.");
    process.exit(1);
  }
  const adminPassword = required("SEED_ADMIN_PASSWORD");
  const ownerPassword = required("SEED_OWNER_PASSWORD");
  const tallerAPassword = required("SEED_TALLER_A_PASSWORD");
  const tallerBPassword = required("SEED_TALLER_B_PASSWORD");

  const client = new Client({ connectionString, ssl: sslConfig(connectionString) });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT set_config('app.role', 'SYSTEM', true)`);

    const locality = await client.query<{ id: string; province_id: string }>(
      `SELECT id, province_id FROM localities WHERE slug = 'santa-rosa' LIMIT 1`,
    );
    if (!locality.rows[0]) throw new Error("Faltan las migraciones de geografía.");

    const adminId = await upsertUser(client, "admin@demo.fichavehicular.local", adminPassword, "Admin demo", "ADMIN", null);
    const ownerId = await upsertUser(
      client,
      "dueno@demo.fichavehicular.local",
      ownerPassword,
      "Dueño demo",
      "OWNER",
      "+542954000001",
    );
    const tallerAUser = await upsertUser(
      client,
      "taller-a@demo.fichavehicular.local",
      tallerAPassword,
      "Taller A",
      "WORKSHOP",
      "+542954000011",
    );
    const tallerBUser = await upsertUser(
      client,
      "taller-b@demo.fichavehicular.local",
      tallerBPassword,
      "Taller B",
      "WORKSHOP",
      "+542954000022",
    );

    const workshopA = await client.query<{ id: string }>(
      `INSERT INTO workshops (name, slug, categories, province_id, locality_id, address_text, location, whatsapp_e164, verification_status, is_public_directory)
       VALUES ('Lubricentro Demo Centro', 'lubricentro-demo-centro', ARRAY['lubricentro'], $1, $2, 'Av. San Martín 100',
               ST_SetSRID(ST_MakePoint(-64.2906, -36.6208), 4326)::geography, '+542954000011', 'VERIFIED', true)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [locality.rows[0].province_id, locality.rows[0].id],
    );
    const workshopB = await client.query<{ id: string }>(
      `INSERT INTO workshops (name, slug, categories, province_id, locality_id, address_text, location, whatsapp_e164, verification_status, is_public_directory)
       VALUES ('Gomería Demo Parque', 'gomeria-demo-parque', ARRAY['gomeria'], $1, $2, 'Av. Luro 200',
               ST_SetSRID(ST_MakePoint(-64.2850, -36.6220), 4326)::geography, '+542954000022', 'VERIFIED', true)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [locality.rows[0].province_id, locality.rows[0].id],
    );

    await client.query(
      `INSERT INTO workshop_users (workshop_id, user_id, role, active)
       VALUES ($1,$2,'ADMIN', true)
       ON CONFLICT (workshop_id, user_id) DO NOTHING`,
      [workshopA.rows[0].id, tallerAUser],
    );
    await client.query(
      `INSERT INTO workshop_users (workshop_id, user_id, role, active)
       VALUES ($1,$2,'ADMIN', true)
       ON CONFLICT (workshop_id, user_id) DO NOTHING`,
      [workshopB.rows[0].id, tallerBUser],
    );

    const vehicle = await client.query<{ id: string }>(
      `INSERT INTO vehicles (plate_normalized, vehicle_type, brand, model, year, fuel_type, current_odometer_km, last_odometer_at)
       VALUES ('AB123CD', 'CAMIONETA', 'Toyota', 'Hilux', 2019, 'Diésel', 84500, now())
       ON CONFLICT (plate_normalized) DO UPDATE SET brand = EXCLUDED.brand
       RETURNING id`,
    );
    const ownership = await client.query<{ id: string }>(
      `INSERT INTO vehicle_ownerships (vehicle_id, owner_user_id, status)
       SELECT $1, $2, 'ACTIVE'
       WHERE NOT EXISTS (
         SELECT 1 FROM vehicle_ownerships WHERE vehicle_id = $1 AND status = 'ACTIVE'
       )
       RETURNING id`,
      [vehicle.rows[0].id, ownerId],
    );
    const ownershipId =
      ownership.rows[0]?.id ||
      (
        await client.query<{ id: string }>(
          `SELECT id FROM vehicle_ownerships WHERE vehicle_id = $1 AND status = 'ACTIVE'`,
          [vehicle.rows[0].id],
        )
      ).rows[0].id;

    const existingEvents = await client.query(`SELECT 1 FROM service_events WHERE vehicle_id = $1 LIMIT 1`, [
      vehicle.rows[0].id,
    ]);
    if (!existingEvents.rowCount) {
      const event = await client.query<{ id: string }>(
        `INSERT INTO service_events
          (vehicle_id, ownership_id_at_time, origin_seal, workshop_id, created_by_user_id, service_date, odometer_km, category, summary_title, technical_notes, structured_payload)
         VALUES ($1,$2,'VERIFIED_WORKSHOP',$3,$4,'2026-11-12',78200,'LUBRICENTRO','Cambio de aceite 5W-40','Filtro de aceite y de aire','{"oil_viscosity":"5W-40"}'::jsonb)
         RETURNING id`,
        [vehicle.rows[0].id, ownershipId, workshopA.rows[0].id, tallerAUser],
      );
      await client.query(
        `INSERT INTO service_event_private_financials
          (service_event_id, ownership_id_at_time, owner_user_id, workshop_id, amount_ars, invoice_number)
         VALUES ($1,$2,$3,$4,145000,'A-0001-00001234')`,
        [event.rows[0].id, ownershipId, ownerId, workshopA.rows[0].id],
      );
    }

    await client.query("COMMIT");
    console.log("Seed listo.");
    console.log("Cuentas demo: admin@demo.fichavehicular.local, dueno@demo.fichavehicular.local, taller-a@demo.fichavehicular.local, taller-b@demo.fichavehicular.local");
    void adminId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
