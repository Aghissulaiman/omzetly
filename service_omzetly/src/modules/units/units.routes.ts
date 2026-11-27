import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { booleanQuery } from '../../common/schema';

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  symbol: z.string().trim().min(1).max(20),
  dimension: z.enum(['mass', 'volume', 'count', 'length', 'other']),
  isBase: z.boolean().default(false),
});

export const unitsRouter = crudRouter({
  table: 'units',
  resource: 'units',
  createSchema,
  onBeforeCreate: (data) => ({ ...data, is_base: data.isBase, isBase: undefined }),
  onBeforeUpdate: (data) => ({
    ...data,
    ...(data.isBase !== undefined ? { is_base: data.isBase } : {}),
    isBase: undefined,
  }),
  filters: { dimension: createSchema.shape.dimension.optional(), is_base: booleanQuery.optional() },
  searchColumns: ['name', 'symbol'],
  defaultSort: 'name',
});
