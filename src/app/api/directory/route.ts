import { withDb } from "@/lib/db";
import { handleDomainError } from "@/lib/api";
import { jsonOk } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const category = url.searchParams.get("category");
    const locality = url.searchParams.get("locality") || "santa-rosa";
    const workshops = await withDb({ role: "SYSTEM" }, async (client) => {
      const result = await client.query(
        `SELECT w.id, w.name, w.slug, w.categories, w.address_text, w.whatsapp_e164, w.hours_json,
                l.name AS locality_name, l.slug AS locality_slug, p.name AS province_name
           FROM workshops w
           JOIN localities l ON l.id = w.locality_id
           JOIN provinces p ON p.id = w.province_id
          WHERE w.is_public_directory = true
            AND w.verification_status = 'VERIFIED'
            AND l.slug = $1
            AND ($2::text IS NULL OR $2 = ANY(w.categories))
          ORDER BY w.name`,
        [locality, category],
      );
      return result.rows;
    });
    return jsonOk({ workshops });
  } catch (error) {
    return handleDomainError(error);
  }
}
