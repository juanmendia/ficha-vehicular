"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Notice } from "@/components/ui";

type Grant = {
  id: string;
  status: string;
  workshop_name: string;
  plate: string;
};

export default function OwnerAccessPage() {
  const [grants, setGrants] = useState<Grant[]>([]);

  async function load() {
    const response = await fetch("/api/grants");
    const data = await response.json();
    setGrants(data.grants || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function act(id: string, action: "approve" | "reject" | "revoke") {
    await fetch(`/api/grants/${id}/${action}`, { method: "POST" });
    await load();
  }

  return (
    <>
      <AppHeader title="Accesos" roleLabel="Dueño" backHref="/dueno" />
      <main className="mx-auto flex max-w-lg flex-col gap-3 px-4 py-5">
        <Notice tone="priv">El taller ve solo el historial técnico. No ve precios ni tus datos personales.</Notice>
        {grants.map((grant) => (
          <Card key={grant.id}>
            <p className="font-bold">{grant.workshop_name}</p>
            <p className="mono text-sm">
              {grant.plate} · {grant.status}
            </p>
            {grant.status === "PENDING" ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button data-testid="approve-grant" onClick={() => act(grant.id, "approve")}>
                  Autorizar
                </Button>
                <Button variant="danger" onClick={() => act(grant.id, "reject")}>
                  Ahora no
                </Button>
              </div>
            ) : null}
            {grant.status === "ACTIVE" ? (
              <Button className="mt-3" variant="danger" data-testid="revoke-grant" onClick={() => act(grant.id, "revoke")}>
                Revocar acceso
              </Button>
            ) : null}
          </Card>
        ))}
        {!grants.length ? <p className="text-pizarra">No hay pedidos ni accesos activos.</p> : null}
      </main>
    </>
  );
}
