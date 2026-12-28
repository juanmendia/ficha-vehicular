-- INSERT ... RETURNING also applies SELECT policies.
-- Allow the creating owner/workshop to read a vehicle that does not yet have
-- an active ownership row (alta inicial / alta express).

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
  OR (
    app_role() IN ('OWNER', 'WORKSHOP')
    AND NOT EXISTS (
      SELECT 1 FROM vehicle_ownerships vo
      WHERE vo.vehicle_id = vehicles.id
        AND vo.status = 'ACTIVE'
    )
  )
);
