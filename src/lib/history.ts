import type { PoolClient } from "pg";
import { formatPlate } from "./plates";
import type { OwnerEventDto, TechnicalEventDto } from "./privacy";

type EventRow = {
  id: string;
  origin_seal: "VERIFIED_WORKSHOP" | "OWNER_SELF_REPORTED";
  workshop_name: string | null;
  category: string;
  service_date: string;
  odometer_km: number;
  odometer_anomaly_flag: boolean;
  summary_title: string;
  technical_notes: string | null;
  structured_payload: Record<string, unknown>;
};

function originLabel(seal: EventRow["origin_seal"]): string {
  return seal === "VERIFIED_WORKSHOP" ? "Verificado por taller" : "Cargado por el dueño";
}

async function loadAmendments(client: PoolClient, eventIds: string[]) {
  if (!eventIds.length) return new Map<string, TechnicalEventDto["amendments"]>();
  const result = await client.query<{
    id: string;
    service_event_id: string;
    reason: string;
    correction_payload: Record<string, unknown>;
    created_at: string;
  }>(
    `SELECT id, service_event_id, reason, correction_payload, created_at
       FROM service_event_amendments
      WHERE service_event_id = ANY($1::uuid[])
      ORDER BY created_at ASC`,
    [eventIds],
  );
  const map = new Map<string, TechnicalEventDto["amendments"]>();
  for (const row of result.rows) {
    const list = map.get(row.service_event_id) ?? [];
    list.push({
      id: row.id,
      reason: row.reason,
      correctionPayload: row.correction_payload,
      createdAt: row.created_at,
    });
    map.set(row.service_event_id, list);
  }
  return map;
}

export async function loadTechnicalHistory(client: PoolClient, vehicleId: string): Promise<TechnicalEventDto[]> {
  const events = await client.query<EventRow>(
    `SELECT se.id, se.origin_seal, w.name AS workshop_name, se.category, se.service_date::text,
            se.odometer_km, se.odometer_anomaly_flag, se.summary_title, se.technical_notes,
            se.structured_payload
       FROM service_events se
       LEFT JOIN workshops w ON w.id = se.workshop_id
      WHERE se.vehicle_id = $1
      ORDER BY se.service_date DESC, se.created_at DESC`,
    [vehicleId],
  );
  const amendments = await loadAmendments(
    client,
    events.rows.map((row) => row.id),
  );
  return events.rows.map((row) => ({
    id: row.id,
    originSeal: row.origin_seal,
    originLabel: originLabel(row.origin_seal),
    workshopName: row.workshop_name,
    category: row.category,
    serviceDate: row.service_date,
    odometerKm: row.odometer_km,
    odometerAnomaly: row.odometer_anomaly_flag,
    summaryTitle: row.summary_title,
    technicalNotes: row.technical_notes,
    structuredPayload: row.structured_payload ?? {},
    amendments: amendments.get(row.id) ?? [],
  }));
}

export async function loadOwnerHistory(
  client: PoolClient,
  vehicleId: string,
  ownerUserId: string,
): Promise<OwnerEventDto[]> {
  const technical = await loadTechnicalHistory(client, vehicleId);
  const financials = await client.query<{
    service_event_id: string;
    amount_ars: string | null;
    currency: string;
    payment_method: string | null;
    invoice_number: string | null;
    owner_private_notes: string | null;
  }>(
    `SELECT f.service_event_id, f.amount_ars::text, f.currency, f.payment_method,
            f.invoice_number, f.owner_private_notes
       FROM service_event_private_financials f
       JOIN vehicle_ownerships vo ON vo.id = f.ownership_id_at_time
      WHERE vo.vehicle_id = $1
        AND vo.status = 'ACTIVE'
        AND vo.owner_user_id = $2
        AND f.owner_user_id = $2`,
    [vehicleId, ownerUserId],
  );
  const byEvent = new Map(financials.rows.map((row) => [row.service_event_id, row]));
  return technical.map((event) => {
    const fin = byEvent.get(event.id);
    return {
      ...event,
      financials: fin
        ? {
            amountArs: fin.amount_ars,
            currency: fin.currency,
            paymentMethod: fin.payment_method,
            invoiceNumber: fin.invoice_number,
            ownerPrivateNotes: fin.owner_private_notes,
          }
        : null,
    };
  });
}

export async function loadVehiclePublic(client: PoolClient, vehicleId: string) {
  const result = await client.query<{
    id: string;
    plate_normalized: string;
    vehicle_type: string;
    brand: string | null;
    model: string | null;
    year: number | null;
    fuel_type: string | null;
    current_odometer_km: number | null;
  }>(
    `SELECT id, plate_normalized, vehicle_type, brand, model, year, fuel_type, current_odometer_km
       FROM vehicles WHERE id = $1`,
    [vehicleId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    plate: formatPlate(row.plate_normalized),
    plateNormalized: row.plate_normalized,
    vehicleType: row.vehicle_type,
    brand: row.brand,
    model: row.model,
    year: row.year,
    fuelType: row.fuel_type,
    currentOdometerKm: row.current_odometer_km,
  };
}

export async function activeGrantForWorkshop(
  client: PoolClient,
  vehicleId: string,
  workshopId: string,
) {
  const result = await client.query<{ id: string; expires_at: string }>(
    `SELECT id, expires_at
       FROM access_grants
      WHERE vehicle_id = $1
        AND workshop_id = $2
        AND status = 'ACTIVE'
        AND (expires_at IS NULL OR expires_at > now())
      ORDER BY granted_at DESC
      LIMIT 1`,
    [vehicleId, workshopId],
  );
  return result.rows[0] ?? null;
}

export async function currentOwnership(client: PoolClient, vehicleId: string) {
  const result = await client.query<{
    id: string;
    owner_user_id: string | null;
    fleet_id: string | null;
    status: string;
  }>(
    `SELECT id, owner_user_id, fleet_id, status
       FROM vehicle_ownerships
      WHERE vehicle_id = $1 AND status = 'ACTIVE'
      LIMIT 1`,
    [vehicleId],
  );
  return result.rows[0] ?? null;
}
