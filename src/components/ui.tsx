import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" }) {
  const styles = {
    primary: "bg-azul text-white hover:bg-azul-oscuro",
    secondary: "bg-white text-azul border border-control",
    danger: "bg-white text-rojo border border-rojo",
    ghost: "bg-transparent text-petroleo",
  }[variant];
  return (
    <button
      className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-bold disabled:opacity-50 ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-tinta">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-sm text-medio">{hint}</span> : null}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`min-h-12 w-full rounded-xl border border-control bg-white px-3 text-base text-tinta ${props.className ?? ""}`}
    />
  );
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`min-h-20 w-full rounded-xl border border-control bg-white px-3 py-2 text-base text-tinta ${props.className ?? ""}`}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-borde bg-white p-4 ${className}`}>{children}</div>;
}

export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "warn" | "error" | "ok" | "priv";
}) {
  const styles = {
    info: "bg-petroleo-claro text-[#06474E]",
    warn: "bg-ambar-suave text-ambar-oscuro",
    error: "bg-rojo-suave text-rojo",
    ok: "bg-verde-suave text-verde",
    priv: "border border-dashed border-dueno bg-dueno-fondo text-dueno",
  }[tone];
  return <div className={`rounded-xl px-3 py-2.5 text-sm ${styles}`}>{children}</div>;
}

export function Seal({ origin }: { origin: "VERIFIED_WORKSHOP" | "OWNER_SELF_REPORTED" | string }) {
  if (origin === "VERIFIED_WORKSHOP") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-verde bg-verde-suave px-2.5 py-1 text-xs font-bold text-verde">
        ✓ Verificado por taller
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-dueno bg-dueno-fondo px-2.5 py-1 text-xs font-bold text-dueno">
      ✎ Cargado por el dueño
    </span>
  );
}

export function Chip({
  selected,
  children,
  onClick,
}: {
  selected?: boolean;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`inline-flex min-h-11 items-center gap-1 rounded-full border px-3.5 text-sm font-semibold ${
        selected ? "border-petroleo bg-petroleo-claro text-petroleo" : "border-control bg-white text-tinta"
      }`}
    >
      {selected ? "✓ " : ""}
      {children}
    </button>
  );
}
