"use client";

import { FormEvent, useMemo, useState } from "react";
import { Button, Chip, Field, Input, Notice, TextArea } from "./ui";

const LUBE = ["Cambio de aceite", "Filtro de aceite", "Filtro de aire", "Filtro de combustible", "Filtro de habitáculo"];
const TIRES = ["Rotación", "Alineación", "Balanceo", "Reparación / parche", "Cambio de cubiertas", "Presión / nitrógeno"];
const MECH = ["Frenos", "Tren delantero", "Distribución", "Batería", "Embrague", "Escaneo", "Electricidad", "Suspensión", "Motor"];
const VISCOSITY = ["5W-30", "5W-40", "10W-40", "15W-40", "0W-20"];

export function ServiceForm({
  vehicleType,
  lastKm,
  includeFinancials,
  submitLabel,
  onSubmit,
}: {
  vehicleType: string;
  lastKm?: number | null;
  includeFinancials?: boolean;
  submitLabel: string;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [category, setCategory] = useState<"LUBRICENTRO" | "GOMERIA" | "MECANICA">("LUBRICENTRO");
  const [km, setKm] = useState(lastKm ? String(lastKm) : "");
  const [jobs, setJobs] = useState<string[]>([]);
  const [viscosity, setViscosity] = useState("");
  const [notes, setNotes] = useState("");
  const [amount, setAmount] = useState("");
  const [invoice, setInvoice] = useState("");
  const [error, setError] = useState("");
  const [warn, setWarn] = useState(false);
  const options = category === "LUBRICENTRO" ? LUBE : category === "GOMERIA" ? TIRES : MECH;
  const kmNumber = Number(km.replace(/\D/g, ""));
  const anomaly = Boolean(lastKm && kmNumber && kmNumber < lastKm);

  const positions = useMemo(
    () => (vehicleType === "MOTO" ? ["Delantera", "Trasera", "Las 2"] : ["Del. izq.", "Del. der.", "Tras. izq.", "Tras. der.", "Las 4"]),
    [vehicleType],
  );
  const [pos, setPos] = useState<string[]>([]);

  function toggle(list: string[], value: string, setter: (next: string[]) => void) {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!kmNumber || !jobs.length) {
      setError("Completá los km y tocá al menos un trabajo.");
      return;
    }
    if (anomaly && !warn) {
      setWarn(true);
      return;
    }
    setError("");
    await onSubmit({
      category,
      odometerKm: kmNumber,
      summaryTitle: jobs.join(" · "),
      technicalNotes: notes,
      structuredPayload: {
        jobs,
        oil_viscosity: viscosity || undefined,
        positions: pos,
        next_service_km: category === "LUBRICENTRO" ? kmNumber + 10000 : undefined,
      },
      amountArs: amount ? Number(amount) : undefined,
      invoiceNumber: invoice || undefined,
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <div className="flex gap-2">
        {(["LUBRICENTRO", "GOMERIA", "MECANICA"] as const).map((item) => (
          <Chip key={item} selected={category === item} onClick={() => { setCategory(item); setJobs([]); }}>
            {item === "LUBRICENTRO" ? "Lubricentro" : item === "GOMERIA" ? "Gomería" : "Mecánica"}
          </Chip>
        ))}
      </div>
      <Field label="Km actuales" hint={lastKm ? `Último registrado: ${lastKm.toLocaleString("es-AR")} km` : undefined}>
        <Input data-testid="service-km" className="mono text-xl font-semibold" inputMode="numeric" value={km} onChange={(e) => { setKm(e.target.value); setWarn(false); }} />
      </Field>
      {warn || anomaly ? (
        <Notice tone="warn">Es menor al último km registrado ({lastKm?.toLocaleString("es-AR")}). ¿Lo revisás? Podés guardar igual.</Notice>
      ) : null}
      <div>
        <p className="mb-2 text-sm font-semibold">¿Qué se hizo?</p>
        <div className="flex flex-wrap gap-2">
          {options.map((job) => (
            <Chip key={job} selected={jobs.includes(job)} onClick={() => toggle(jobs, job, setJobs)}>
              {job}
            </Chip>
          ))}
        </div>
      </div>
      {category === "LUBRICENTRO" ? (
        <div className="flex flex-wrap gap-2">
          {VISCOSITY.map((item) => (
            <Chip key={item} selected={viscosity === item} onClick={() => setViscosity(item)}>
              {item}
            </Chip>
          ))}
        </div>
      ) : null}
      {category === "GOMERIA" ? (
        <div className="flex flex-wrap gap-2">
          {positions.map((item) => (
            <Chip key={item} selected={pos.includes(item)} onClick={() => toggle(pos, item, setPos)}>
              {item}
            </Chip>
          ))}
        </div>
      ) : null}
      <Field label="Observaciones (opcional)">
        <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {includeFinancials ? (
        <>
          <Field label="Importe (privado)">
            <Input data-testid="service-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="N° de factura (privado)">
            <Input data-testid="service-invoice" value={invoice} onChange={(e) => setInvoice(e.target.value)} />
          </Field>
        </>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button data-testid="service-save" type="submit">
        {submitLabel}
      </Button>
    </form>
  );
}
