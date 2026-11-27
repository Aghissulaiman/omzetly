import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { dateString, decimal, uuid } from '../../common/schema';

const createSchema = z.object({
  productId: uuid,
  ingredientId: uuid,
  quantity: decimal,
  expectedYield: decimal
    .refine((value) => Number(value) > 0 && Number(value) <= 1, 'Yield must be in (0, 1]')
    .default('1'),
  validFrom: dateString.optional(),
  validUntil: dateString.optional().nullable(),
});

export const recipesRouter = crudRouter({
  table: 'recipes',
  resource: 'recipes',
  createSchema,
  onBeforeCreate: (data) => ({
    product_id: data.productId,
    ingredient_id: data.ingredientId,
    quantity: data.quantity,
    expected_yield: data.expectedYield,
    valid_from: data.validFrom ?? undefined,
    valid_until: data.validUntil ?? null,
  }),
  onBeforeUpdate: (data) => {
    const mapping: Record<string, string> = {
      productId: 'product_id',
      ingredientId: 'ingredient_id',
      quantity: 'quantity',
      expectedYield: 'expected_yield',
      validFrom: 'valid_from',
      validUntil: 'valid_until',
    };
    return Object.fromEntries(
      Object.entries(data)
        .filter(([key, value]) => mapping[key] && value !== undefined)
        .map(([key, value]) => [mapping[key]!, value]),
    );
  },
  filters: { product_id: uuid.optional(), ingredient_id: uuid.optional() },
  defaultSort: 'valid_from',
});
