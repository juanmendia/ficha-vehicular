import type { PoolClient } from "pg";
import { CONSENT_VERSION, EXPRESS_CLAIM_DAYS, GRANT_HOURS, OTP_MAX_ATTEMPTS, OTP_TTL_MINUTES, QR_TTL_MINUTES } from "./constants";
import { hashesEqual, randomOtp, randomToken, sha256 } from "./crypto";
import { writeAudit } from "./audit";
import { sendOwnerMessage } from "./messaging";
import { formatPlate, normalizePlate } from "./plates";
import { currentOwnership } from "./history";
import type { SessionUser } from "./session";
import type { VehicleType } from "./constants";

export class DomainError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function withSystem<T>(client: PoolClient, fn: () => Promise<T>): Promise<T> {
  const role = await client.query<{ role: string }>(`SELECT current_setting('app.role', true) AS role`);
  const userId = await client.query<{ id: string }>(`SELECT current_setting('app.user_id', true) AS id`);
  const workshopId = await client.query<{ id: string }>(`SELECT current_setting('app.workshop_id', true) AS id`);
  await client.query(`SELECT set_config('app.role', 'SYSTEM', true)`);
  try {
    return await fn();
  } finally {
    await client.query(`SELECT set_config('app.role', $1, true)`, [role.rows[0]?.role ?? ""]);
    await client.query(`SELECT set_config('app.user_id', $1, true)`, [userId.rows[0]?.id ?? ""]);
    await client.query(`SELECT set_config('app.workshop_id', $1, true)`, [workshopId.rows[0]?.id ?? ""]);
  }
}

export async function recordConsent(
  client: PoolClient,
  userId: string,
  purpose: string,
  ip: string | null,
  ua: string | null,
) {
  await client.query(
    `INSERT INTO consent_logs (user_id, consent_version, purpose, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, CONSENT_VERSION, purpose, ip, ua],
  );
  await writeAudit(client, {
    actorUserId: userId,
    action: "CONSENT_ACCEPTED",
    metadata: { purpose, consentVersion: CONSENT_VERSION },
  });
}

export async function createVehicleForOwner(
  client: PoolClient,
  owner: SessionUser,
  input: {
    plate: string;
    vehicleType: VehicleType;
    brand?: string;
    model?: string;
    year?: number;
    currentOdometerKm?: number;
  },
) {
  const plate = normalizePlate(input.plate);
  if (!plate) throw new DomainError("Revisá la patente. Ejemplo: AB 123 CD.");
  const existing = await withSystem(client, () =>
    client.query<{ id: string }>(`SELECT id FROM vehicles WHERE plate_normalized = $1`, [plate]),
  );
  if (existing.rows[0]) {
    const ownership = await withSystem(client, () => currentOwnership(client, existing.rows[0].id));
    if (ownership?.owner_user_id === owner.id) {
      return existing.rows[0].id;
    }
    throw new DomainError("Esa patente ya tiene una ficha. Pedí la transferencia o el reclamo.", 409);
  }
  const inserted = await client.query<{ id: string }>(
    `INSERT INTO vehicles (plate_normalized, vehicle_type, brand, model, year, current_odometer_km, last_odometer_at)
     VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $6::int IS NULL THEN NULL ELSE now() END)
     RETURNING id`,
    [
      plate,
      input.vehicleType,
      input.brand ?? null,
      input.model ?? null,
      input.year ?? null,
      input.currentOdometerKm ?? null,
    ],
  );
  const vehicleId = inserted.rows[0].id;
  await client.query(
    `INSERT INTO vehicle_ownerships (vehicle_id, owner_user_id, status)
     VALUES ($1, $2, 'ACTIVE')`,
    [vehicleId, owner.id],
  );
  return vehicleId;
}

export async function issueQrToken(client: PoolClient, owner: SessionUser, vehicleId: string) {
  const ownership = await currentOwnership(client, vehicleId);
  if (!ownership || ownership.owner_user_id !== owner.id) {
    throw new DomainError("No encontramos ese vehículo en tu ficha.", 404);
  }
  const token = randomToken();
  const expires = new Date(Date.now() + QR_TTL_MINUTES * 60 * 1000);
  await client.query(
    `UPDATE qr_access_tokens SET used_at = now()
      WHERE vehicle_id = $1 AND owner_user_id = $2 AND used_at IS NULL`,
    [vehicleId, owner.id],
  );
  await client.query(
    `INSERT INTO qr_access_tokens (vehicle_id, owner_user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [vehicleId, owner.id, sha256(token), expires.toISOString()],
  );
  return { token, expiresAt: expires.toISOString() };
}

export async function consumeQrToken(
  client: PoolClient,
  workshopUser: SessionUser,
  token: string,
  ip: string | null,
  ua: string | null,
) {
  if (!workshopUser.workshopId) throw new DomainError("Tu usuario no está asociado a un taller.", 403);
  const found = await withSystem(client, () =>
    client.query<{
      id: string;
      vehicle_id: string;
      owner_user_id: string;
      expires_at: string;
      used_at: string | null;
    }>(
      `SELECT id, vehicle_id, owner_user_id, expires_at, used_at
         FROM qr_access_tokens WHERE token_hash = $1`,
      [sha256(token)],
    ),
  );
  const qr = found.rows[0];
  if (!qr || qr.used_at || new Date(qr.expires_at).getTime() < Date.now()) {
    throw new DomainError("Ese código venció. Pedile al dueño uno nuevo.", 400);
  }
  await client.query(
    `UPDATE qr_access_tokens SET used_at = now(), used_by_workshop_id = $2 WHERE id = $1`,
    [qr.id, workshopUser.workshopId],
  );
  const grant = await activateGrant(client, {
    vehicleId: qr.vehicle_id,
    ownerUserId: qr.owner_user_id,
    workshopId: workshopUser.workshopId,
    workshopUserId: workshopUser.id,
    method: "QR_TEMP",
    ip,
    ua,
  });
  return grant;
}

async function activateGrant(
  client: PoolClient,
  input: {
    vehicleId: string;
    ownerUserId: string;
    workshopId: string;
    workshopUserId: string;
    method: "QR_TEMP" | "WHATSAPP_ONE_TAP" | "OTP_6_DIGITS" | "EXPRESS_CLAIM";
    ip: string | null;
    ua: string | null;
    grantId?: string;
  },
) {
  const expires = new Date(Date.now() + GRANT_HOURS * 60 * 60 * 1000);
  let grantId = input.grantId;
  if (grantId) {
    await client.query(
      `UPDATE access_grants
          SET status = 'ACTIVE', granted_at = now(), expires_at = $2,
              consent_version = $3, ip_address = $4, user_agent = $5, auth_method = $6
        WHERE id = $1`,
      [grantId, expires.toISOString(), CONSENT_VERSION, input.ip, input.ua, input.method],
    );
  } else {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO access_grants
        (vehicle_id, owner_user_id, workshop_id, requested_by_workshop_user_id, auth_method,
         status, granted_at, expires_at, consent_version, ip_address, user_agent)
       VALUES ($1,$2,$3,$4,$5,'ACTIVE', now(), $6, $7, $8, $9)
       RETURNING id`,
      [
        input.vehicleId,
        input.ownerUserId,
        input.workshopId,
        input.workshopUserId,
        input.method,
        expires.toISOString(),
        CONSENT_VERSION,
        input.ip,
        input.ua,
      ],
    );
    grantId = inserted.rows[0].id;
  }
  await writeAudit(client, {
    vehicleId: input.vehicleId,
    grantId,
    actorUserId: input.ownerUserId,
    workshopId: input.workshopId,
    action: "GRANT_APPROVED",
    metadata: { method: input.method, hours: GRANT_HOURS },
  });
  return { grantId, vehicleId: input.vehicleId, expiresAt: expires.toISOString() };
}

export async function requestAccessByPlate(
  client: PoolClient,
  workshopUser: SessionUser,
  plateInput: string,
  ip: string | null,
  ua: string | null,
  appUrl: string,
) {
  if (!workshopUser.workshopId) throw new DomainError("Tu usuario no está asociado a un taller.", 403);
  const plate = normalizePlate(plateInput);
  if (!plate) throw new DomainError("Revisá la patente. Ejemplo: AB 123 CD.");

  const vehicle = await withSystem(client, () =>
    client.query<{ id: string }>(`SELECT id FROM vehicles WHERE plate_normalized = $1`, [plate]),
  );
  if (!vehicle.rows[0]) {
    return { found: false, plate: formatPlate(plate), needsExpress: true };
  }
  const ownership = await withSystem(client, () => currentOwnership(client, vehicle.rows[0].id));
  if (!ownership?.owner_user_id) {
    return { found: true, plate: formatPlate(plate), needsExpress: true, vehicleId: vehicle.rows[0].id };
  }

  const existing = await client.query<{ id: string; status: string }>(
    `SELECT id, status FROM access_grants
      WHERE vehicle_id = $1 AND workshop_id = $2 AND status IN ('PENDING', 'ACTIVE')
      ORDER BY created_at DESC LIMIT 1`,
    [vehicle.rows[0].id, workshopUser.workshopId],
  );
  if (existing.rows[0]?.status === "ACTIVE") {
    return {
      found: true,
      plate: formatPlate(plate),
      grantId: existing.rows[0].id,
      status: "ACTIVE",
      vehicleId: vehicle.rows[0].id,
    };
  }

  const otp = randomOtp();
  const otpExpires = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);
  const inserted = await client.query<{ id: string }>(
    `INSERT INTO access_grants
      (vehicle_id, owner_user_id, workshop_id, requested_by_workshop_user_id, auth_method,
       status, otp_hash, otp_expires_at, ip_address, user_agent)
     VALUES ($1,$2,$3,$4,'WHATSAPP_ONE_TAP','PENDING',$5,$6,$7,$8)
     RETURNING id`,
    [
      vehicle.rows[0].id,
      ownership.owner_user_id,
      workshopUser.workshopId,
      workshopUser.id,
      sha256(otp),
      otpExpires.toISOString(),
      ip,
      ua,
    ],
  );
  const grantId = inserted.rows[0].id;
  await writeAudit(client, {
    vehicleId: vehicle.rows[0].id,
    grantId,
    actorUserId: workshopUser.id,
    workshopId: workshopUser.workshopId,
    action: "GRANT_REQUESTED",
  });

  const owner = await withSystem(client, () =>
    client.query<{ phone_e164: string | null; email: string }>(
      `SELECT phone_e164, email FROM users WHERE id = $1`,
      [ownership.owner_user_id],
    ),
  );
  const workshop = await client.query<{ name: string }>(`SELECT name FROM workshops WHERE id = $1`, [
    workshopUser.workshopId,
  ]);
  await sendOwnerMessage(client, {
    userId: ownership.owner_user_id,
    phoneE164: owner.rows[0]?.phone_e164,
    email: owner.rows[0]?.email,
    title: "Pedido de acceso a tu ficha",
    body: `${workshop.rows[0]?.name ?? "Un taller"} quiere ver la historia clínica de ${formatPlate(plate)} y cargar el trabajo de hoy. El acceso dura ${GRANT_HOURS} horas. No ve precios ni tus datos personales. Código: ${otp}`,
    actionUrl: `${appUrl}/dueno/accesos`,
    payload: { grantId, otp, plate: formatPlate(plate) },
  });

  return {
    found: true,
    plate: formatPlate(plate),
    grantId,
    status: "PENDING",
    needsExpress: false,
  };
}

export async function approveGrant(
  client: PoolClient,
  owner: SessionUser,
  grantId: string,
  ip: string | null,
  ua: string | null,
) {
  const grant = await client.query<{
    id: string;
    owner_user_id: string;
    vehicle_id: string;
    workshop_id: string;
    requested_by_workshop_user_id: string;
    status: string;
  }>(`SELECT * FROM access_grants WHERE id = $1`, [grantId]);
  const row = grant.rows[0];
  if (!row || row.owner_user_id !== owner.id) throw new DomainError("No encontramos ese pedido.", 404);
  if (row.status !== "PENDING") throw new DomainError("Ese pedido ya no está pendiente.", 409);
  return activateGrant(client, {
    vehicleId: row.vehicle_id,
    ownerUserId: owner.id,
    workshopId: row.workshop_id,
    workshopUserId: row.requested_by_workshop_user_id,
    method: "WHATSAPP_ONE_TAP",
    ip,
    ua,
    grantId: row.id,
  });
}

export async function rejectGrant(client: PoolClient, owner: SessionUser, grantId: string) {
  const grant = await client.query<{ id: string; owner_user_id: string; vehicle_id: string; workshop_id: string; status: string }>(
    `SELECT id, owner_user_id, vehicle_id, workshop_id, status FROM access_grants WHERE id = $1`,
    [grantId],
  );
  const row = grant.rows[0];
  if (!row || row.owner_user_id !== owner.id) throw new DomainError("No encontramos ese pedido.", 404);
  await client.query(`UPDATE access_grants SET status = 'REJECTED' WHERE id = $1`, [grantId]);
  await writeAudit(client, {
    vehicleId: row.vehicle_id,
    grantId,
    actorUserId: owner.id,
    workshopId: row.workshop_id,
    action: "GRANT_REJECTED",
  });
}

export async function verifyGrantOtp(
  client: PoolClient,
  workshopUser: SessionUser,
  grantId: string,
  otp: string,
  ip: string | null,
  ua: string | null,
) {
  if (!workshopUser.workshopId) throw new DomainError("Tu usuario no está asociado a un taller.", 403);
  const grant = await client.query<{
    id: string;
    workshop_id: string;
    owner_user_id: string;
    vehicle_id: string;
    status: string;
    otp_hash: string | null;
    otp_attempts: number;
    otp_expires_at: string | null;
  }>(`SELECT * FROM access_grants WHERE id = $1`, [grantId]);
  const row = grant.rows[0];
  if (!row || row.workshop_id !== workshopUser.workshopId) {
    throw new DomainError("No encontramos ese pedido.", 404);
  }
  if (row.status !== "PENDING") throw new DomainError("Ese pedido ya no está pendiente.", 409);
  if (!row.otp_hash || !row.otp_expires_at || new Date(row.otp_expires_at).getTime() < Date.now()) {
    throw new DomainError("Ese código venció. Pedile al dueño uno nuevo.", 400);
  }
  if (row.otp_attempts >= OTP_MAX_ATTEMPTS) {
    throw new DomainError("Se agotaron los intentos. Pedile al dueño un código nuevo.", 429);
  }
  const ok = hashesEqual(row.otp_hash, sha256(otp.trim()));
  if (!ok) {
    await client.query(`UPDATE access_grants SET otp_attempts = otp_attempts + 1 WHERE id = $1`, [grantId]);
    throw new DomainError("Ese código no coincide o venció. Pedile al dueño uno nuevo.", 400);
  }
  return activateGrant(client, {
    vehicleId: row.vehicle_id,
    ownerUserId: row.owner_user_id,
    workshopId: row.workshop_id,
    workshopUserId: workshopUser.id,
    method: "OTP_6_DIGITS",
    ip,
    ua,
    grantId: row.id,
  });
}

export async function revokeGrant(client: PoolClient, owner: SessionUser, grantId: string) {
  const grant = await client.query<{
    id: string;
    owner_user_id: string;
    vehicle_id: string;
    workshop_id: string;
    status: string;
  }>(`SELECT id, owner_user_id, vehicle_id, workshop_id, status FROM access_grants WHERE id = $1`, [grantId]);
  const row = grant.rows[0];
  if (!row || row.owner_user_id !== owner.id) throw new DomainError("No encontramos ese acceso.", 404);
  await client.query(
    `UPDATE access_grants
        SET status = 'REVOKED', revoked_at = now(), revoked_by_user_id = $2
      WHERE id = $1`,
    [grantId, owner.id],
  );
  await writeAudit(client, {
    vehicleId: row.vehicle_id,
    grantId,
    actorUserId: owner.id,
    workshopId: row.workshop_id,
    action: "GRANT_REVOKED",
  });
}

export async function appendServiceEvent(
  client: PoolClient,
  actor: SessionUser,
  input: {
    vehicleId: string;
    category: string;
    odometerKm: number;
    summaryTitle: string;
    technicalNotes?: string;
    structuredPayload?: Record<string, unknown>;
    serviceDate?: string;
    financials?: {
      amountArs?: number | null;
      paymentMethod?: string | null;
      invoiceNumber?: string | null;
      ownerPrivateNotes?: string | null;
    };
    origin: "VERIFIED_WORKSHOP" | "OWNER_SELF_REPORTED";
    grantId?: string | null;
    expressClaimId?: string | null;
  },
) {
  const vehicle = await client.query<{ current_odometer_km: number | null }>(
    `SELECT current_odometer_km FROM vehicles WHERE id = $1`,
    [input.vehicleId],
  );
  if (!vehicle.rows[0]) throw new DomainError("No encontramos ese vehículo.", 404);
  const previous = vehicle.rows[0].current_odometer_km;
  const anomaly = previous != null && input.odometerKm < previous;
  const ownership = await currentOwnership(client, input.vehicleId);

  const inserted = await client.query<{ id: string }>(
    `INSERT INTO service_events
      (vehicle_id, ownership_id_at_time, origin_seal, workshop_id, created_by_user_id, access_grant_id,
       express_claim_id, service_date, odometer_km, odometer_anomaly_flag, category, summary_title,
       technical_notes, structured_payload)
     VALUES ($1,$2,$3,$4,$5,$6,$7, COALESCE($8::date, CURRENT_DATE), $9, $10, $11::service_category, $12, $13, $14::jsonb)
     RETURNING id`,
    [
      input.vehicleId,
      ownership?.id ?? null,
      input.origin,
      input.origin === "VERIFIED_WORKSHOP" ? actor.workshopId : null,
      actor.id,
      input.grantId ?? null,
      input.expressClaimId ?? null,
      input.serviceDate ?? null,
      input.odometerKm,
      anomaly,
      input.category,
      input.summaryTitle,
      input.technicalNotes ?? null,
      JSON.stringify(input.structuredPayload ?? {}),
    ],
  );
  const eventId = inserted.rows[0].id;

  if (input.financials && (input.financials.amountArs != null || input.financials.invoiceNumber || input.financials.ownerPrivateNotes)) {
    await client.query(
      `INSERT INTO service_event_private_financials
        (service_event_id, ownership_id_at_time, owner_user_id, workshop_id, amount_ars, payment_method, invoice_number, owner_private_notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        eventId,
        ownership?.id ?? null,
        ownership?.owner_user_id ?? (input.origin === "OWNER_SELF_REPORTED" ? actor.id : null),
        input.origin === "VERIFIED_WORKSHOP" ? actor.workshopId : null,
        input.financials.amountArs ?? null,
        input.financials.paymentMethod ?? null,
        input.financials.invoiceNumber ?? null,
        input.financials.ownerPrivateNotes ?? null,
      ],
    );
  }

  if (!anomaly) {
    await client.query(
      `UPDATE vehicles SET current_odometer_km = $2, last_odometer_at = now() WHERE id = $1`,
      [input.vehicleId, input.odometerKm],
    );
  }

  const nextKm = Number((input.structuredPayload as { next_service_km?: number } | undefined)?.next_service_km);
  const nextDate = (input.structuredPayload as { next_service_date?: string } | undefined)?.next_service_date;
  if (ownership?.owner_user_id && (nextKm || nextDate)) {
    await withSystem(client, () =>
      client.query(
        `INSERT INTO maintenance_reminders
          (vehicle_id, owner_user_id, source_event_id, reminder_type, due_date, due_km_estimated, channel, status)
         VALUES ($1,$2,$3,$4,$5,$6,'IN_APP','SCHEDULED')`,
        [
          input.vehicleId,
          ownership.owner_user_id,
          eventId,
          input.category === "GOMERIA" ? "TIRE_ROTATION" : input.category === "LUBRICENTRO" ? "OIL_CHANGE" : "GENERAL_SERVICE",
          nextDate ?? null,
          Number.isFinite(nextKm) ? nextKm : null,
        ],
      ),
    );
  }

  await writeAudit(client, {
    vehicleId: input.vehicleId,
    grantId: input.grantId ?? null,
    actorUserId: actor.id,
    workshopId: actor.workshopId,
    action: "EVENT_APPENDED",
    metadata: { eventId, anomaly },
  });

  return { eventId, odometerAnomaly: anomaly, previousKm: previous };
}

export async function addAmendment(
  client: PoolClient,
  actor: SessionUser,
  eventId: string,
  reason: string,
  correction: Record<string, unknown>,
) {
  const event = await client.query<{ id: string; workshop_id: string | null; vehicle_id: string }>(
    `SELECT id, workshop_id, vehicle_id FROM service_events WHERE id = $1`,
    [eventId],
  );
  const row = event.rows[0];
  if (!row) throw new DomainError("No encontramos ese registro.", 404);
  if (actor.role === "WORKSHOP" && row.workshop_id !== actor.workshopId) {
    throw new DomainError("Solo el taller que cargó el registro puede enmendarlo.", 403);
  }
  await client.query(
    `INSERT INTO service_event_amendments
      (service_event_id, created_by_user_id, workshop_id, reason, correction_payload)
     VALUES ($1,$2,$3,$4,$5::jsonb)`,
    [eventId, actor.id, actor.workshopId, reason, JSON.stringify(correction)],
  );
  await writeAudit(client, {
    vehicleId: row.vehicle_id,
    actorUserId: actor.id,
    workshopId: actor.workshopId,
    action: "AMENDMENT_ADDED",
    metadata: { eventId },
  });
}

export async function transferOwnership(
  client: PoolClient,
  owner: SessionUser,
  vehicleId: string,
  nextOwnerEmail: string | null,
) {
  const ownership = await currentOwnership(client, vehicleId);
  if (!ownership || ownership.owner_user_id !== owner.id) {
    throw new DomainError("No encontramos ese vehículo en tu ficha.", 404);
  }
  await client.query(
    `UPDATE vehicle_ownerships SET status = 'TRANSFERRED', valid_to = now() WHERE id = $1`,
    [ownership.id],
  );
  await client.query(
    `UPDATE access_grants
        SET status = 'REVOKED', revoked_at = now(), revoked_by_user_id = $2
      WHERE vehicle_id = $1 AND status IN ('PENDING', 'ACTIVE')`,
    [vehicleId, owner.id],
  );

  let nextOwnerId: string | null = null;
  if (nextOwnerEmail) {
    const next = await withSystem(client, () =>
      client.query<{ id: string; role: string }>(
        `SELECT id, role FROM users WHERE email = $1 AND deleted_at IS NULL`,
        [nextOwnerEmail.trim().toLowerCase()],
      ),
    );
    if (!next.rows[0] || next.rows[0].role !== "OWNER") {
      throw new DomainError("No encontramos una cuenta de dueño con ese correo.", 404);
    }
    nextOwnerId = next.rows[0].id;
    await client.query(
      `INSERT INTO vehicle_ownerships (vehicle_id, owner_user_id, status)
       VALUES ($1, $2, 'ACTIVE')`,
      [vehicleId, nextOwnerId],
    );
  }

  await writeAudit(client, {
    vehicleId,
    actorUserId: owner.id,
    action: nextOwnerId ? "OWNERSHIP_TRANSFERRED" : "OWNERSHIP_DISASSOCIATED",
    metadata: { previousOwnershipId: ownership.id, nextOwnerId },
  });
  return { transferredTo: nextOwnerId };
}

export async function createExpressClaim(
  client: PoolClient,
  workshopUser: SessionUser,
  input: {
    plate: string;
    vehicleType: VehicleType;
    ownerPhone?: string | null;
    ownerEmail?: string | null;
    category: string;
    odometerKm: number;
    summaryTitle: string;
    technicalNotes?: string;
    structuredPayload?: Record<string, unknown>;
    financials?: {
      amountArs?: number | null;
      invoiceNumber?: string | null;
    };
  },
  appUrl: string,
) {
  if (!workshopUser.workshopId) throw new DomainError("Tu usuario no está asociado a un taller.", 403);
  const plate = normalizePlate(input.plate);
  if (!plate) throw new DomainError("Revisá la patente. Ejemplo: AB 123 CD.");
  if (!input.ownerPhone && !input.ownerEmail) {
    throw new DomainError("Dejá un teléfono o un correo del dueño.");
  }

  let vehicleId: string;
  const existing = await withSystem(client, () =>
    client.query<{ id: string }>(`SELECT id FROM vehicles WHERE plate_normalized = $1`, [plate]),
  );
  if (existing.rows[0]) {
    vehicleId = existing.rows[0].id;
    const ownership = await currentOwnership(client, vehicleId);
    if (ownership?.owner_user_id) {
      throw new DomainError("Esa patente ya tiene dueño. Pedí acceso con QR u OTP.", 409);
    }
  } else {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO vehicles (plate_normalized, vehicle_type, current_odometer_km, last_odometer_at)
       VALUES ($1, $2, $3, now()) RETURNING id`,
      [plate, input.vehicleType, input.odometerKm],
    );
    vehicleId = inserted.rows[0].id;
  }

  const token = randomToken();
  const expires = new Date(Date.now() + EXPRESS_CLAIM_DAYS * 24 * 60 * 60 * 1000);
  const claim = await client.query<{ id: string }>(
    `INSERT INTO express_claims
      (vehicle_id, workshop_id, owner_phone_e164, owner_email, claim_token_hash, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING id`,
    [vehicleId, workshopUser.workshopId, input.ownerPhone ?? null, input.ownerEmail ?? null, sha256(token), expires.toISOString()],
  );

  const event = await appendServiceEvent(client, workshopUser, {
    vehicleId,
    category: input.category,
    odometerKm: input.odometerKm,
    summaryTitle: input.summaryTitle,
    technicalNotes: input.technicalNotes,
    structuredPayload: input.structuredPayload,
    financials: input.financials,
    origin: "VERIFIED_WORKSHOP",
    expressClaimId: claim.rows[0].id,
  });

  await client.query(`UPDATE express_claims SET service_event_id = $2 WHERE id = $1`, [
    claim.rows[0].id,
    event.eventId,
  ]);

  const claimUrl = `${appUrl}/reclamar/${token}`;
  await sendOwnerMessage(client, {
    phoneE164: input.ownerPhone,
    email: input.ownerEmail,
    title: "Tu ficha vehicular está lista para reclamar",
    body: `El taller cargó un trabajo verificado de ${formatPlate(plate)}. Reclamá tu ficha en 1 toque: ${claimUrl}`,
    actionUrl: claimUrl,
    payload: { claimId: claim.rows[0].id, plate: formatPlate(plate) },
  });
  await writeAudit(client, {
    vehicleId,
    actorUserId: workshopUser.id,
    workshopId: workshopUser.workshopId,
    action: "EXPRESS_CREATED",
    metadata: { claimId: claim.rows[0].id },
  });

  return { vehicleId, claimId: claim.rows[0].id, claimUrl, token, eventId: event.eventId };
}

export async function claimExpressVehicle(
  client: PoolClient,
  owner: SessionUser,
  token: string,
  extras?: { brand?: string; model?: string; year?: number },
) {
  const claim = await withSystem(client, () =>
    client.query<{
      id: string;
      vehicle_id: string;
      status: string;
      expires_at: string;
      workshop_id: string;
    }>(`SELECT id, vehicle_id, status, expires_at, workshop_id FROM express_claims WHERE claim_token_hash = $1`, [
      sha256(token),
    ]),
  );
  const row = claim.rows[0];
  if (!row || row.status !== "PENDING" || new Date(row.expires_at).getTime() < Date.now()) {
    throw new DomainError("Ese enlace de reclamo venció o ya se usó.", 400);
  }
  const ownership = await currentOwnership(client, row.vehicle_id);
  if (ownership?.owner_user_id && ownership.owner_user_id !== owner.id) {
    throw new DomainError("Ese vehículo ya fue reclamado.", 409);
  }
  if (!ownership) {
    await client.query(
      `INSERT INTO vehicle_ownerships (vehicle_id, owner_user_id, status) VALUES ($1, $2, 'ACTIVE')`,
      [row.vehicle_id, owner.id],
    );
  }
  if (extras?.brand || extras?.model || extras?.year) {
    await client.query(
      `UPDATE vehicles SET brand = COALESCE($2, brand), model = COALESCE($3, model), year = COALESCE($4, year) WHERE id = $1`,
      [row.vehicle_id, extras.brand ?? null, extras.model ?? null, extras.year ?? null],
    );
  }
  await client.query(
    `UPDATE express_claims SET status = 'CLAIMED', claimed_at = now(), claimed_by_user_id = $2 WHERE id = $1`,
    [row.id, owner.id],
  );
  await client.query(
    `UPDATE service_event_private_financials
        SET owner_user_id = $2,
            ownership_id_at_time = (SELECT id FROM vehicle_ownerships WHERE vehicle_id = $1 AND status = 'ACTIVE' LIMIT 1)
      WHERE service_event_id IN (SELECT id FROM service_events WHERE vehicle_id = $1)`,
    [row.vehicle_id, owner.id],
  );
  await writeAudit(client, {
    vehicleId: row.vehicle_id,
    actorUserId: owner.id,
    workshopId: row.workshop_id,
    action: "EXPRESS_CLAIMED",
  });
  return { vehicleId: row.vehicle_id };
}
