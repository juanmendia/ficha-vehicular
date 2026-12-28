import { isUser, requireUser } from "@/lib/auth-guard";
import { VEHICLE_TYPES, type VehicleType } from "@/lib/constants";
import { withDb } from "@/lib/db";
import { createVehicleForOwner } from "@/lib/domain";
import { handleDomainError } from "@/lib/api";
import { loadVehiclePublic } from "@/lib/history";
import { jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function GET() {
  const user = await requireUser(["OWNER"]);
  if (!isUser(user)) return user;
  try {
    const vehicles = await withDb(contextFromUser(user), async (client) => {
      const rows = await client.query<{ id: string }>(
        `SELECT v.id
           FROM vehicles v
           JOIN vehicle_ownerships vo ON vo.vehicle_id = v.id
          WHERE vo.owner_user_id = $1 AND vo.status = 'ACTIVE'
          ORDER BY v.created_at DESC`,
        [user.id],
      );
      const list = [];
      for (const row of rows.rows) {
        const vehicle = await loadVehiclePublic(client, row.id);
        if (vehicle) list.push(vehicle);
      }
      return list;
    });
    return jsonOk({ vehicles });
  } catch (error) {
    return handleDomainError(error);
  }
}

export async function POST(request: Request) {
  const user = await requireUser(["OWNER"]);
  if (!isUser(user)) return user;
  try {
    const body = (await request.json()) as {
      plate?: string;
      vehicleType?: string;
      brand?: string;
      model?: string;
      year?: number;
      currentOdometerKm?: number;
    };
    if (!body.plate || !body.vehicleType || !VEHICLE_TYPES.includes(body.vehicleType as VehicleType)) {
      return jsonError("Completá patente y tipo de vehículo.");
    }
    const vehicle = await withDb(contextFromUser(user), async (client) => {
      const id = await createVehicleForOwner(client, user, {
        plate: body.plate!,
        vehicleType: body.vehicleType as VehicleType,
        brand: body.brand,
        model: body.model,
        year: body.year,
        currentOdometerKm: body.currentOdometerKm,
      });
      return loadVehiclePublic(client, id);
    });
    return jsonOk({ vehicle }, 201);
  } catch (error) {
    return handleDomainError(error);
  }
}
