"use client";

import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Field, Input, Notice } from "@/components/ui";

export default function WaitGrantPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [status, setStatus] = useState("PENDING");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setInterval(async () => {
      const response = await fetch(`/api/grants/${id}`);
      const data = await response.json();
      if (data.status) setStatus(data.status);
      if (data.status === "ACTIVE" && data.vehicleId) {
        router.push(`/taller/vehiculo/${data.vehicleId}`);
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [id, router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`/api/grants/${id}/otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ otp }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Ese código no coincide o venció.");
      return;
    }
    router.push(`/taller/vehiculo/${data.vehicleId}`);
  }

  return (
    <>
      <AppHeader title="Esperando autorización" roleLabel="Taller" backHref="/taller" />
      <main className="mx-auto max-w-lg px-4 py-5">
        <h1 className="text-center text-[22px] font-bold">Esperando al dueño…</h1>
        <p className="mt-2 text-center text-pizarra">Le mandamos un aviso para que apruebe en 1 toque.</p>
        <p className="mt-1 text-center text-sm" data-testid="grant-status">
          Estado: {status}
        </p>
        {status === "REJECTED" ? <Notice tone="error">El dueño no autorizó el acceso.</Notice> : null}
        <Card className="mt-4">
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <Field label="Si no le llega, pedile el código de 6 números">
              <Input data-testid="otp-input" className="mono text-center text-2xl tracking-[0.3em]" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value)} />
            </Field>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <Button data-testid="otp-submit" type="submit">
              Validar código
            </Button>
          </form>
        </Card>
      </main>
    </>
  );
}
