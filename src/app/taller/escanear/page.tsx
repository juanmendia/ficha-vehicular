"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Field, Input, Notice } from "@/components/ui";

function ScanForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/grants/qr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Ese código venció. Pedile al dueño uno nuevo.");
      return;
    }
    router.push(`/taller/vehiculo/${data.vehicleId}`);
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-5">
      <Card>
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <Field label="Código del QR" hint="Si la cámara no lee, pegá el código que te muestra el dueño.">
            <Input data-testid="qr-token-input" value={token} onChange={(e) => setToken(e.target.value)} required />
          </Field>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button data-testid="qr-submit" type="submit">
            Abrir ficha
          </Button>
        </form>
      </Card>
    </main>
  );
}

export default function ScanPage() {
  return (
    <>
      <AppHeader title="Escanear QR" roleLabel="Taller" backHref="/taller" />
      <Suspense>
        <ScanForm />
      </Suspense>
    </>
  );
}
