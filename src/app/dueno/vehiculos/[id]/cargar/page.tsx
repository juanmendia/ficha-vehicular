"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ServiceForm } from "@/components/ServiceForm";
import { Card, Notice } from "@/components/ui";

export default function OwnerSelfReportPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [vehicle, setVehicle] = useState<{ vehicleType: string; currentOdometerKm: number | null; plate: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/vehicles/${id}`)
      .then((r) => r.json())
      .then((data) => setVehicle(data.vehicle));
  }, [id]);

  return (
    <>
      <AppHeader title="Cargar un trabajo mío" roleLabel="Dueño" backHref={`/dueno/vehiculos/${id}`} />
      <main className="mx-auto max-w-lg px-4 py-5">
        <Notice tone="priv">Este registro queda como “Cargado por el dueño”.</Notice>
        <Card className="mt-4">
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
                router.push(`/dueno/vehiculos/${id}`);
              }}
            />
          ) : (
            <p>Cargando…</p>
          )}
          {error ? <p className="mt-3 text-sm text-rojo">{error}</p> : null}
        </Card>
      </main>
    </>
  );
}
