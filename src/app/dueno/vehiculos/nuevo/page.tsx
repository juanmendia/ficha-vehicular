"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Chip, Field, Input, Notice } from "@/components/ui";

const TYPES = [
  ["AUTO", "Auto"],
  ["MOTO", "Moto"],
  ["CAMIONETA", "Camioneta"],
  ["UTILITARIO", "Utilitario"],
  ["FLOTA_UNIDAD", "Flota"],
] as const;

export default function NewVehiclePage() {
  const router = useRouter();
  const [type, setType] = useState("AUTO");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ plate: "", brand: "", model: "", year: "", km: "" });

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/vehicles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plate: form.plate,
        vehicleType: type,
        brand: form.brand,
        model: form.model,
        year: form.year ? Number(form.year) : undefined,
        currentOdometerKm: form.km ? Number(form.km) : undefined,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "No pudimos crear la ficha.");
      return;
    }
    router.push(`/dueno/vehiculos/${data.vehicle.id}`);
  }

  return (
    <>
      <AppHeader title="Nuevo vehículo" roleLabel="Dueño" backHref="/dueno" />
      <main className="mx-auto max-w-lg px-4 py-5">
        <Card>
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <Field label="Patente">
              <Input
                data-testid="vehicle-plate"
                className="mono text-center text-2xl font-bold uppercase tracking-widest"
                value={form.plate}
                onChange={(e) => setForm({ ...form, plate: e.target.value })}
                required
              />
            </Field>
            <div>
              <p className="mb-2 text-sm font-semibold">Tipo</p>
              <div className="flex flex-wrap gap-2">
                {TYPES.map(([value, label]) => (
                  <Chip key={value} selected={type === value} onClick={() => setType(value)}>
                    {label}
                  </Chip>
                ))}
              </div>
            </div>
            <Field label="Marca">
              <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            </Field>
            <Field label="Modelo">
              <Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            </Field>
            <Field label="Año">
              <Input value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} inputMode="numeric" />
            </Field>
            <Field label="Km aproximados">
              <Input className="mono" value={form.km} onChange={(e) => setForm({ ...form, km: e.target.value })} inputMode="numeric" />
            </Field>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <Button data-testid="vehicle-save" type="submit">
              Crear mi ficha
            </Button>
          </form>
        </Card>
      </main>
    </>
  );
}
