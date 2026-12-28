# FichaVehicular

Historia clínica compartida de un vehículo, identificada por patente. Un lubricentro, una gomería o un taller mecánico puede consultar el historial técnico con autorización del dueño y cargar su propio trabajo, sin ver precios ajenos ni datos personales del titular.

Cubre autos, motos, camionetas, utilitarios y flotas. El MVP está pensado para Santa Rosa, La Pampa, con esquema multi-ciudad.

Proyecto personal de Juan Mendia.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS, mobile-first y PWA
- PostgreSQL 16/17 + PostGIS
- Row Level Security, historial *append-only* y sesiones con cookie HTTP-only
- Almacenamiento privado compatible con Supabase Storage (bucket privado + URLs firmadas)
- Listo para Vercel + Supabase

## 1. Crear el proyecto en Supabase

1. Creá un proyecto en [Supabase](https://supabase.com).
2. En **Database → Extensions**, habilitá `postgis` (y `pgcrypto` si no está activa).
3. Abrí **SQL Editor** y ejecutá, en orden, los archivos de `supabase/migrations/`.  
   También podés usar la CLI: `supabase db push`.
4. En **Storage**, creá un bucket **privado** llamado `fichavehicular-private`.
5. Copiá la URL del proyecto, la `service_role` key y la cadena de conexión de Postgres (`DATABASE_URL`).  
   Sirven tanto la URL directa como la del pooler. El servidor activa SSL solo cuando el host no es local.

### Postgres local (opcional)

```bash
createdb fichavehicular
psql "$DATABASE_URL" -c "CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS pgcrypto;"
npm run db:migrate
```

## 2. Variables de entorno y seed

Copiá el ejemplo y completá valores reales **solo en tu máquina o en Vercel**. No subas `.env`.

```bash
cp .env.example .env.local
```

Variables mínimas:

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Postgres local o Supabase |
| `APP_SECRET` | Firma de tokens y URLs de archivos |
| `NEXT_PUBLIC_APP_URL` | URL pública, por ejemplo `http://localhost:3000` |
| `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` | Storage (opcional en local) |
| `SUPABASE_SERVICE_ROLE_KEY` | Storage privado |
| `SUPABASE_STORAGE_BUCKET` | `fichavehicular-private` |

Si no configurás Storage, los adjuntos se guardan en PostgreSQL y se sirven con URLs firmadas de corta duración. La app no escribe archivos en disco local.

### Seed de demostración

El seed **no trae contraseñas**. Tenés que pasarlas por entorno:

```bash
export SEED_ADMIN_PASSWORD=...
export SEED_OWNER_PASSWORD=...
export SEED_TALLER_A_PASSWORD=...
export SEED_TALLER_B_PASSWORD=...
npm run db:seed
```

Si falta alguna, el script termina con error. Las cuentas demo usan correos `@demo.fichavehicular.local`.

## 3. Desarrollo local

```bash
npm install
npm run db:migrate
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).

Scripts útiles:

```bash
npm run lint
npm run build
npm test
npm run test:e2e
```

## 4. Deploy en Vercel

1. Importá este repositorio en Vercel.
2. Framework: Next.js. No hace falta un comando de build especial.
3. Cargá las mismas variables de entorno (`DATABASE_URL`, `APP_SECRET`, `NEXT_PUBLIC_APP_URL`, y las de Supabase Storage si las usás).
4. En `DATABASE_URL` usá la cadena de Supabase. El código habilita SSL para hosts remotos y funciona con pooler o conexión directa.
5. Desplegá. Las migraciones se aplican antes, desde el SQL Editor o `supabase db push`.

WhatsApp Cloud API es opcional (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`). Si no está configurada, los avisos y códigos OTP quedan en la bandeja interna del dueño.

## Roles

- **Dueño / flota:** vehículos, historia clínica con precios propios, QR, autorizaciones, revocación en 1 clic, carga propia, transferencia y recordatorios.
- **Taller:** pedido de acceso por QR o patente + OTP, carga rápida por rubro, alta express.
- **Admin:** talleres y auditoría.

## Privacidad

- El historial técnico es *append-only*: PostgreSQL rechaza `UPDATE` y `DELETE` sobre `service_events`.
- Precios y facturas viven en `service_event_private_financials`, separados del historial técnico.
- Un taller autorizado ve fechas, km, trabajos y el sello de origen. No recibe DNI, domicilio, correo ni importes de otros talleres.
- Al transferir el vehículo se revocan los accesos y el nuevo dueño no hereda las finanzas del titular anterior.

## Licencia

Uso del titular del proyecto. No incluye datos personales reales ni secretos.
