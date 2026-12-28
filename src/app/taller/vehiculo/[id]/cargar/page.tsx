"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ServiceForm } from "@/components/ServiceForm";
import { Card, Notice } from "@/components/ui";

export default function WorkshopLoadPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [vehicle, setVehicle] = useState<{ vehicleType: string; currentOdometerKm: number | null } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/vehicles/${id}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) setError(data.error);
        else setVehicle(data.vehicle);
      });
  }, [id]);

  return (
    <>
      <AppHeader title="Cargar trabajo de hoy" roleLabel="Taller" backHref={`/taller/vehiculo/${id}`} />
      <main className="mx-auto max-w-lg px-4 py-5">
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Card>
          {vehicle ? (
            <ServiceForm
              vehicleType={vehicle.vehicleType}
              lastKm={vehicle.currentOdometerKm}
              includeFinancials
              submitLabel="Guardar en la ficha"
              onSubmit={async (payload) => {
                const response = await fetch(`/api/vehicles/${id}/services`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(payload),
                });
                const data = await response.json();
                if (!response.ok) {
                  setError(data.error || "No se pudo guardar.");
                  return;
                }
                router.push(`/taller/vehiculo/${id}`);
              }}
            />
          ) : (
            <p>Cargando…</p>
          )}
        </Card>
      </main>
    </>
  );
}
