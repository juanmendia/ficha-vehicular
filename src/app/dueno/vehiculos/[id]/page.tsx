"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { HistoryTimeline, type HistoryEvent } from "@/components/HistoryTimeline";
import { Button, Card } from "@/components/ui";

export default function OwnerVehiclePage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<{
    vehicle: { plate: string; vehicleType: string; brand: string | null; model: string | null; currentOdometerKm: number | null };
    events: HistoryEvent[];
    grants: Array<{ id: string; status: string; workshop_name: string }>;
  } | null>(null);

  async function load() {
    const response = await fetch(`/api/vehicles/${id}`);
    if (response.ok) setData(await response.json());
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function revoke(grantId: string) {
    await fetch(`/api/grants/${grantId}/revoke`, { method: "POST" });
    await load();
  }

  if (!data) {
    return (
      <>
        <AppHeader title="Historia clínica" roleLabel="Dueño" backHref="/dueno" />
        <p className="p-4">Cargando…</p>
      </>
    );
  }

  return (
    <>
      <AppHeader title="Historia clínica" roleLabel="Dueño" backHref="/dueno" />
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5">
        <div className="rounded-2xl bg-azul p-4 text-white">
          <p className="mono text-[26px] font-bold tracking-wide">{data.vehicle.plate}</p>
          <p className="text-sm opacity-90">
            {data.vehicle.vehicleType}
            {data.vehicle.brand ? ` · ${data.vehicle.brand}` : ""} {data.vehicle.model || ""}
          </p>
          <p className="mono mt-1 text-sm">
            Último km: {data.vehicle.currentOdometerKm?.toLocaleString("es-AR") ?? "—"} km
          </p>
        </div>
        <HistoryTimeline events={data.events} ownerView />
        {data.grants
          .filter((grant) => grant.status === "ACTIVE")
          .map((grant) => (
            <Card key={grant.id}>
              <p className="font-semibold">{grant.workshop_name} tiene acceso</p>
              <Button className="mt-3" variant="danger" data-testid="revoke-grant" onClick={() => revoke(grant.id)}>
                Revocar acceso
              </Button>
            </Card>
          ))}
        <Link href={`/dueno/vehiculos/${id}/qr`}>
          <Button data-testid="show-qr">Mostrar QR para el taller</Button>
        </Link>
        <Link href={`/dueno/vehiculos/${id}/cargar`}>
          <Button variant="secondary">Cargar un trabajo mío</Button>
        </Link>
        <Link href={`/dueno/vehiculos/${id}/transferir`}>
          <Button variant="ghost">Transferir o desvincular</Button>
        </Link>
      </main>
    </>
  );
}
