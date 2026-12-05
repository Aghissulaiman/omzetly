import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { requestContext } from '../../database/context';
import { uuid } from '../../common/schema';

const createSchema = z.object({
  userId: uuid,
  role: z.enum(['owner', 'admin', 'manager', 'cashier', 'inventory_staff', 'viewer']),
  status: z.enum(['active', 'invited']).default('invited'),
});

export const membershipsRouter = crudRouter({
  table: 'tenant_memberships',
  resource: 'members',
  createSchema,
  onBeforeCreate: (data) => ({
    user_id: data.userId,
    role: data.role,
    status: data.status,
    invited_by: requestContext.user()?.id ?? null,
    joined_at: data.status === 'active' ? new Date().toISOString() : null,
  }),
  onBeforeUpdate: (data) => ({
    ...(data.role !== undefined ? { role: data.role } : {}),
    ...(data.status !== undefined ? { status: data.status } : {}),
  }),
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
    role: createSchema.shape.role.optional(),
    status: z.enum(['active', 'invited', 'revoked']).optional(),
  },
  defaultSort: 'created_at',
  softDelete: { column: 'status', value: 'revoked' },
});
