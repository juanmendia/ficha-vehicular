"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui";

export default function RemindersPage() {
  const [reminders, setReminders] = useState<Array<{ id: string; plate: string; reminder_type: string; due_km_estimated: number | null; due_date: string | null }>>([]);
  useEffect(() => {
    fetch("/api/reminders")
      .then((r) => r.json())
      .then((data) => setReminders(data.reminders || []));
  }, []);
  return (
    <>
      <AppHeader title="Recordatorios" roleLabel="Dueño" backHref="/dueno" />
      <main className="mx-auto flex max-w-lg flex-col gap-3 px-4 py-5">
        {reminders.map((item) => (
          <Card key={item.id}>
            <p className="mono font-bold">{item.plate}</p>
            <p className="text-sm text-pizarra">
              {item.reminder_type}
              {item.due_km_estimated ? ` · ${item.due_km_estimated.toLocaleString("es-AR")} km` : ""}
              {item.due_date ? ` · ${item.due_date}` : ""}
            </p>
          </Card>
        ))}
        {!reminders.length ? <p className="text-pizarra">No hay recordatorios pendientes.</p> : null}
      </main>
    </>
  );
}
