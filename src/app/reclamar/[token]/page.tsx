"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Notice, Seal } from "@/components/ui";

export default function ClaimPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [preview, setPreview] = useState<{
    plate: string;
    workshopName: string;
    events: Array<{ originLabel: string; summaryTitle: string; odometerKm: number }>;
  } | null>(null);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => {
    fetch(`/api/express/preview?token=${encodeURIComponent(token)}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) setError(data.error);
        else setPreview(data);
      });
  }, [token]);

  async function claim() {
    const response = await fetch("/api/express/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = await response.json();
    if (response.status === 401) {
      setNeedsLogin(true);
      return;
    }
    if (!response.ok) {
      setError(data.error || "No se pudo reclamar.");
      return;
    }
    router.push(`/dueno/vehiculos/${data.vehicleId}`);
  }

  return (
    <>
      <AppHeader title="Reclamar ficha" />
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5">
        <h1 className="text-[22px] font-bold">Tu ficha está lista</h1>
        {error ? <Notice tone="error">{error}</Notice> : null}
        {preview ? (
          <Card>
            <p className="mono text-2xl font-bold">{preview.plate}</p>
            <p className="text-sm text-pizarra">{preview.workshopName}</p>
            {preview.events[0] ? (
              <div className="mt-3">
                <Seal origin="VERIFIED_WORKSHOP" />
                <p className="mt-2">{preview.events[0].summaryTitle}</p>
              </div>
            ) : null}
          </Card>
        ) : null}
        {needsLogin ? (
          <Notice>
            Ingresá o creá tu cuenta de dueño para reclamar.{" "}
            <Link className="font-bold underline" href={`/ingresar?next=/reclamar/${token}`}>
              Ingresar
            </Link>
          </Notice>
        ) : (
          <Button data-testid="claim-submit" onClick={claim}>
            Reclamar en 1 toque
          </Button>
        )}
      </main>
    </>
  );
}
