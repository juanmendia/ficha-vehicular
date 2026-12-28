import type { PoolClient } from "pg";

export async function writeAudit(
  client: PoolClient,
  entry: {
    vehicleId?: string | null;
    grantId?: string | null;
    actorUserId?: string | null;
    workshopId?: string | null;
    action: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await client.query(
    `INSERT INTO access_audit_logs
      (vehicle_id, access_grant_id, actor_user_id, workshop_id, action, metadata_json)
     VALUES ($1, $2, $3, $4, $5::audit_action, $6::jsonb)`,
    [
      entry.vehicleId ?? null,
      entry.grantId ?? null,
      entry.actorUserId ?? null,
      entry.workshopId ?? null,
      entry.action,
      JSON.stringify(entry.metadata ?? {}),
    ],
  );
}
