"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Chip, Field, Input, Notice } from "@/components/ui";

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole] = useState<"OWNER" | "WORKSHOP">("OWNER");
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    displayName: "",
    email: "",
    phone: "",
    password: "",
    workshopName: "",
    consentAccepted: false,
  });

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, role }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "No pudimos crear la cuenta.");
      return;
    }
    router.push(role === "WORKSHOP" ? "/taller" : "/dueno");
  }

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-lg px-4 py-6">
        <h1 className="text-[22px] font-bold">Crear cuenta</h1>
        <p className="mt-1 text-pizarra">No pedimos DNI ni domicilio.</p>
        <div className="mt-4 flex gap-2">
          <Chip selected={role === "OWNER"} onClick={() => setRole("OWNER")}>
            Dueño / flota
          </Chip>
          <Chip selected={role === "WORKSHOP"} onClick={() => setRole("WORKSHOP")}>
            Taller
          </Chip>
        </div>
        <Card className="mt-4">
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <Field label="Nombre">
              <Input
                data-testid="register-name"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                required
              />
            </Field>
            {role === "WORKSHOP" ? (
              <Field label="Nombre del comercio">
                <Input
                  value={form.workshopName}
                  onChange={(e) => setForm({ ...form, workshopName: e.target.value })}
                  required
                />
              </Field>
            ) : null}
            <Field label="Correo">
              <Input
                data-testid="register-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </Field>
            <Field label="WhatsApp" hint="No se muestra a ningún comercio.">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="Contraseña">
              <Input
                data-testid="register-password"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                minLength={8}
              />
            </Field>
            <label className="flex items-start gap-2 text-sm">
              <input
                data-testid="register-consent"
                type="checkbox"
                className="mt-1"
                checked={form.consentAccepted}
                onChange={(e) => setForm({ ...form, consentAccepted: e.target.checked })}
              />
              <span>
                Acepto el uso de mis datos para armar la historia clínica, según la{" "}
                <Link href="/privacidad" className="text-petroleo">
                  política de privacidad
                </Link>{" "}
                y los{" "}
                <Link href="/terminos" className="text-petroleo">
                  términos
                </Link>
                .
              </span>
            </label>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <Button data-testid="register-submit" type="submit">
              Crear cuenta
            </Button>
          </form>
        </Card>
      </main>
    </>
  );
}
