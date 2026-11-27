import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { booleanQuery } from '../../common/schema';

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  isActive: z.boolean().default(true),
});

export const expenseCategoriesRouter = crudRouter({
  table: 'expense_categories',
  resource: 'expenses',
  createSchema,
  onBeforeCreate: (data) => ({ name: data.name, is_active: data.isActive }),
  onBeforeUpdate: (data) => ({
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(data.isActive !== undefined ? { is_active: data.isActive } : {}),
  }),
  filters: { is_active: booleanQuery.optional() },
  searchColumns: ['name'],
  defaultSort: 'name',
  softDelete: { column: 'is_active', value: false },
});
