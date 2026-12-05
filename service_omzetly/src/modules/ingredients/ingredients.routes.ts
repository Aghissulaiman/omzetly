import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { booleanQuery, decimal, uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';

const createSchema = z.object({
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().max(60).optional().nullable(),
  baseUnitId: uuid,
  reorderPoint: decimal.default('0'),
  targetStock: decimal.optional().nullable(),
  averageUnitCost: decimal.default('0'),
  shelfLifeDays: z.number().int().positive().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const ingredientsRouter = crudRouter({
  table: 'ingredients',
  resource: 'ingredients',
  createSchema,
  onBeforeCreate: (data) => ({
    name: data.name,
    sku: data.sku ?? null,
    base_unit_id: data.baseUnitId,
    reorder_point: data.reorderPoint,
    target_stock: data.targetStock ?? null,
    average_unit_cost: data.averageUnitCost,
    shelf_life_days: data.shelfLifeDays ?? null,
    is_active: data.isActive,
  }),
  onBeforeUpdate: (data) => {
    const mapping: Record<string, string> = {
      name: 'name',
      sku: 'sku',
      baseUnitId: 'base_unit_id',
      reorderPoint: 'reorder_point',
      targetStock: 'target_stock',
      averageUnitCost: 'average_unit_cost',
      shelfLifeDays: 'shelf_life_days',
      isActive: 'is_active',
    };
    return Object.fromEntries(
      Object.entries(data)
        .filter(([key, value]) => mapping[key] && value !== undefined)
        .map(([key, value]) => [mapping[key]!, value]),
    );
  },
  enrich: async (rows) => {
    if (rows.length === 0) return rows;
    const unitIds = [...new Set(rows.map((row) => String(row.base_unit_id)))];
    const result = await requestContext.db().query<{
      id: string;
      name: string;
      symbol: string;
    }>(
      `SELECT id, name, symbol FROM ${table('units')}
       WHERE tenant_id = $1 AND id = ANY($2::uuid[])`,
      [requestContext.tenantId(), unitIds],
    );
    const units = new Map(result.rows.map((unit) => [unit.id, unit]));
    return rows.map((row) => {
      const unit = units.get(String(row.base_unit_id));
      return {
        ...row,
        base_unit_name: unit?.name ?? null,
        base_unit_symbol: unit?.symbol ?? null,
      };
    });
  },
  filters: { is_active: booleanQuery.optional(), base_unit_id: uuid.optional() },
  searchColumns: ['name', 'sku'],
  defaultSort: 'name',
  softDelete: { column: 'is_active', value: false },
});
