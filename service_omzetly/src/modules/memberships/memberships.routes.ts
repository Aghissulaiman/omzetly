import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { requestContext } from '../../database/context';
import { uuid } from '../../common/schema';
import { isBuiltInRole } from '../../config/constants';
import { BadRequestError } from '../../common/errors';
import { table } from '../../database/pool';

const roleSchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9_]+$/, 'Role key tidak valid');

async function assertRoleAllowed(role: string): Promise<void> {
  if (isBuiltInRole(role)) return;
  const tenantId = requestContext.tenantId();
  const result = await requestContext
    .db()
    .query(`SELECT 1 FROM ${table('tenant_roles')} WHERE tenant_id = $1 AND key = $2 LIMIT 1`, [
      tenantId,
      role,
    ]);
  if (!result.rowCount) {
    throw new BadRequestError(`Role '${role}' tidak ditemukan. Buat role terlebih dahulu.`);
  }
}

const createSchema = z.object({
  userId: uuid,
  role: roleSchema,
  status: z.enum(['active', 'invited']).default('invited'),
});

export const membershipsRouter = crudRouter({
  table: 'tenant_memberships',
  resource: 'members',
  createSchema,
  onBeforeCreate: async (data) => {
    await assertRoleAllowed(String(data.role));
    return {
      user_id: data.userId,
      role: data.role,
      status: data.status,
      invited_by: requestContext.user()?.id ?? null,
      joined_at: data.status === 'active' ? new Date().toISOString() : null,
    };
  },
  onBeforeUpdate: async (data) => {
    if (data.role !== undefined) await assertRoleAllowed(String(data.role));
    return {
      ...(data.role !== undefined ? { role: data.role } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    };
  },
  enrich: async (rows) => {
    if (rows.length === 0) return rows;
    const userIds = [...new Set(rows.map((row) => String(row.user_id)))];
    const result = await requestContext.db().query<{
      id: string;
      display_name: string;
      email: string;
    }>('SELECT id, display_name, email FROM app.users WHERE id = ANY($1::uuid[])', [userIds]);
    const users = new Map(result.rows.map((row) => [row.id, row]));
    return rows.map((row) => {
      const user = users.get(String(row.user_id));
      return user
        ? { ...row, display_name: user.display_name, email: user.email }
        : row;
    });
  },
  filters: {
    role: roleSchema.optional(),
    status: z.enum(['active', 'invited', 'revoked']).optional(),
  },
  defaultSort: 'created_at',
  softDelete: { column: 'status', value: 'revoked' },
});
