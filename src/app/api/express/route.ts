import { isUser, requireUser } from "@/lib/auth-guard";
import { VEHICLE_TYPES, type VehicleType } from "@/lib/constants";
import { withDb } from "@/lib/db";
import { createExpressClaim } from "@/lib/domain";
import { appUrlFrom, handleDomainError } from "@/lib/api";
import { jsonError, jsonOk } from "@/lib/http";
import { normalizeEmail, normalizePhoneAr } from "@/lib/phone";
import { contextFromUser } from "@/lib/session";

export async function POST(request: Request) {
  const user = await requireUser(["WORKSHOP"]);
  if (!isUser(user)) return user;
  try {
    const body = (await request.json()) as {
      plate?: string;
      vehicleType?: string;
      ownerPhone?: string;
      ownerEmail?: string;
      category?: string;
      odometerKm?: number;
      summaryTitle?: string;
      technicalNotes?: string;
      structuredPayload?: Record<string, unknown>;
      amountArs?: number;
      invoiceNumber?: string;
    };
    if (!body.plate || !body.vehicleType || !VEHICLE_TYPES.includes(body.vehicleType as VehicleType)) {
      return jsonError("Completá patente y tipo de vehículo.");
    }
    if (!body.odometerKm || !body.summaryTitle) return jsonError("Completá km y el trabajo realizado.");
    const result = await withDb(contextFromUser(user), (client) =>
      createExpressClaim(
        client,
        user,
        {
          plate: body.plate!,
          vehicleType: body.vehicleType as VehicleType,
          ownerPhone: normalizePhoneAr(body.ownerPhone),
          ownerEmail: normalizeEmail(body.ownerEmail),
          category: body.category || "MECANICA",
          odometerKm: Number(body.odometerKm),
          summaryTitle: body.summaryTitle!,
          technicalNotes: body.technicalNotes,
          structuredPayload: body.structuredPayload,
          financials: { amountArs: body.amountArs ?? null, invoiceNumber: body.invoiceNumber ?? null },
        },
        appUrlFrom(request),
      ),
    );
    return jsonOk(result, 201);
  } catch (error) {
    return handleDomainError(error);
  }
}
