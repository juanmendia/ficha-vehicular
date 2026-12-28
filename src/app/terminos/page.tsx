import { AppHeader } from "@/components/AppHeader";

export const metadata = { title: "Términos" };

export default function TermsPage() {
  return (
    <>
      <AppHeader title="Términos" backHref="/" />
      <main className="mx-auto max-w-lg px-4 py-5 text-sm leading-6 text-pizarra">
        <h1 className="text-[22px] font-bold text-tinta">Términos de uso</h1>
        <p className="mt-2">Versión 2026-12-28.1</p>
        <p className="mt-3">
          FichaVehicular es un repositorio de historial técnico de vehículos. No presta servicios mecánicos, no certifica
          trabajos y no intermedia pagos entre el dueño y el taller.
        </p>
        <h2 className="mt-4 text-base font-bold text-tinta">Dueños</h2>
        <p>
          Vos decidís quién ve la ficha. Los registros cargados por un taller se muestran como “Verificado por taller”. Los
          que cargás vos se muestran como “Cargado por el dueño”. El historial es solo agregado: las correcciones se
          hacen por enmienda.
        </p>
        <h2 className="mt-4 text-base font-bold text-tinta">Talleres</h2>
        <p>
          El taller solo consulta una ficha con autorización vigente para esa visita. No puede editar ni borrar registros
          ajenos, ni usar los datos para publicidad. El historial no reemplaza la inspección física del vehículo.
        </p>
        <h2 className="mt-4 text-base font-bold text-tinta">Ley aplicable</h2>
        <p>Se aplica la ley de la República Argentina, incluida la Ley 24.240 cuando corresponda.</p>
      </main>
    </>
  );
}
