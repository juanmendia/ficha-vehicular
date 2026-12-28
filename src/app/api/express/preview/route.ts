import { withDb } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/http";
import { sha256 } from "@/lib/crypto";
import { formatPlate } from "@/lib/plates";
import { loadTechnicalHistory, loadVehiclePublic } from "@/lib/history";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return jsonError("Falta el enlace de reclamo.");
  const preview = await withDb({ role: "SYSTEM" }, async (client) => {
    const claim = await client.query<{
      vehicle_id: string;
      status: string;
      expires_at: string;
      workshop_id: string;
    }>(`SELECT vehicle_id, status, expires_at, workshop_id FROM express_claims WHERE claim_token_hash = $1`, [
      sha256(token),
    ]);
    const row = claim.rows[0];
    if (!row || row.status !== "PENDING" || new Date(row.expires_at).getTime() < Date.now()) return null;
    const vehicle = await loadVehiclePublic(client, row.vehicle_id);
    const events = await loadTechnicalHistory(client, row.vehicle_id);
    const workshop = await client.query<{ name: string }>(`SELECT name FROM workshops WHERE id = $1`, [row.workshop_id]);
    return {
      vehicle: vehicle
        ? { plate: vehicle.plate, vehicleType: vehicle.vehicleType, brand: vehicle.brand, model: vehicle.model }
        : null,
      workshopName: workshop.rows[0]?.name ?? null,
      events: events.map((event) => ({
        originLabel: event.originLabel,
        summaryTitle: event.summaryTitle,
        odometerKm: event.odometerKm,
        serviceDate: event.serviceDate,
        workshopName: event.workshopName,
      })),
      plate: vehicle ? formatPlate(vehicle.plateNormalized) : null,
    };
  });
  if (!preview) return jsonError("Ese enlace de reclamo venció o ya se usó.", 400);
  return jsonOk(preview);
}
