"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Notice } from "@/components/ui";

export default function OwnerQrPage() {
  const { id } = useParams<{ id: string }>();
  const [svg, setSvg] = useState("");
  const [token, setToken] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [plate, setPlate] = useState("");
  const [error, setError] = useState("");

  async function generate() {
    const response = await fetch(`/api/vehicles/${id}/qr`, { method: "POST" });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "No pudimos generar el código.");
      return;
    }
    setSvg(data.svg);
    setToken(data.token);
    setExpiresAt(data.expiresAt);
    setPlate(data.vehicle?.plate || "");
  }

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <>
      <AppHeader title="Acceso para el taller" roleLabel="Dueño" backHref={`/dueno/vehiculos/${id}`} />
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5 text-center">
        <h1 className="text-xl font-bold">Mostrale este código al taller</h1>
        <Card>
          {svg ? <div className="mx-auto w-56" data-testid="qr-svg" dangerouslySetInnerHTML={{ __html: svg }} /> : null}
          <p className="mono mt-3 text-[22px] font-bold">{plate}</p>
          <p className="mt-2 text-sm text-pizarra">Vence en 15 minutos · un solo uso</p>
          <p className="sr-only" data-testid="qr-token">
            {token}
          </p>
          <p className="mt-1 text-xs text-medio">{expiresAt ? new Date(expiresAt).toLocaleTimeString("es-AR") : ""}</p>
        </Card>
        <Card className="text-left text-sm">
          <p className="font-bold">El taller va a poder:</p>
          <p>✓ Ver la historia clínica</p>
          <p>✓ Cargar el trabajo de esta visita</p>
          <p>✗ No ve precios ni tus datos personales</p>
        </Card>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button variant="secondary" onClick={generate}>
          Generar un código nuevo
        </Button>
      </main>
    </>
  );
}
