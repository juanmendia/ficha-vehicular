"use client";

import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Card, Notice } from "@/components/ui";

export default function WorkshopHomePage() {
  return (
    <>
      <AppHeader title="Mostrador" roleLabel="Taller" />
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5">
        <h1 className="text-[22px] font-bold">Abrir la ficha de un vehículo</h1>
        <p className="text-pizarra">Elegí cómo pedir acceso. El dueño siempre autoriza.</p>
        <Link href="/taller/escanear">
          <Card>
            <h2 className="font-bold">1 · El dueño te muestra un QR</h2>
            <p className="text-sm text-pizarra">Escanealo o pegá el código. Es lo más rápido.</p>
          </Card>
        </Link>
        <Link href="/taller/buscar">
          <Card>
            <h2 className="font-bold">2 · Buscar por patente</h2>
            <p className="text-sm text-pizarra">El dueño aprueba en 1 toque o te dicta un código.</p>
          </Card>
        </Link>
        <Link href="/taller/alta-express">
          <Card>
            <h2 className="font-bold">Alta express</h2>
            <p className="text-sm text-pizarra">Si la patente todavía no tiene ficha, cargá el trabajo y mandá el reclamo.</p>
          </Card>
        </Link>
        <Notice>Sin autorización del dueño no se muestra ningún dato del vehículo.</Notice>
      </main>
    </>
  );
}
