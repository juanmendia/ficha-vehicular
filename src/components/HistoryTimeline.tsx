import { Card, Notice, Seal } from "./ui";

export type HistoryEvent = {
  id: string;
  originSeal: string;
  originLabel: string;
  workshopName: string | null;
  category: string;
  serviceDate: string;
  odometerKm: number;
  summaryTitle: string;
  technicalNotes: string | null;
  amendments?: Array<{ id: string; reason: string }>;
  financials?: {
    amountArs: string | null;
    invoiceNumber: string | null;
  } | null;
};

export function HistoryTimeline({
  events,
  ownerView,
}: {
  events: HistoryEvent[];
  ownerView: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {ownerView ? (
        <Notice tone="priv">Solo vos ves tus gastos y tus datos personales.</Notice>
      ) : (
        <Notice tone="priv">Estás viendo solo el historial técnico. Los precios y los datos del dueño no se comparten.</Notice>
      )}
      <ol className="relative ml-3 border-l-2 border-borde pl-5">
        {events.map((event) => (
          <li key={event.id} className="relative mb-3">
            <span className="absolute -left-[27px] top-4 h-3 w-3 rounded-full bg-petroleo" />
            <Card>
              <p className="mono text-sm text-pizarra">
                {event.serviceDate} · {event.odometerKm.toLocaleString("es-AR")} km
              </p>
              <div className="mt-2">
                <Seal origin={event.originSeal} />
              </div>
              <p className="mt-2 font-bold">
                {event.originSeal === "OWNER_SELF_REPORTED"
                  ? "Cargado por el dueño"
                  : event.workshopName || "Taller"}{" "}
                · {event.category}
              </p>
              <p>{event.summaryTitle}</p>
              {event.technicalNotes ? <p className="text-sm text-pizarra">{event.technicalNotes}</p> : null}
              {event.amendments?.length ? (
                <p className="mt-2 text-sm text-medio">Enmendado: {event.amendments.map((a) => a.reason).join(" · ")}</p>
              ) : null}
              {ownerView && event.financials?.amountArs ? (
                <div className="mt-2 flex justify-between rounded-lg bg-dueno-fondo px-2 py-1.5 text-sm text-dueno">
                  <span>Privado · solo vos lo ves</span>
                  <b className="mono">$ {Number(event.financials.amountArs).toLocaleString("es-AR")}</b>
                </div>
              ) : null}
            </Card>
          </li>
        ))}
      </ol>
      {!events.length ? <p className="text-center text-medio">Todavía no hay registros.</p> : null}
    </div>
  );
}
