"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Card, Notice } from "@/components/ui";

type Note = {
  id: string;
  title: string;
  body: string;
  channel: string;
  payload_json: { otp?: string; grantId?: string };
  created_at: string;
};

export default function InboxPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  useEffect(() => {
    fetch("/api/inbox")
      .then((r) => r.json())
      .then((data) => setNotes(data.notifications || []));
  }, []);

  return (
    <>
      <AppHeader title="Avisos" roleLabel="Dueño" backHref="/dueno" />
      <main className="mx-auto flex max-w-lg flex-col gap-3 px-4 py-5">
        <Notice>
          Si WhatsApp no está configurado, los avisos aparecen acá. El código de 6 números también se puede dictar en el
          mostrador.
        </Notice>
        {notes.map((note) => (
          <Card key={note.id}>
            <p className="text-xs font-bold uppercase text-medio">{note.channel === "WHATSAPP_SIMULATED" ? "WhatsApp simulado" : note.channel}</p>
            <p className="font-bold">{note.title}</p>
            <p className="mt-1 text-sm text-pizarra">{note.body}</p>
            {note.payload_json?.otp ? (
              <p className="mono mt-2 text-2xl font-bold tracking-[0.25em] text-azul" data-testid="owner-otp">
                {note.payload_json.otp}
              </p>
            ) : null}
          </Card>
        ))}
      </main>
    </>
  );
}
