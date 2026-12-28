import QRCode from "qrcode";
import { isUser, requireUser } from "@/lib/auth-guard";
import { withDb } from "@/lib/db";
import { issueQrToken } from "@/lib/domain";
import { appUrlFrom, handleDomainError } from "@/lib/api";
import { jsonOk } from "@/lib/http";
import { contextFromUser } from "@/lib/session";
import { loadVehiclePublic } from "@/lib/history";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["OWNER"]);
  if (!isUser(user)) return user;
  const { id } = await params;
  try {
    const data = await withDb(contextFromUser(user), async (client) => {
      const qr = await issueQrToken(client, user, id);
      const vehicle = await loadVehiclePublic(client, id);
      return { qr, vehicle };
    });
    const scanUrl = `${appUrlFrom(request)}/taller/escanear?token=${encodeURIComponent(data.qr.token)}`;
    const svg = await QRCode.toString(scanUrl, { type: "svg", margin: 1, color: { dark: "#0B3A5B", light: "#FFFFFF" } });
    return jsonOk({
      token: data.qr.token,
      expiresAt: data.qr.expiresAt,
      scanUrl,
      svg,
      vehicle: data.vehicle,
    });
  } catch (error) {
    return handleDomainError(error);
  }
}
