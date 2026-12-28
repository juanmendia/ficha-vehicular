"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "./Logo";

export function AppHeader({
  title,
  roleLabel,
  backHref,
}: {
  title?: string;
  roleLabel?: string;
  backHref?: string;
}) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/ingresar");
    router.refresh();
  }
  return (
    <header className="bg-azul text-white">
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
        {backHref ? (
          <Link href={backHref} className="rounded-xl bg-white/10 px-3 py-2 text-lg" aria-label="Volver">
            ‹
          </Link>
        ) : (
          <Link href="/" aria-label="Inicio">
            <Logo light />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          {title ? <p className="truncate text-base font-bold">{title}</p> : null}
        </div>
        {roleLabel ? <span className="rounded-full bg-white/15 px-2 py-1 text-xs">{roleLabel}</span> : null}
        {roleLabel ? (
          <button type="button" onClick={logout} className="text-sm font-semibold underline-offset-2 hover:underline">
            Salir
          </button>
        ) : null}
      </div>
    </header>
  );
}
