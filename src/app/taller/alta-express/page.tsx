"use client";

import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Chip, Field, Input, Notice } from "@/components/ui";

const TYPES = [
  ["AUTO", "Auto"],
  ["MOTO", "Moto"],
  ["CAMIONETA", "Camioneta"],
  ["UTILITARIO", "Utilitario"],
  ["FLOTA_UNIDAD", "Flota"],
] as const;

function ExpressForm() {
  const params = useSearchParams();
  const [type, setType] = useState("AUTO");
  const [claimUrl, setClaimUrl] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    plate: params.get("plate") || "",
    phone: "",
    email: "",
    km: "",
    title: "Cambio de aceite",
    amount: "",
  });

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/express", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plate: form.plate,
        vehicleType: type,
        ownerPhone: form.phone,
        ownerEmail: form.email,
        category: "LUBRICENTRO",
        odometerKm: Number(form.km),
        summaryTitle: form.title,
        amountArs: form.amount ? Number(form.amount) : undefined,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "No se pudo crear el alta.");
      return;
    }
    setClaimUrl(data.claimUrl);
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-5">
      <Card>
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <Field label="Patente">
            <Input data-testid="express-plate" className="mono text-center text-2xl font-bold uppercase" value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} required />
          </Field>
          <div className="flex flex-wrap gap-2">
            {TYPES.map(([value, label]) => (
              <Chip key={value} selected={type === value} onClick={() => setType(value)}>
                {label}
              </Chip>
            ))}
          </div>
          <Field label="WhatsApp del dueño">
            <Input data-testid="express-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Correo del dueño">
            <Input data-testid="express-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Km">
            <Input data-testid="express-km" className="mono" value={form.km} onChange={(e) => setForm({ ...form, km: e.target.value })} required />
          </Field>
          <Field label="Trabajo">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </Field>
          <Field label="Importe (privado)">
            <Input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </Field>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button data-testid="express-submit" type="submit">
            Guardar y generar reclamo
          </Button>
        </form>
      </Card>
      {claimUrl ? (
        <Notice tone="ok">
          Listo, quedó en la ficha. Link de reclamo:{" "}
          <a className="break-all font-bold underline" data-testid="express-claim-url" href={claimUrl}>
            {claimUrl}
          </a>
        </Notice>
      ) : null}
    </main>
  );
}

export default function ExpressPage() {
  return (
    <>
      <AppHeader title="Alta express" roleLabel="Taller" backHref="/taller" />
      <Suspense>
        <ExpressForm />
      </Suspense>
    </>
  );
}
