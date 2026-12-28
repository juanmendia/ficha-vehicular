"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Field, Input, Notice } from "@/components/ui";

export default function SearchPlatePage() {
  const router = useRouter();
  const [plate, setPlate] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/grants/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plate }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "No pudimos pedir el acceso.");
      return;
    }
    if (data.needsExpress) {
      router.push(`/taller/alta-express?plate=${encodeURIComponent(plate)}`);
      return;
    }
    if (data.status === "ACTIVE" && data.vehicleId) {
      router.push(`/taller/vehiculo/${data.vehicleId}`);
      return;
    }
    router.push(`/taller/espera/${data.grantId}`);
  }

  return (
    <>
      <AppHeader title="Buscar vehículo" roleLabel="Taller" backHref="/taller" />
      <main className="mx-auto max-w-lg px-4 py-5">
        <Card>
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <Field label="Patente" hint="Acepta formato Mercosur y anterior. Motos también.">
              <Input
                data-testid="search-plate"
                className="mono text-center text-2xl font-bold uppercase tracking-widest"
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                required
              />
            </Field>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <Button data-testid="search-submit" type="submit">
              Pedir acceso al dueño
            </Button>
            <Notice>Hasta que el dueño autorice, no vas a ver ningún dato.</Notice>
          </form>
        </Card>
      </main>
    </>
  );
}
