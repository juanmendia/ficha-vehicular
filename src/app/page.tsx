import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col px-4 py-8">
      <Logo />
      <h1 className="mt-8 text-[28px] font-extrabold leading-8 text-azul">La historia clínica de tu vehículo</h1>
      <p className="mt-3 text-base text-pizarra">
        Cada taller, gomería o lubricentro puede ver qué se hizo antes, con tu autorización y sin ver precios ajenos ni
        tus datos personales.
      </p>
      <div className="mt-8 flex flex-col gap-3">
        <Link
          href="/ingresar"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-azul px-4 font-bold text-white"
        >
          Ingresar
        </Link>
        <Link
          href="/registro"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-control bg-white px-4 font-bold text-azul"
        >
          Crear cuenta
        </Link>
        <Link href="/directorio" className="text-center font-semibold text-petroleo">
          Ver talleres en Santa Rosa
        </Link>
      </div>
      <p className="mt-auto pt-10 text-sm text-medio">
        Autos, motos, camionetas, utilitarios y flotas.{" "}
        <Link href="/privacidad" className="text-petroleo">
          Privacidad
        </Link>{" "}
        ·{" "}
        <Link href="/terminos" className="text-petroleo">
          Términos
        </Link>
      </p>
    </main>
  );
}
