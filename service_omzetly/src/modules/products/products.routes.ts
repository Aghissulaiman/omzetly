import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { booleanQuery, decimal, optionalText, uuid } from '../../common/schema';

const createSchema = z.object({
  sku: z.string().trim().max(60).optional().nullable(),
  name: z.string().trim().min(1).max(160),
  categoryId: uuid.optional().nullable(),
  description: optionalText,
  salePrice: decimal.default('0'),
  isActive: z.boolean().default(true),
  trackInventory: z.boolean().default(true),
});

export const productsRouter = crudRouter({
  table: 'products',
  resource: 'products',
  createSchema,
  onBeforeCreate: (data) => ({
    sku: data.sku ?? null,
    name: data.name,
    category_id: data.categoryId ?? null,
    description: data.description ?? null,
    sale_price: data.salePrice,
    is_active: data.isActive,
    track_inventory: data.trackInventory,
  }),
  onBeforeUpdate: (data) => {
    const mapping: Record<string, string> = {
      sku: 'sku',
      name: 'name',
      categoryId: 'category_id',
      description: 'description',
      salePrice: 'sale_price',
      isActive: 'is_active',
      trackInventory: 'track_inventory',
    };
    return Object.fromEntries(
      Object.entries(data)
        .filter(([key, value]) => mapping[key] && value !== undefined)
        .map(([key, value]) => [mapping[key]!, value]),
    );
  },
  filters: {
    category_id: uuid.optional(),
    is_active: booleanQuery.optional(),
    track_inventory: booleanQuery.optional(),
  },
  searchColumns: ['name', 'sku'],
  defaultSort: 'name',
  softDelete: { column: 'is_active', value: false },
});
