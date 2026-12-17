import { broadcastTenant } from '../realtime/hub';
import { requestContext } from '../database/context';
import { table } from '../database/pool';

interface AuditInput {
  action: string;
  entityTable: string;
  entityId?: string;
  oldValues?: unknown;
  newValues?: unknown;
  metadata?: Record<string, unknown>;
}

/** Writes an audit row inside the current request transaction. */
export async function writeAudit(input: AuditInput): Promise<void> {
  const user = requestContext.user();
  const tenantId = requestContext.tryGet()?.tenantId;
  if (!tenantId) return;

  await requestContext.db().query(
    `INSERT INTO ${table('audit_log')}
       (tenant_id, actor_user_id, action, entity_table, entity_id, request_id, old_values, new_values, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb)`,
    [
      tenantId,
      user?.id ?? null,
      input.action,
      input.entityTable,
      input.entityId ?? null,
      requestContext.get().requestId,
      input.oldValues ? JSON.stringify(input.oldValues) : null,
      input.newValues ? JSON.stringify(input.newValues) : null,
      JSON.stringify(input.metadata ?? {}),
    ],
  );

  // Beri tahu klien yang sedang terbuka agar bisa memuat ulang data tanpa refresh.
  const timer = setTimeout(() => {
    broadcastTenant(tenantId, input.entityTable, input.action);
  }, 150);
  timer.unref();
}
