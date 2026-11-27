import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { booleanQuery, uuid } from '../../common/schema';

const createSchema = z.object({
  branchId: uuid,
  name: z.string().trim().min(1).max(120),
  isActive: z.boolean().default(true),
});

export const locationsRouter = crudRouter({
  table: 'inventory_locations',
  resource: 'inventory',
  createSchema,
  onBeforeCreate: (data) => ({
    branch_id: data.branchId,
    name: data.name,
    is_active: data.isActive,
  }),
  onBeforeUpdate: (data) => ({
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(data.isActive !== undefined ? { is_active: data.isActive } : {}),
  }),
  filters: { branch_id: uuid.optional(), is_active: booleanQuery.optional() },
  searchColumns: ['name'],
  defaultSort: 'name',
  softDelete: { column: 'is_active', value: false },
});
