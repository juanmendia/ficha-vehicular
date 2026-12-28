"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Button, Card, Field, Input, Notice } from "@/components/ui";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    setLoading(false);
    if (!response.ok) {
      setError(data.error || "No pudimos ingresar.");
      return;
    }
    const next = params.get("next");
    if (next) router.push(next);
    else if (data.role === "ADMIN") router.push("/admin");
    else if (data.role === "WORKSHOP") router.push("/taller");
    else router.push("/dueno");
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-6">
      <h1 className="text-[22px] font-bold">Ingresar</h1>
      <p className="mt-1 text-pizarra">Usá el correo y la contraseña de tu cuenta.</p>
      <Card className="mt-4">
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <Field label="Correo">
            <Input
              data-testid="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Contraseña">
            <Input
              data-testid="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button data-testid="login-submit" disabled={loading} type="submit">
            Ingresar
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-sm">
        ¿No tenés cuenta?{" "}
        <Link href="/registro" className="font-semibold text-petroleo">
          Crear cuenta
        </Link>
      </p>
    </main>
  );
}

export default function LoginPage() {
  return (
    <>
      <AppHeader />
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
