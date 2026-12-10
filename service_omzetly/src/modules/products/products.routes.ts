import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { UnprocessableError } from '../../common/errors';
import {
  booleanQuery,
  dateString,
  decimal,
  optionalText,
  positiveDecimal,
  uuid,
} from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';

const ingredientSchema = z.object({
  ingredientId: uuid,
  quantity: positiveDecimal,
  expectedYield: positiveDecimal.default('1'),
  validFrom: dateString.optional(),
  validUntil: dateString.optional(),
});

type ProductIngredient = z.infer<typeof ingredientSchema>;

const createSchema = z.object({
  sku: z.string().trim().min(1).max(60),
  barcode: z.string().trim().max(64).nullish(),
  name: z.string().trim().min(1).max(160),
  categoryId: uuid,
  description: optionalText,
  costPrice: decimal,
  salePrice: decimal,
  stockQuantity: decimal.optional(),
  isActive: z.boolean().default(true),
  trackInventory: z.boolean().default(true),
  ingredients: z.array(ingredientSchema).optional(),
});

const updateSchema = z.object({
  sku: z.string().trim().min(1).max(60).optional(),
  barcode: z.string().trim().max(64).nullish(),
  name: z.string().trim().min(1).max(160).optional(),
  categoryId: uuid.optional(),
  description: optionalText,
  costPrice: decimal.optional(),
  salePrice: decimal.optional(),
  stockQuantity: decimal.optional(),
  isActive: z.boolean().optional(),
  trackInventory: z.boolean().optional(),
  ingredients: z.array(ingredientSchema).optional(),
});

function barcodeValue(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function dateOnly(value: unknown): string {
  if (!value) return '';
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(value).slice(0, 10);
}

function quantityLabel(value: unknown): string {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return String(value ?? '');
  return String(parsed).replace('.', ',');
}

async function replaceProductIngredients(
  productId: string,
  ingredients: ProductIngredient[],
): Promise<void> {
  const db = requestContext.db();
  const tenantId = requestContext.tenantId();
  const today = new Date().toISOString().slice(0, 10);
  const seen = new Set<string>();

  for (const ingredient of ingredients) {
    const key = `${ingredient.ingredientId}:${ingredient.validFrom ?? today}`;
    if (seen.has(key)) {
      throw new UnprocessableError(
        'Bahan yang sama tidak boleh ditambahkan dua kali pada tanggal yang sama.',
      );
    }
    seen.add(key);
  }

  await db.query(`DELETE FROM ${table('recipes')} WHERE tenant_id = $1 AND product_id = $2`, [
    tenantId,
    productId,
  ]);

  for (const ingredient of ingredients) {
    await db.query(
      `INSERT INTO ${table('recipes')}
        (tenant_id, product_id, ingredient_id, quantity, expected_yield, valid_from, valid_until)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        tenantId,
        productId,
        ingredient.ingredientId,
        ingredient.quantity,
        ingredient.expectedYield,
        ingredient.validFrom ?? today,
        ingredient.validUntil ?? null,
      ],
    );
  }
}

export const productsRouter = crudRouter({
  table: 'products',
  resource: 'products',
  createSchema,
  updateSchema,
  onBeforeCreate: (data) => ({
    sku: data.sku,
    barcode: barcodeValue(data.barcode) ?? String(data.sku),
    name: data.name,
    category_id: data.categoryId,
    description: data.description ?? null,
    cost_price: data.costPrice,
    sale_price: data.salePrice,
    stock_quantity: data.stockQuantity ?? '0',
    is_active: data.isActive,
    track_inventory: data.trackInventory,
  }),
  onAfterCreate: async (row, data) => {
    if (Array.isArray(data.ingredients)) {
      await replaceProductIngredients(String(row.id), data.ingredients as ProductIngredient[]);
    }
  },
  onBeforeUpdate: (data) => {
    const mapping: Record<string, string> = {
      sku: 'sku',
      barcode: 'barcode',
      name: 'name',
      categoryId: 'category_id',
      description: 'description',
      costPrice: 'cost_price',
      salePrice: 'sale_price',
      stockQuantity: 'stock_quantity',
      isActive: 'is_active',
      trackInventory: 'track_inventory',
    };
    return Object.fromEntries(
      Object.entries(data)
        .filter(([key, value]) => mapping[key] && value !== undefined)
        .map(([key, value]) => [
          mapping[key]!,
          key === 'barcode' ? barcodeValue(value) : value,
        ]),
    );
  },
  onAfterUpdate: async (row, data) => {
    if (Array.isArray(data.ingredients)) {
      await replaceProductIngredients(String(row.id), data.ingredients as ProductIngredient[]);
    }
  },
  enrich: async (rows) => {
    if (rows.length === 0) return rows;
    const ids = rows.map((row) => String(row.id));
    const result = await requestContext.db().query<{
      product_id: string;
      ingredient_id: string;
      ingredient_name: string;
      base_unit_symbol: string | null;
      quantity: string;
      expected_yield: string;
      valid_from: unknown;
      valid_until: unknown;
    }>(
      `SELECT r.product_id, r.ingredient_id, i.name AS ingredient_name,
              u.symbol AS base_unit_symbol,
              r.quantity, r.expected_yield, r.valid_from, r.valid_until
       FROM ${table('recipes')} r
       JOIN ${table('ingredients')} i
         ON i.tenant_id = r.tenant_id AND i.id = r.ingredient_id
       LEFT JOIN ${table('units')} u
         ON u.tenant_id = i.tenant_id AND u.id = i.base_unit_id
       WHERE r.tenant_id = $1 AND r.product_id = ANY($2::uuid[])
       ORDER BY r.valid_from DESC, r.created_at ASC`,
      [requestContext.tenantId(), ids],
    );

    const byProduct = new Map<string, { ingredients: unknown[]; summary: string[] }>();
    for (const recipe of result.rows) {
      const entry = byProduct.get(recipe.product_id) ?? { ingredients: [], summary: [] };
      entry.ingredients.push({
        ingredientId: recipe.ingredient_id,
        quantity: recipe.quantity,
        expectedYield: recipe.expected_yield,
        validFrom: dateOnly(recipe.valid_from),
        validUntil: dateOnly(recipe.valid_until),
      });
      entry.summary.push(
        `${recipe.ingredient_name} ×${quantityLabel(recipe.quantity)}${
          recipe.base_unit_symbol ? ` ${recipe.base_unit_symbol}` : ''
        }`,
      );
      byProduct.set(recipe.product_id, entry);
    }

    return rows.map((row) => {
      const entry = byProduct.get(String(row.id));
      return {
        ...row,
        ingredients: entry?.ingredients ?? [],
        ingredients_summary: entry?.summary.join(', ') ?? '—',
      };
    });
  },
  filters: {
    category_id: uuid.optional(),
    is_active: booleanQuery.optional(),
    track_inventory: booleanQuery.optional(),
  },
  searchColumns: ['name', 'sku', 'barcode'],
  defaultSort: 'name',
  softDelete: { column: 'is_active', value: false },
});
