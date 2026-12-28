import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui";
import { withDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return {
    title: `Taller ${slug} en Santa Rosa`,
    description: "Ficha pública del comercio en el directorio de FichaVehicular.",
  };
}

export default async function WorkshopPublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const workshop = await withDb({ role: "SYSTEM" }, async (client) => {
    const result = await client.query<{
      name: string;
      categories: string[];
      address_text: string | null;
      whatsapp_e164: string | null;
      locality_name: string;
    }>(
      `SELECT w.name, w.categories, w.address_text, w.whatsapp_e164, l.name AS locality_name
         FROM workshops w
         JOIN localities l ON l.id = w.locality_id
        WHERE w.slug = $1 AND w.is_public_directory = true AND w.verification_status = 'VERIFIED'`,
      [slug],
    );
    return result.rows[0] ?? null;
  }).catch(() => null);

  if (!workshop) notFound();

  return (
    <>
      <AppHeader title={workshop.name} backHref="/directorio" />
      <main className="mx-auto max-w-lg px-4 py-5">
        <Card>
          <h1 className="text-[22px] font-bold">{workshop.name}</h1>
          <p className="text-pizarra">{workshop.locality_name}</p>
          <p className="mt-2 text-sm">{workshop.categories.join(" · ")}</p>
          {workshop.address_text ? <p className="mt-2">{workshop.address_text}</p> : null}
          {workshop.whatsapp_e164 ? (
            <a className="mt-4 inline-flex min-h-12 items-center font-bold text-petroleo" href={`https://wa.me/${workshop.whatsapp_e164.replace("+", "")}`}>
              Escribir por WhatsApp
            </a>
          ) : null}
        </Card>
      </main>
    </>
  );
}
