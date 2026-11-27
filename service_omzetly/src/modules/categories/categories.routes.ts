import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { uuid } from '../../common/schema';

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  parentId: uuid.optional().nullable(),
});

export const categoriesRouter = crudRouter({
  table: 'product_categories',
  resource: 'products',
  createSchema,
  onBeforeCreate: (data) => ({ name: data.name, parent_id: data.parentId ?? null }),
  onBeforeUpdate: (data) => ({
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(data.parentId !== undefined ? { parent_id: data.parentId } : {}),
  }),
  filters: { parent_id: uuid.optional() },
  searchColumns: ['name'],
  defaultSort: 'name',
});
