import type { Request } from 'express';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';

/** Appends an immutable platform-admin action to the audit trail. */
export async function logPlatformAudit(
  req: Request,
  action: string,
  entityType: string,
  entityId: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  await requestContext.db().query(
    `INSERT INTO ${table('platform_audit_logs')}
       (admin_user_id, action, entity_type, entity_id, details, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      req.user?.id ?? null,
      action,
      entityType,
      entityId,
      JSON.stringify(details),
      req.ip ?? null,
    ],
  );
}
