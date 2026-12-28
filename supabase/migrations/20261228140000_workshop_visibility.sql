-- Owners must see the workshop name on grants and verified history,
-- even when the workshop is not yet listed in the public directory.

DROP POLICY IF EXISTS workshops_select ON workshops;
CREATE POLICY workshops_select ON workshops FOR SELECT USING (
  is_admin()
  OR (is_public_directory AND verification_status = 'VERIFIED')
  OR id = app_workshop_id()
  OR EXISTS (
    SELECT 1 FROM workshop_users wu
    WHERE wu.workshop_id = workshops.id AND wu.user_id = app_user_id() AND wu.active
  )
  OR EXISTS (
    SELECT 1
      FROM access_grants g
      JOIN vehicle_ownerships vo ON vo.vehicle_id = g.vehicle_id
     WHERE g.workshop_id = workshops.id
       AND vo.owner_user_id = app_user_id()
       AND vo.status = 'ACTIVE'
  )
  OR EXISTS (
    SELECT 1
      FROM service_events se
      JOIN vehicle_ownerships vo ON vo.vehicle_id = se.vehicle_id
     WHERE se.workshop_id = workshops.id
       AND vo.owner_user_id = app_user_id()
       AND vo.status = 'ACTIVE'
  )
);
