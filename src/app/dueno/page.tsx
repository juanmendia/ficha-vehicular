"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Notice } from "@/components/ui";

type Vehicle = {
  id: string;
  plate: string;
  vehicleType: string;
  brand: string | null;
  model: string | null;
  currentOdometerKm: number | null;
};

export default function OwnerHomePage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    fetch("/api/vehicles")
      .then((r) => r.json())
      .then((data) => setVehicles(data.vehicles || []));
    fetch("/api/grants")
      .then((r) => r.json())
      .then((data) => setPending((data.grants || []).filter((g: { status: string }) => g.status === "PENDING").length));
  }, []);

  return (
    <>
      <AppHeader title="Tu ficha" roleLabel="Dueño" />
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5">
        <h1 className="text-[22px] font-bold">Tus vehículos</h1>
        {pending ? (
          <Notice tone="warn">
            Tenés {pending} pedido{pending === 1 ? "" : "s"} de acceso.{" "}
            <Link href="/dueno/accesos" className="font-bold underline">
              Revisar
            </Link>
          </Notice>
        ) : null}
        {vehicles.map((vehicle) => (
          <Link key={vehicle.id} href={`/dueno/vehiculos/${vehicle.id}`}>
            <Card>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="mono text-[22px] font-bold tracking-wide">{vehicle.plate}</p>
                  <p className="text-sm text-pizarra">
                    {vehicle.vehicleType}
                    {vehicle.brand ? ` · ${vehicle.brand}` : ""} {vehicle.model || ""}
                  </p>
                </div>
                <span className="text-sm text-medio">
                  {vehicle.currentOdometerKm ? `${vehicle.currentOdometerKm.toLocaleString("es-AR")} km` : "Sin km"}
                </span>
              </div>
            </Card>
          </Link>
        ))}
        {!vehicles.length ? <p className="text-pizarra">Todavía no cargaste un vehículo.</p> : null}
        <Link href="/dueno/vehiculos/nuevo">
          <Button>Agregar vehículo</Button>
        </Link>
        <div className="grid grid-cols-2 gap-3">
          <Link href="/dueno/accesos" className="rounded-2xl border border-control bg-white px-3 py-3 text-center font-semibold text-azul">
            Accesos
          </Link>
          <Link href="/dueno/avisos" className="rounded-2xl border border-control bg-white px-3 py-3 text-center font-semibold text-azul">
            Avisos
          </Link>
          <Link href="/dueno/recordatorios" className="rounded-2xl border border-control bg-white px-3 py-3 text-center font-semibold text-azul">
            Recordatorios
          </Link>
          <Link href="/directorio" className="rounded-2xl border border-control bg-white px-3 py-3 text-center font-semibold text-azul">
            Directorio
          </Link>
        </div>
      </main>
    </>
  );
}
