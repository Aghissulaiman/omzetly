import { Router } from 'express';
import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { BadRequestError, UnprocessableError } from '../../common/errors';
import { asyncHandler, ok } from '../../common/http';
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
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { uploadProductImage } from '../../common/supabase-storage';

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
  imageUrl: z.string().trim().url().max(1000).nullish(),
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
  imageUrl: z.string().trim().url().max(1000).nullish(),
  isActive: z.boolean().optional(),
  trackInventory: z.boolean().optional(),
  ingredients: z.array(ingredientSchema).optional(),
});

function barcodeValue(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function imageUrlValue(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') return undefined;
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

const uploadSchema = z.object({
  fileName: z.string().trim().max(200).optional(),
  dataUrl: z
    .string()
    .min(1)
    .max(8_000_000),
});

function parseDataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } {
  const match = /^data:([a-z0-9.+/-]+);base64,([a-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!match) {
    throw new BadRequestError('Format gambar tidak valid.');
  }
  const mimeType = match[1]!.toLowerCase();
  const buffer = Buffer.from(match[2]!.replace(/\s/g, ''), 'base64');
  return { mimeType, buffer };
}

const importRowSchema = z.object({
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().min(1).max(60).optional(),
  barcode: z.string().trim().max(64).nullish(),
  categoryName: z.string().trim().min(1).max(120).optional(),
  categoryId: uuid.optional(),
  costPrice: z.union([z.number(), z.string()]).optional(),
  salePrice: z.union([z.number(), z.string()]).optional(),
  stockQuantity: z.union([z.number(), z.string()]).optional(),
  description: z.string().trim().max(2000).nullish(),
  imageUrl: z.string().trim().url().max(1000).nullish(),
  isActive: z.boolean().optional(),
  trackInventory: z.boolean().optional(),
  ingredients: z.array(ingredientSchema).optional(),
});

const importSchema = z.object({
  rows: z.array(z.unknown()).min(1).max(500),
});

const IMPORT_FIELD_LABELS: Record<string, string> = {
  name: 'Nama',
  sku: 'SKU',
  barcode: 'Barcode',
  categoryName: 'Kategori',
  categoryId: 'Kategori',
  costPrice: 'Harga modal',
  salePrice: 'Harga jual',
  stockQuantity: 'Stok',
  description: 'Deskripsi',
  imageUrl: 'Gambar produk',
  isActive: 'Aktif',
  trackInventory: 'Lacak stok',
  ingredients: 'Bahan produk',
  ingredientId: 'Bahan',
  quantity: 'Jumlah',
  expectedYield: 'Hasil yang diharapkan',
  validFrom: 'Berlaku dari',
  validUntil: 'Berlaku sampai',
};

function formatImportField(path: PropertyKey[]): string {
  if (path[0] === 'ingredients' && typeof path[1] === 'number') {
    const item = `${IMPORT_FIELD_LABELS.ingredients} item ${path[1] + 1}`;
    const rest = path
      .slice(2)
      .map((part) =>
        typeof part === 'number'
          ? `item ${part + 1}`
          : (IMPORT_FIELD_LABELS[String(part)] ?? String(part)),
      )
      .join(' > ');
    return rest ? `${item}: ${rest}` : item;
  }
  return path
    .map((part) =>
      typeof part === 'number'
        ? `item ${part + 1}`
        : (IMPORT_FIELD_LABELS[String(part)] ?? String(part)),
    )
    .join(' > ');
}

function translateImportMessage(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('received undefined')) return 'wajib diisi';
  if (lower.includes('invalid uuid') || lower.includes('valid uuid')) {
    return 'format ID tidak valid';
  }
  if (lower.includes('greater than zero')) return 'harus lebih dari 0';
  if (lower.includes('decimal') || lower.includes('expected number')) {
    return 'harus berupa angka yang valid';
  }
  if (lower.includes('invalid url') || lower.includes('valid url')) {
    return 'URL tidak valid';
  }
  if (lower.includes('yyyy-mm-dd')) return 'format tanggal harus YYYY-MM-DD';
  if (lower.includes('too small') || lower.includes('at least')) return 'wajib diisi';
  if (lower.includes('too big') || lower.includes('at most')) return 'terlalu panjang';
  return message;
}

function describeImportError(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Data tidak valid.';
  const field = formatImportField(issue.path);
  const message = translateImportMessage(issue.message);
  return field ? `${field}: ${message}` : message;
}

/** Normalizes Indonesian/English numeric formats into a plain decimal string. */
function normalizeImportDecimal(raw: string): string {
  let value = raw.trim().replace(/^(rp|idr)\.?\s*/i, '').replace(/\s+/g, '');
  if (!value) return '';
  let sign = '';
  if (value.startsWith('-') || value.startsWith('+')) {
    sign = value[0] === '-' ? '-' : '';
    value = value.slice(1);
  }
  value = value.replace(/(rp|idr)\.?$/i, '');
  if (!value) return '';

  const hasComma = value.includes(',');
  const hasDot = value.includes('.');
  if (hasComma && hasDot) {
    return (
      sign +
      (value.lastIndexOf(',') > value.lastIndexOf('.')
        ? value.replace(/\./g, '').replace(',', '.')
        : value.replace(/,/g, ''))
    );
  }
  if (hasComma) {
    if ((value.match(/,/g) ?? []).length > 1 && /^\d{1,3}(,\d{3})+$/.test(value)) {
      return sign + value.replace(/,/g, '');
    }
    return sign + value.replace(',', '.');
  }
  if (hasDot) {
    if (/^\d{1,3}(\.\d{3})+$/.test(value)) return sign + value.replace(/\./g, '');
    return sign + value;
  }
  return sign + value;
}

function toDecimalString(value: unknown, fallback: string, label: string): string {
  if (value === undefined || value === null || value === '') return fallback;
  const raw = typeof value === 'number' ? String(value) : String(value).trim();
  if (!raw) return fallback;
  const normalized = normalizeImportDecimal(raw);
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) {
    throw new UnprocessableError(`${label} harus berupa angka yang valid.`);
  }
  return String(n);
}

function slugSku(name: string, index: number): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'prd';
  return `${base}-${Date.now().toString(36).slice(-4)}${index}`;
}

export const productsRouter = Router();

// Upload product image (returns a public URL). Must be registered before /:id.
productsRouter.post(
  '/upload-image',
  authenticate,
  requirePermission('products', 'write'),
  asyncHandler(async (req, res) => {
    const body = uploadSchema.parse(req.body);
    const { mimeType, buffer } = parseDataUrl(body.dataUrl);
    const uploaded = await uploadProductImage({
      buffer,
      mimeType,
      originalName: body.fileName,
    });
    ok(res, uploaded);
  }),
);

// Bulk import products (JSON rows). Creates missing categories by name.
productsRouter.post(
  '/import',
  authenticate,
  requirePermission('products', 'write'),
  asyncHandler(async (req, res) => {
    const body = importSchema.parse(req.body);
    const db = requestContext.db();
    const tenantId = requestContext.tenantId();

    const categories = await db.query<{ id: string; name: string }>(
      `SELECT id, name FROM ${table('product_categories')} WHERE tenant_id = $1`,
      [tenantId],
    );
    const categoryByName = new Map(
      categories.rows.map((row) => [row.name.trim().toLowerCase(), row.id]),
    );

    let created = 0;
    let updated = 0;
    const errors: Array<{ row: number; name: string; message: string }> = [];

    for (let i = 0; i < body.rows.length; i++) {
      const rawRow = body.rows[i];
      const parsed = importRowSchema.safeParse(rawRow);
      if (!parsed.success) {
        const rawName =
          rawRow && typeof rawRow === 'object'
            ? (rawRow as Record<string, unknown>).name
            : undefined;
        errors.push({
          row: i + 1,
          name:
            typeof rawName === 'string' && rawName.trim()
              ? rawName.trim()
              : `Baris ${i + 1}`,
          message: describeImportError(parsed.error),
        });
        continue;
      }
      const row = parsed.data;
      try {
        let categoryId = row.categoryId ?? null;
        if (!categoryId && row.categoryName) {
          const key = row.categoryName.trim().toLowerCase();
          const existing = categoryByName.get(key);
          if (existing) {
            categoryId = existing;
          } else {
            const inserted = await db.query<{ id: string }>(
              `INSERT INTO ${table('product_categories')} (tenant_id, name)
               VALUES ($1, $2)
               ON CONFLICT (tenant_id, name) DO UPDATE SET name = EXCLUDED.name
               RETURNING id`,
              [tenantId, row.categoryName.trim()],
            );
            categoryId = inserted.rows[0]!.id;
            categoryByName.set(key, categoryId);
          }
        }

        if (!categoryId) {
          // fallback to first existing category, or create "Umum"
          const first = categories.rows[0]?.id ?? categoryByName.values().next().value ?? null;
          if (first) {
            categoryId = first;
          } else {
            const inserted = await db.query<{ id: string }>(
              `INSERT INTO ${table('product_categories')} (tenant_id, name)
               VALUES ($1, $2) RETURNING id`,
              [tenantId, 'Umum'],
            );
            categoryId = inserted.rows[0]!.id;
            categoryByName.set('umum', categoryId);
          }
        }

        const sku = row.sku?.trim() || slugSku(row.name, i);
        const barcode = barcodeValue(row.barcode) ?? sku;
        const costPrice = toDecimalString(row.costPrice, '0', 'Harga modal');
        const salePrice = toDecimalString(row.salePrice, '0', 'Harga jual');
        const stockQuantity = toDecimalString(row.stockQuantity, '0', 'Stok');
        const imageUrl = imageUrlValue(row.imageUrl) ?? null;

        const existingProduct = await db.query<{ id: string }>(
          `SELECT id FROM ${table('products')}
           WHERE tenant_id = $1 AND (sku = $2 OR barcode = $3)
           LIMIT 1`,
          [tenantId, sku, barcode],
        );

        if (existingProduct.rows[0]) {
          await db.query(
            `UPDATE ${table('products')}
             SET name = $3, category_id = $4, description = $5, cost_price = $6, sale_price = $7,
                 stock_quantity = $8, image_url = COALESCE($9, image_url),
                 is_active = COALESCE($10, is_active), track_inventory = COALESCE($11, track_inventory),
                 barcode = $12, updated_at = now()
             WHERE tenant_id = $1 AND id = $2`,
            [
              tenantId,
              existingProduct.rows[0].id,
              row.name.trim(),
              categoryId,
              row.description?.trim() || null,
              costPrice,
              salePrice,
              stockQuantity,
              imageUrl,
              row.isActive ?? null,
              row.trackInventory ?? null,
              barcode,
            ],
          );
          if (row.ingredients && row.ingredients.length > 0) {
            await replaceProductIngredients(
              existingProduct.rows[0].id,
              row.ingredients,
            );
          }
          updated++;
        } else {
          const inserted = await db.query<{ id: string }>(
            `INSERT INTO ${table('products')}
              (tenant_id, category_id, sku, barcode, name, description, cost_price, sale_price, stock_quantity, image_url, is_active, track_inventory)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
             RETURNING id`,
            [
              tenantId,
              categoryId,
              sku,
              barcode,
              row.name.trim(),
              row.description?.trim() || null,
              costPrice,
              salePrice,
              stockQuantity,
              imageUrl,
              row.isActive ?? true,
              row.trackInventory ?? true,
            ],
          );
          if (row.ingredients && row.ingredients.length > 0) {
            await replaceProductIngredients(inserted.rows[0]!.id, row.ingredients);
          }
          created++;
        }
      } catch (error) {
        errors.push({
          row: i + 1,
          name: row.name,
          message: error instanceof Error ? error.message : 'Gagal mengimpor baris ini.',
        });
      }
    }

    ok(res, { created, updated, failed: errors.length, errors });
  }),
);

productsRouter.use(
  '/',
  crudRouter({
    table: 'products',
    resource: 'products',
    createSchema,
    updateSchema,
    onBeforeCreate: (data) => {
      const autoSku = `SKU-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2,5).toUpperCase()}`;
      const sku = (data.sku && String(data.sku).trim()) || autoSku;
      return {
        sku,
        barcode: barcodeValue(data.barcode) ?? sku,
        name: data.name,
        category_id: data.categoryId,
        description: data.description ?? null,
        cost_price: data.costPrice,
        sale_price: data.salePrice,
        stock_quantity: data.stockQuantity ?? '0',
        image_url: imageUrlValue(data.imageUrl) ?? null,
        is_active: data.isActive,
        track_inventory: data.trackInventory,
      };
    },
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
        imageUrl: 'image_url',
        isActive: 'is_active',
        trackInventory: 'track_inventory',
      };
      return Object.fromEntries(
        Object.entries(data)
          .filter(([key, value]) => mapping[key] && value !== undefined)
          .map(([key, value]) => {
            if (key === 'barcode') return [mapping[key]!, barcodeValue(value)];
            if (key === 'imageUrl') return [mapping[key]!, imageUrlValue(value)];
            return [mapping[key]!, value];
          }),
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
          ingredientName: recipe.ingredient_name,
          unit: recipe.base_unit_symbol,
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
  }),
);
