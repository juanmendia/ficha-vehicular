-- FichaVehicular MVP schema
-- Compatible with Supabase SQL Editor / supabase db push and PostgreSQL 16/17 + PostGIS.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('ADMIN', 'WORKSHOP', 'OWNER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE vehicle_type AS ENUM ('AUTO', 'MOTO', 'CAMIONETA', 'UTILITARIO', 'FLOTA_UNIDAD');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ownership_status AS ENUM ('ACTIVE', 'TRANSFERRED', 'REVOKED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE origin_seal AS ENUM ('VERIFIED_WORKSHOP', 'OWNER_SELF_REPORTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE service_category AS ENUM ('LUBRICENTRO', 'GOMERIA', 'MECANICA', 'ELECTRICIDAD', 'OTRO');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE grant_auth_method AS ENUM ('QR_TEMP', 'WHATSAPP_ONE_TAP', 'OTP_6_DIGITS', 'EXPRESS_CLAIM');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE grant_scope AS ENUM ('READ_HISTORY_AND_APPEND');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE grant_status AS ENUM ('PENDING', 'ACTIVE', 'EXPIRED', 'REVOKED', 'CLOSED_ON_ORDER', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE workshop_verification AS ENUM ('PENDING', 'VERIFIED', 'SUSPENDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE attachment_visibility AS ENUM ('TECHNICAL_SHARED', 'OWNER_PRIVATE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE express_claim_status AS ENUM ('PENDING', 'CLAIMED', 'EXPIRED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE reminder_type AS ENUM ('OIL_CHANGE', 'TIRE_ROTATION', 'GENERAL_SERVICE', 'CUSTOM');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE reminder_status AS ENUM ('SCHEDULED', 'SENT', 'DISMISSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE reminder_channel AS ENUM ('WHATSAPP', 'EMAIL', 'IN_APP');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE audit_action AS ENUM (
    'GRANT_REQUESTED',
    'GRANT_APPROVED',
    'GRANT_REJECTED',
    'GRANT_REVOKED',
    'GRANT_EXPIRED',
    'HISTORY_VIEWED',
    'EVENT_APPENDED',
    'AMENDMENT_ADDED',
    'OWNERSHIP_TRANSFERRED',
    'OWNERSHIP_DISASSOCIATED',
    'EXPRESS_CREATED',
    'EXPRESS_CLAIMED',
    'CONSENT_ACCEPTED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- Geography
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS provinces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  slug text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS localities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  province_id uuid NOT NULL REFERENCES provinces(id),
  name text NOT NULL,
  slug text NOT NULL,
  postal_code text,
  center_point geography(Point, 4326),
  UNIQUE (province_id, slug)
);

-- ---------------------------------------------------------------------------
-- Users, sessions, consent
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  phone_e164 text UNIQUE,
  password_hash text NOT NULL,
  display_name text NOT NULL,
  role user_role NOT NULL,
  dni text,
  address text,
  consent_version text,
  consent_accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS consent_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  consent_version text NOT NULL,
  purpose text NOT NULL,
  ip_address text,
  user_agent text,
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Fleets and workshops
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fleets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  owner_user_id uuid NOT NULL REFERENCES users(id),
  locality_id uuid REFERENCES localities(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fleet_members (
  fleet_id uuid NOT NULL REFERENCES fleets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('ADMIN', 'DRIVER')),
  PRIMARY KEY (fleet_id, user_id)
);

CREATE TABLE IF NOT EXISTS workshops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  cuit text,
  categories text[] NOT NULL DEFAULT '{}',
  province_id uuid REFERENCES provinces(id),
  locality_id uuid REFERENCES localities(id),
  address_text text,
  location geography(Point, 4326),
  whatsapp_e164 text,
  hours_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  payment_methods text[] NOT NULL DEFAULT '{}',
  verification_status workshop_verification NOT NULL DEFAULT 'PENDING',
  is_public_directory boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workshop_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workshop_id uuid NOT NULL REFERENCES workshops(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('ADMIN', 'TECH')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workshop_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Vehicles and ownership
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plate_normalized text NOT NULL UNIQUE,
  plate_country text NOT NULL DEFAULT 'AR',
  vehicle_type vehicle_type NOT NULL,
  vin_optional text UNIQUE,
  brand text,
  model text,
  year integer,
  engine_spec text,
  fuel_type text,
  recommended_oil_spec text,
  tire_size_spec text,
  current_odometer_km integer,
  last_odometer_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vehicle_ownerships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  owner_user_id uuid REFERENCES users(id),
  fleet_id uuid REFERENCES fleets(id),
  status ownership_status NOT NULL DEFAULT 'ACTIVE',
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS vehicle_ownerships_one_active
  ON vehicle_ownerships (vehicle_id)
  WHERE status = 'ACTIVE';

-- ---------------------------------------------------------------------------
-- Access grants, QR tokens, OTP
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS qr_access_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  owner_user_id uuid NOT NULL REFERENCES users(id),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  used_by_workshop_id uuid REFERENCES workshops(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  owner_user_id uuid REFERENCES users(id),
  workshop_id uuid NOT NULL REFERENCES workshops(id),
  requested_by_workshop_user_id uuid REFERENCES users(id),
  auth_method grant_auth_method NOT NULL,
  scope grant_scope NOT NULL DEFAULT 'READ_HISTORY_AND_APPEND',
  status grant_status NOT NULL DEFAULT 'PENDING',
  token_hash text,
  otp_hash text,
  otp_attempts integer NOT NULL DEFAULT 0,
  otp_expires_at timestamptz,
  whatsapp_message_id text,
  granted_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by_user_id uuid REFERENCES users(id),
  consent_version text,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS access_grants_vehicle_workshop_idx
  ON access_grants (vehicle_id, workshop_id, status);

-- ---------------------------------------------------------------------------
-- Append-only clinical history
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS service_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  ownership_id_at_time uuid REFERENCES vehicle_ownerships(id),
  origin_seal origin_seal NOT NULL,
  workshop_id uuid REFERENCES workshops(id),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  access_grant_id uuid REFERENCES access_grants(id),
  express_claim_id uuid,
  service_date date NOT NULL DEFAULT CURRENT_DATE,
  odometer_km integer NOT NULL,
  odometer_anomaly_flag boolean NOT NULL DEFAULT false,
  category service_category NOT NULL,
  summary_title text NOT NULL,
  technical_notes text,
  structured_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  locked_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (origin_seal = 'VERIFIED_WORKSHOP' AND workshop_id IS NOT NULL)
    OR (origin_seal = 'OWNER_SELF_REPORTED' AND workshop_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS service_event_amendments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_event_id uuid NOT NULL REFERENCES service_events(id),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  workshop_id uuid REFERENCES workshops(id),
  reason text NOT NULL,
  correction_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_event_private_financials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_event_id uuid NOT NULL UNIQUE REFERENCES service_events(id),
  ownership_id_at_time uuid REFERENCES vehicle_ownerships(id),
  owner_user_id uuid REFERENCES users(id),
  workshop_id uuid REFERENCES workshops(id),
  amount_ars numeric(12, 2),
  currency text NOT NULL DEFAULT 'ARS',
  payment_method text,
  invoice_number text,
  invoice_file_key text,
  owner_private_notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_event_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_event_id uuid NOT NULL REFERENCES service_events(id),
  storage_key text NOT NULL,
  mime_type text NOT NULL,
  visibility attachment_visibility NOT NULL,
  uploaded_by_user_id uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS express_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  service_event_id uuid REFERENCES service_events(id),
  workshop_id uuid NOT NULL REFERENCES workshops(id),
  owner_phone_e164 text,
  owner_email text,
  claim_token_hash text NOT NULL UNIQUE,
  status express_claim_status NOT NULL DEFAULT 'PENDING',
  sent_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  claimed_by_user_id uuid REFERENCES users(id),
  expires_at timestamptz NOT NULL
);

ALTER TABLE service_events
  DROP CONSTRAINT IF EXISTS service_events_express_claim_id_fkey;
ALTER TABLE service_events
  ADD CONSTRAINT service_events_express_claim_id_fkey
  FOREIGN KEY (express_claim_id) REFERENCES express_claims(id);

CREATE TABLE IF NOT EXISTS access_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid REFERENCES vehicles(id),
  access_grant_id uuid REFERENCES access_grants(id),
  actor_user_id uuid REFERENCES users(id),
  workshop_id uuid REFERENCES workshops(id),
  action audit_action NOT NULL,
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS maintenance_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  owner_user_id uuid NOT NULL REFERENCES users(id),
  source_event_id uuid REFERENCES service_events(id),
  reminder_type reminder_type NOT NULL,
  due_date date,
  due_km_estimated integer,
  channel reminder_channel NOT NULL DEFAULT 'IN_APP',
  status reminder_status NOT NULL DEFAULT 'SCHEDULED',
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS local_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  phone_e164 text,
  email text,
  channel text NOT NULL DEFAULT 'WHATSAPP_SIMULATED',
  title text NOT NULL,
  body text NOT NULL,
  action_url text,
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS storage_objects (
  storage_key text PRIMARY KEY,
  mime_type text NOT NULL,
  bytes bytea NOT NULL,
  visibility attachment_visibility NOT NULL,
  created_by_user_id uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Append-only triggers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION forbid_append_only_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

DROP TRIGGER IF EXISTS service_events_no_update ON service_events;
CREATE TRIGGER service_events_no_update
  BEFORE UPDATE ON service_events
  FOR EACH ROW EXECUTE FUNCTION forbid_append_only_mutation();

DROP TRIGGER IF EXISTS service_events_no_delete ON service_events;
CREATE TRIGGER service_events_no_delete
  BEFORE DELETE ON service_events
  FOR EACH ROW EXECUTE FUNCTION forbid_append_only_mutation();

DROP TRIGGER IF EXISTS service_event_amendments_no_update ON service_event_amendments;
CREATE TRIGGER service_event_amendments_no_update
  BEFORE UPDATE ON service_event_amendments
  FOR EACH ROW EXECUTE FUNCTION forbid_append_only_mutation();

DROP TRIGGER IF EXISTS service_event_amendments_no_delete ON service_event_amendments;
CREATE TRIGGER service_event_amendments_no_delete
  BEFORE DELETE ON service_event_amendments
  FOR EACH ROW EXECUTE FUNCTION forbid_append_only_mutation();

DROP TRIGGER IF EXISTS access_audit_logs_no_update ON access_audit_logs;
CREATE TRIGGER access_audit_logs_no_update
  BEFORE UPDATE ON access_audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_append_only_mutation();

DROP TRIGGER IF EXISTS access_audit_logs_no_delete ON access_audit_logs;
CREATE TRIGGER access_audit_logs_no_delete
  BEFORE DELETE ON access_audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_append_only_mutation();

DROP TRIGGER IF EXISTS consent_logs_no_update ON consent_logs;
CREATE TRIGGER consent_logs_no_update
  BEFORE UPDATE ON consent_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_append_only_mutation();

DROP TRIGGER IF EXISTS consent_logs_no_delete ON consent_logs;
CREATE TRIGGER consent_logs_no_delete
  BEFORE DELETE ON consent_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_append_only_mutation();

-- Expire grants helper
CREATE OR REPLACE FUNCTION expire_stale_grants()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE access_grants
     SET status = 'EXPIRED'
   WHERE status = 'ACTIVE'
     AND expires_at IS NOT NULL
     AND expires_at < now();

  UPDATE access_grants
     SET status = 'EXPIRED'
   WHERE status = 'PENDING'
     AND otp_expires_at IS NOT NULL
     AND otp_expires_at < now();

  UPDATE qr_access_tokens
     SET used_at = COALESCE(used_at, now())
   WHERE used_at IS NULL
     AND expires_at < now();

  UPDATE express_claims
     SET status = 'EXPIRED'
   WHERE status = 'PENDING'
     AND expires_at < now();
END;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Application sets: app.user_id, app.role, app.workshop_id
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION app_role()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.role', true), '');
$$;

CREATE OR REPLACE FUNCTION app_workshop_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.workshop_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT app_role() IN ('ADMIN', 'SYSTEM');
$$;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE consent_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles FORCE ROW LEVEL SECURITY;
ALTER TABLE vehicle_ownerships ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_ownerships FORCE ROW LEVEL SECURITY;
ALTER TABLE workshops ENABLE ROW LEVEL SECURITY;
ALTER TABLE workshops FORCE ROW LEVEL SECURITY;
ALTER TABLE workshop_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE workshop_users FORCE ROW LEVEL SECURITY;
ALTER TABLE access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_grants FORCE ROW LEVEL SECURITY;
ALTER TABLE qr_access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_access_tokens FORCE ROW LEVEL SECURITY;
ALTER TABLE service_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_events FORCE ROW LEVEL SECURITY;
ALTER TABLE service_event_amendments ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_event_amendments FORCE ROW LEVEL SECURITY;
ALTER TABLE service_event_private_financials ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_event_private_financials FORCE ROW LEVEL SECURITY;
ALTER TABLE service_event_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_event_attachments FORCE ROW LEVEL SECURITY;
ALTER TABLE express_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE express_claims FORCE ROW LEVEL SECURITY;
ALTER TABLE access_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_audit_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE maintenance_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_reminders FORCE ROW LEVEL SECURITY;
ALTER TABLE local_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE local_notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE storage_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage_objects FORCE ROW LEVEL SECURITY;
ALTER TABLE fleets ENABLE ROW LEVEL SECURITY;
ALTER TABLE fleets FORCE ROW LEVEL SECURITY;
ALTER TABLE fleet_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE fleet_members FORCE ROW LEVEL SECURITY;
ALTER TABLE provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE localities ENABLE ROW LEVEL SECURITY;

-- Public geography
DROP POLICY IF EXISTS provinces_read ON provinces;
CREATE POLICY provinces_read ON provinces FOR SELECT USING (true);
DROP POLICY IF EXISTS localities_read ON localities;
CREATE POLICY localities_read ON localities FOR SELECT USING (true);

-- Users: never expose another person's PII through RLS
DROP POLICY IF EXISTS users_select ON users;
CREATE POLICY users_select ON users FOR SELECT USING (
  is_admin()
  OR id = app_user_id()
  OR app_role() IS NULL AND false
);
DROP POLICY IF EXISTS users_insert ON users;
CREATE POLICY users_insert ON users FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS users_update ON users;
CREATE POLICY users_update ON users FOR UPDATE USING (is_admin() OR id = app_user_id());

DROP POLICY IF EXISTS sessions_all ON sessions;
CREATE POLICY sessions_all ON sessions FOR ALL USING (
  is_admin() OR user_id = app_user_id() OR app_user_id() IS NULL
) WITH CHECK (true);

DROP POLICY IF EXISTS consent_logs_select ON consent_logs;
CREATE POLICY consent_logs_select ON consent_logs FOR SELECT USING (is_admin() OR user_id = app_user_id());
DROP POLICY IF EXISTS consent_logs_insert ON consent_logs;
CREATE POLICY consent_logs_insert ON consent_logs FOR INSERT WITH CHECK (true);

-- Workshops: public directory rows are readable; members see their workshop
DROP POLICY IF EXISTS workshops_select ON workshops;
CREATE POLICY workshops_select ON workshops FOR SELECT USING (
  is_admin()
  OR (is_public_directory AND verification_status = 'VERIFIED')
  OR id = app_workshop_id()
  OR EXISTS (
    SELECT 1 FROM workshop_users wu
    WHERE wu.workshop_id = workshops.id AND wu.user_id = app_user_id() AND wu.active
  )
);
DROP POLICY IF EXISTS workshops_write ON workshops;
CREATE POLICY workshops_write ON workshops FOR ALL USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS workshop_users_select ON workshop_users;
CREATE POLICY workshop_users_select ON workshop_users FOR SELECT USING (
  is_admin() OR user_id = app_user_id() OR workshop_id = app_workshop_id()
);
DROP POLICY IF EXISTS workshop_users_write ON workshop_users;
CREATE POLICY workshop_users_write ON workshop_users FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Vehicles: owner, active grant workshop, admin, or pending express
DROP POLICY IF EXISTS vehicles_select ON vehicles;
CREATE POLICY vehicles_select ON vehicles FOR SELECT USING (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM vehicle_ownerships vo
    WHERE vo.vehicle_id = vehicles.id
      AND vo.status = 'ACTIVE'
      AND vo.owner_user_id = app_user_id()
  )
  OR EXISTS (
    SELECT 1 FROM access_grants g
    WHERE g.vehicle_id = vehicles.id
      AND g.workshop_id = app_workshop_id()
      AND g.status = 'ACTIVE'
      AND (g.expires_at IS NULL OR g.expires_at > now())
  )
  OR EXISTS (
    SELECT 1 FROM express_claims ec
    WHERE ec.vehicle_id = vehicles.id
      AND ec.workshop_id = app_workshop_id()
  )
);
DROP POLICY IF EXISTS vehicles_insert ON vehicles;
CREATE POLICY vehicles_insert ON vehicles FOR INSERT WITH CHECK (
  is_admin() OR app_role() IN ('OWNER', 'WORKSHOP')
);
DROP POLICY IF EXISTS vehicles_update ON vehicles;
CREATE POLICY vehicles_update ON vehicles FOR UPDATE USING (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM vehicle_ownerships vo
    WHERE vo.vehicle_id = vehicles.id AND vo.status = 'ACTIVE' AND vo.owner_user_id = app_user_id()
  )
  OR EXISTS (
    SELECT 1 FROM access_grants g
    WHERE g.vehicle_id = vehicles.id AND g.workshop_id = app_workshop_id()
      AND g.status = 'ACTIVE' AND (g.expires_at IS NULL OR g.expires_at > now())
  )
);

DROP POLICY IF EXISTS ownerships_select ON vehicle_ownerships;
CREATE POLICY ownerships_select ON vehicle_ownerships FOR SELECT USING (
  is_admin()
  OR owner_user_id = app_user_id()
  OR EXISTS (
    SELECT 1 FROM access_grants g
    WHERE g.vehicle_id = vehicle_ownerships.vehicle_id
      AND g.workshop_id = app_workshop_id()
      AND g.status = 'ACTIVE'
      AND (g.expires_at IS NULL OR g.expires_at > now())
  )
);
DROP POLICY IF EXISTS ownerships_write ON vehicle_ownerships;
CREATE POLICY ownerships_write ON vehicle_ownerships FOR ALL USING (
  is_admin() OR owner_user_id = app_user_id() OR app_role() IN ('OWNER', 'WORKSHOP')
) WITH CHECK (
  is_admin() OR owner_user_id = app_user_id() OR app_role() IN ('OWNER', 'WORKSHOP')
);

-- Grants
DROP POLICY IF EXISTS grants_select ON access_grants;
CREATE POLICY grants_select ON access_grants FOR SELECT USING (
  is_admin()
  OR owner_user_id = app_user_id()
  OR workshop_id = app_workshop_id()
);
DROP POLICY IF EXISTS grants_write ON access_grants;
CREATE POLICY grants_write ON access_grants FOR ALL USING (
  is_admin()
  OR owner_user_id = app_user_id()
  OR workshop_id = app_workshop_id()
  OR app_role() IN ('OWNER', 'WORKSHOP')
) WITH CHECK (
  is_admin()
  OR owner_user_id = app_user_id()
  OR workshop_id = app_workshop_id()
  OR app_role() IN ('OWNER', 'WORKSHOP')
);

DROP POLICY IF EXISTS qr_tokens_all ON qr_access_tokens;
CREATE POLICY qr_tokens_all ON qr_access_tokens FOR ALL USING (
  is_admin() OR owner_user_id = app_user_id() OR app_role() = 'WORKSHOP'
) WITH CHECK (
  is_admin() OR owner_user_id = app_user_id() OR app_role() = 'WORKSHOP'
);

-- Service events: technical history visible to current owner or authorized workshop
DROP POLICY IF EXISTS service_events_select ON service_events;
CREATE POLICY service_events_select ON service_events FOR SELECT USING (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM vehicle_ownerships vo
    WHERE vo.vehicle_id = service_events.vehicle_id
      AND vo.status = 'ACTIVE'
      AND vo.owner_user_id = app_user_id()
  )
  OR EXISTS (
    SELECT 1 FROM access_grants g
    WHERE g.vehicle_id = service_events.vehicle_id
      AND g.workshop_id = app_workshop_id()
      AND g.status = 'ACTIVE'
      AND (g.expires_at IS NULL OR g.expires_at > now())
  )
  OR workshop_id = app_workshop_id()
);
DROP POLICY IF EXISTS service_events_insert ON service_events;
CREATE POLICY service_events_insert ON service_events FOR INSERT WITH CHECK (
  is_admin()
  OR created_by_user_id = app_user_id()
);

DROP POLICY IF EXISTS amendments_select ON service_event_amendments;
CREATE POLICY amendments_select ON service_event_amendments FOR SELECT USING (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM service_events se
    WHERE se.id = service_event_id
  )
);
DROP POLICY IF EXISTS amendments_insert ON service_event_amendments;
CREATE POLICY amendments_insert ON service_event_amendments FOR INSERT WITH CHECK (
  created_by_user_id = app_user_id() OR is_admin()
);

-- Financials: current owner of THAT ownership period, or issuing workshop. Never other workshops.
DROP POLICY IF EXISTS financials_select ON service_event_private_financials;
CREATE POLICY financials_select ON service_event_private_financials FOR SELECT USING (
  is_admin()
  OR (
    workshop_id IS NOT NULL
    AND workshop_id = app_workshop_id()
  )
  OR (
    owner_user_id = app_user_id()
    AND EXISTS (
      SELECT 1 FROM vehicle_ownerships vo
      WHERE vo.id = service_event_private_financials.ownership_id_at_time
        AND vo.status = 'ACTIVE'
        AND vo.owner_user_id = app_user_id()
    )
  )
);
DROP POLICY IF EXISTS financials_insert ON service_event_private_financials;
CREATE POLICY financials_insert ON service_event_private_financials FOR INSERT WITH CHECK (
  is_admin()
  OR owner_user_id = app_user_id()
  OR workshop_id = app_workshop_id()
);

DROP POLICY IF EXISTS attachments_select ON service_event_attachments;
CREATE POLICY attachments_select ON service_event_attachments FOR SELECT USING (
  is_admin()
  OR (
    visibility = 'TECHNICAL_SHARED'
    AND EXISTS (SELECT 1 FROM service_events se WHERE se.id = service_event_id)
  )
  OR (
    visibility = 'OWNER_PRIVATE'
    AND EXISTS (
      SELECT 1 FROM service_events se
      JOIN vehicle_ownerships vo ON vo.id = se.ownership_id_at_time
      WHERE se.id = service_event_id
        AND vo.status = 'ACTIVE'
        AND vo.owner_user_id = app_user_id()
    )
  )
);
DROP POLICY IF EXISTS attachments_insert ON service_event_attachments;
CREATE POLICY attachments_insert ON service_event_attachments FOR INSERT WITH CHECK (
  uploaded_by_user_id = app_user_id() OR is_admin()
);

DROP POLICY IF EXISTS express_select ON express_claims;
CREATE POLICY express_select ON express_claims FOR SELECT USING (
  is_admin()
  OR workshop_id = app_workshop_id()
  OR claimed_by_user_id = app_user_id()
  OR app_role() = 'OWNER'
);
DROP POLICY IF EXISTS express_write ON express_claims;
CREATE POLICY express_write ON express_claims FOR ALL USING (
  is_admin() OR workshop_id = app_workshop_id() OR app_role() IN ('OWNER', 'WORKSHOP')
) WITH CHECK (
  is_admin() OR workshop_id = app_workshop_id() OR app_role() IN ('OWNER', 'WORKSHOP')
);

DROP POLICY IF EXISTS audit_select ON access_audit_logs;
CREATE POLICY audit_select ON access_audit_logs FOR SELECT USING (
  is_admin()
  OR actor_user_id = app_user_id()
  OR EXISTS (
    SELECT 1 FROM vehicle_ownerships vo
    WHERE vo.vehicle_id = access_audit_logs.vehicle_id
      AND vo.status = 'ACTIVE'
      AND vo.owner_user_id = app_user_id()
  )
);
DROP POLICY IF EXISTS audit_insert ON access_audit_logs;
CREATE POLICY audit_insert ON access_audit_logs FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS reminders_all ON maintenance_reminders;
CREATE POLICY reminders_all ON maintenance_reminders FOR ALL USING (
  is_admin() OR owner_user_id = app_user_id()
) WITH CHECK (
  is_admin() OR owner_user_id = app_user_id()
);

DROP POLICY IF EXISTS notifications_all ON local_notifications;
CREATE POLICY notifications_all ON local_notifications FOR ALL USING (
  is_admin() OR user_id = app_user_id() OR app_role() IN ('WORKSHOP', 'OWNER', 'ADMIN')
) WITH CHECK (true);

DROP POLICY IF EXISTS storage_all ON storage_objects;
CREATE POLICY storage_all ON storage_objects FOR ALL USING (
  is_admin()
  OR created_by_user_id = app_user_id()
  OR visibility = 'TECHNICAL_SHARED'
  OR app_role() IN ('OWNER', 'WORKSHOP', 'ADMIN')
) WITH CHECK (true);

DROP POLICY IF EXISTS fleets_all ON fleets;
CREATE POLICY fleets_all ON fleets FOR ALL USING (
  is_admin() OR owner_user_id = app_user_id()
) WITH CHECK (
  is_admin() OR owner_user_id = app_user_id()
);

DROP POLICY IF EXISTS fleet_members_all ON fleet_members;
CREATE POLICY fleet_members_all ON fleet_members FOR ALL USING (
  is_admin() OR user_id = app_user_id()
) WITH CHECK (
  is_admin() OR user_id = app_user_id()
);

-- Seed geography (La Pampa / Santa Rosa) — public reference data, no personal data
INSERT INTO provinces (code, name, slug)
VALUES ('AR-L', 'La Pampa', 'la-pampa')
ON CONFLICT (code) DO NOTHING;

INSERT INTO localities (province_id, name, slug, postal_code, center_point)
SELECT p.id, 'Santa Rosa', 'santa-rosa', '6300',
       ST_SetSRID(ST_MakePoint(-64.2906, -36.6208), 4326)::geography
FROM provinces p
WHERE p.code = 'AR-L'
ON CONFLICT (province_id, slug) DO NOTHING;

INSERT INTO localities (province_id, name, slug, postal_code, center_point)
SELECT p.id, 'General Pico', 'general-pico', '6360',
       ST_SetSRID(ST_MakePoint(-63.7566, -35.6566), 4326)::geography
FROM provinces p
WHERE p.code = 'AR-L'
ON CONFLICT (province_id, slug) DO NOTHING;
