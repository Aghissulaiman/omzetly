import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { booleanQuery, optionalText } from '../../common/schema';

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(1).max(40),
  address: optionalText,
  phone: z.string().trim().max(40).optional(),
  timezone: z.string().trim().min(3).max(64).default('Asia/Jakarta'),
  isActive: z.boolean().default(true),
});

export const branchesRouter = crudRouter({
  table: 'branches',
  resource: 'branches',
  createSchema,
  onBeforeCreate: (data) => ({ ...data, is_active: data.isActive, isActive: undefined }),
  onBeforeUpdate: (data) => ({
    ...data,
    ...(data.isActive !== undefined ? { is_active: data.isActive } : {}),
    isActive: undefined,
  }),
  filters: { code: z.string().optional(), is_active: booleanQuery.optional() },
  searchColumns: ['name', 'code'],
  defaultSort: 'name',
  softDelete: { column: 'is_active', value: false },
});
