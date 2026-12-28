"use client";

import { useParams, useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Field, Input, Notice } from "@/components/ui";

export default function TransferPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  async function submit(nextEmail: string | null) {
    const response = await fetch(`/api/vehicles/${id}/transfer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nextOwnerEmail: nextEmail }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "No se pudo completar.");
      return;
    }
    setOk("Listo. Se revocaron los accesos y se ocultaron tus datos privados.");
    setTimeout(() => router.push("/dueno"), 800);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await submit(email);
  }

  return (
    <>
      <AppHeader title="Transferir vehículo" roleLabel="Dueño" backHref={`/dueno/vehiculos/${id}`} />
      <main className="mx-auto max-w-lg px-4 py-5">
        <Notice>
          El nuevo dueño hereda solo el historial técnico. Tus precios, facturas y datos personales quedan disociados.
        </Notice>
        <Card className="mt-4">
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <Field label="Correo del nuevo dueño">
              <Input data-testid="transfer-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            {error ? <Notice tone="error">{error}</Notice> : null}
            {ok ? <Notice tone="ok">{ok}</Notice> : null}
            <Button data-testid="transfer-submit" type="submit">
              Transferir
            </Button>
            <Button type="button" variant="danger" onClick={() => submit(null)}>
              Marcar como vendido / desvincular
            </Button>
          </form>
        </Card>
      </main>
    </>
  );
}
