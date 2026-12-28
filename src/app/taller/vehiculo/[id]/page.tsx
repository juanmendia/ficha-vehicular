"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { HistoryTimeline, type HistoryEvent } from "@/components/HistoryTimeline";
import { Button, Notice } from "@/components/ui";

export default function WorkshopVehiclePage() {
  const { id } = useParams<{ id: string }>();
  const [error, setError] = useState("");
  const [data, setData] = useState<{
    vehicle: { plate: string; vehicleType: string; brand: string | null; model: string | null; currentOdometerKm: number | null };
    events: HistoryEvent[];
  } | null>(null);

  useEffect(() => {
    fetch(`/api/vehicles/${id}`)
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) {
          setError(json.error || "El acceso venció. Pedile al dueño uno nuevo.");
          return;
        }
        setData(json);
      })
      .catch(() => setError("No pudimos abrir la ficha."));
  }, [id]);

  return (
    <>
      <AppHeader title="Historia clínica" roleLabel="Taller" backHref="/taller" />
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5">
        {error ? <Notice tone="error">{error}</Notice> : null}
        {data ? (
          <>
            <div className="rounded-2xl bg-azul p-4 text-white">
              <p className="mono text-[26px] font-bold tracking-wide" data-testid="workshop-plate">
                {data.vehicle.plate}
              </p>
              <p className="text-sm">
                {data.vehicle.vehicleType}
                {data.vehicle.brand ? ` · ${data.vehicle.brand}` : ""} {data.vehicle.model || ""}
              </p>
            </div>
            <div data-testid="workshop-history">
              <HistoryTimeline events={data.events} ownerView={false} />
            </div>
            <Link href={`/taller/vehiculo/${id}/cargar`}>
              <Button data-testid="load-service">Cargar trabajo de hoy</Button>
            </Link>
          </>
        ) : null}
      </main>
    </>
  );
}
