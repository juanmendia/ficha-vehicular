import { isUser, requireUser } from "@/lib/auth-guard";
import { SERVICE_CATEGORIES } from "@/lib/constants";
import { withDb } from "@/lib/db";
import { appendServiceEvent } from "@/lib/domain";
import { handleDomainError } from "@/lib/api";
import { activeGrantForWorkshop, currentOwnership } from "@/lib/history";
import { jsonError, jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["OWNER", "WORKSHOP"]);
  if (!isUser(user)) return user;
  const { id } = await params;
  try {
    const body = (await request.json()) as {
      category?: string;
      odometerKm?: number;
      summaryTitle?: string;
      technicalNotes?: string;
      structuredPayload?: Record<string, unknown>;
      amountArs?: number;
      invoiceNumber?: string;
      paymentMethod?: string;
      ownerPrivateNotes?: string;
    };
    if (!body.category || !SERVICE_CATEGORIES.includes(body.category as (typeof SERVICE_CATEGORIES)[number])) {
      return jsonError("Elegí el rubro del trabajo.");
    }
    if (!body.odometerKm || !body.summaryTitle?.trim()) {
      return jsonError("Completá los km y al menos un trabajo.");
    }

    const result = await withDb(contextFromUser(user), async (client) => {
      if (user.role === "OWNER") {
        const ownership = await currentOwnership(client, id);
        if (!ownership || ownership.owner_user_id !== user.id) {
          throw Object.assign(new Error("No encontramos ese vehículo en tu ficha."), { status: 404 });
        }
        return appendServiceEvent(client, user, {
          vehicleId: id,
          category: body.category!,
          odometerKm: Number(body.odometerKm),
          summaryTitle: body.summaryTitle!.trim(),
          technicalNotes: body.technicalNotes,
          structuredPayload: body.structuredPayload,
          origin: "OWNER_SELF_REPORTED",
          financials: {
            amountArs: body.amountArs ?? null,
            invoiceNumber: body.invoiceNumber ?? null,
            paymentMethod: body.paymentMethod ?? null,
            ownerPrivateNotes: body.ownerPrivateNotes ?? null,
          },
        });
      }

      if (!user.workshopId) {
        throw Object.assign(new Error("Tu usuario no está asociado a un taller."), { status: 403 });
      }
      const grant = await activeGrantForWorkshop(client, id, user.workshopId);
      if (!grant) {
        throw Object.assign(new Error("El acceso venció o fue revocado. Pedile al dueño uno nuevo."), { status: 403 });
      }
      return appendServiceEvent(client, user, {
        vehicleId: id,
        category: body.category!,
        odometerKm: Number(body.odometerKm),
        summaryTitle: body.summaryTitle!.trim(),
        technicalNotes: body.technicalNotes,
        structuredPayload: body.structuredPayload,
        origin: "VERIFIED_WORKSHOP",
        grantId: grant.id,
        financials: {
          amountArs: body.amountArs ?? null,
          invoiceNumber: body.invoiceNumber ?? null,
          paymentMethod: body.paymentMethod ?? null,
        },
      });
    });
    return jsonOk({ ok: true, ...result }, 201);
  } catch (error) {
    if (error instanceof Error && "status" in error) {
      return jsonError(error.message, Number((error as { status: number }).status) || 400);
    }
    return handleDomainError(error);
  }
}
