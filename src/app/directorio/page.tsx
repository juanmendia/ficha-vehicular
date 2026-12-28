import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui";
import { withDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Talleres en Santa Rosa",
  description: "Directorio de lubricentros, gomerías y talleres adheridos en Santa Rosa, La Pampa.",
};

export default async function DirectoryPage() {
  const workshops = await withDb({ role: "SYSTEM" }, async (client) => {
    const result = await client.query<{
      name: string;
      slug: string;
      categories: string[];
      address_text: string | null;
    }>(
      `SELECT w.name, w.slug, w.categories, w.address_text
         FROM workshops w
         JOIN localities l ON l.id = w.locality_id
        WHERE w.is_public_directory = true
          AND w.verification_status = 'VERIFIED'
          AND l.slug = 'santa-rosa'
        ORDER BY w.name`,
    );
    return result.rows;
  }).catch(() => []);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-lg px-4 py-5">
        <h1 className="text-[22px] font-bold">Talleres en Santa Rosa</h1>
        <p className="mt-1 text-pizarra">Lubricentros, gomerías y mecánica adheridos.</p>
        <div className="mt-4 flex flex-col gap-3">
          {workshops.map((workshop) => (
            <Link key={workshop.slug} href={`/directorio/${workshop.slug}`}>
              <Card>
                <p className="font-bold">{workshop.name}</p>
                <p className="text-sm text-pizarra">{workshop.categories.join(" · ")}</p>
                {workshop.address_text ? <p className="text-sm text-medio">{workshop.address_text}</p> : null}
              </Card>
            </Link>
          ))}
          {!workshops.length ? <p className="text-pizarra">Todavía no hay talleres publicados.</p> : null}
        </div>
      </main>
    </>
  );
}
