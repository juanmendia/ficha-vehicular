"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card } from "@/components/ui";

export default function AdminPage() {
  const [workshops, setWorkshops] = useState<Array<{ id: string; name: string; verification_status: string; locality_name: string | null }>>([]);
  const [logs, setLogs] = useState<Array<{ id: string; action: string; created_at: string; plate_normalized: string | null; workshop_name: string | null }>>([]);

  async function load() {
    const [w, a] = await Promise.all([fetch("/api/admin/workshops"), fetch("/api/admin/audit")]);
    setWorkshops((await w.json()).workshops || []);
    setLogs((await a.json()).logs || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function verify(id: string) {
    await fetch("/api/admin/workshops", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, verificationStatus: "VERIFIED", isPublicDirectory: true }),
    });
    await load();
  }

  return (
    <>
      <AppHeader title="Administración" roleLabel="Admin" />
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5">
        <h1 className="text-[22px] font-bold">Talleres</h1>
        {workshops.map((workshop) => (
          <Card key={workshop.id}>
            <p className="font-bold">{workshop.name}</p>
            <p className="text-sm text-pizarra">
              {workshop.verification_status} · {workshop.locality_name || "Sin localidad"}
            </p>
            {workshop.verification_status !== "VERIFIED" ? (
              <Button className="mt-3" onClick={() => verify(workshop.id)}>
                Marcar verificado
              </Button>
            ) : null}
          </Card>
        ))}
        <h2 className="text-lg font-bold">Auditoría</h2>
        {logs.map((log) => (
          <Card key={log.id}>
            <p className="text-sm font-semibold">{log.action}</p>
            <p className="mono text-xs text-medio">
              {log.plate_normalized || "—"} · {log.workshop_name || "—"} · {new Date(log.created_at).toLocaleString("es-AR")}
            </p>
          </Card>
        ))}
      </main>
    </>
  );
}
