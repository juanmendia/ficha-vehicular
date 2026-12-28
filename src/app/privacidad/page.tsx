import { AppHeader } from "@/components/AppHeader";

export const metadata = { title: "Privacidad" };

export default function PrivacyPage() {
  return (
    <>
      <AppHeader title="Privacidad" backHref="/" />
      <main className="mx-auto max-w-lg px-4 py-5 text-sm leading-6 text-pizarra">
        <h1 className="text-[22px] font-bold text-tinta">Política de privacidad</h1>
        <p className="mt-2">Versión 2026-12-28.1 · Ley 25.326 de Protección de Datos Personales.</p>
        <h2 className="mt-4 text-base font-bold text-tinta">Responsable</h2>
        <p>FichaVehicular es un proyecto personal de Juan Mendia. El tratamiento se limita a operar la historia clínica vehicular.</p>
        <h2 className="mt-4 text-base font-bold text-tinta">Datos que pedimos</h2>
        <p>
          Nombre, correo, teléfono opcional y datos técnicos del vehículo (patente, tipo, marca, modelo, km, trabajos). No
          pedimos DNI ni domicilio para crear la cuenta del dueño.
        </p>
        <h2 className="mt-4 text-base font-bold text-tinta">Consentimiento por visita</h2>
        <p>
          Ningún taller ve la ficha por defecto. Cada consulta requiere autorización expresa del dueño (QR, aprobación en
          1 toque o código de 6 números), con vencimiento y revocación en un clic. Cada acceso queda en un registro
          auditable.
        </p>
        <h2 className="mt-4 text-base font-bold text-tinta">Qué no ve un taller</h2>
        <p>Precios y facturas de otros talleres, DNI, domicilio, correo, teléfono, notas privadas y comprobantes del dueño.</p>
        <h2 className="mt-4 text-base font-bold text-tinta">Cambio de titular</h2>
        <p>
          Al transferir o desvincular el vehículo se revocan los accesos y el nuevo dueño recibe solo el historial técnico,
          sin datos personales ni financieros del titular anterior.
        </p>
        <h2 className="mt-4 text-base font-bold text-tinta">Tus derechos</h2>
        <p>Podés pedir acceso, rectificación, actualización o supresión, y revocar consentimientos desde la aplicación.</p>
        <p className="mt-4 text-xs">
          LA AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control de la Ley N° 25.326, tiene la
          atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por
          incumplimiento de las normas vigentes en materia de protección de datos personales.
        </p>
      </main>
    </>
  );
}
