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
  filters: {
    role: createSchema.shape.role.optional(),
    status: z.enum(['active', 'invited', 'revoked']).optional(),
  },
  defaultSort: 'created_at',
  softDelete: { column: 'status', value: 'revoked' },
});
