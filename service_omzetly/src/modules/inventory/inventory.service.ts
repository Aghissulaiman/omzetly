import { UnprocessableError } from '../../common/errors';
import { requestContext } from '../../database/context';
import { insertRecord, listRecords } from '../../database/repository';
import { table } from '../../database/pool';
import type { Pagination } from '../../common/schema';
import type { CreateAdjustmentInput } from './inventory.schema';

const INFLOW = new Set([
  'opening',
  'purchase_receipt',
  'adjustment_in',
  'return_in',
  'transfer_in',
]);

export async function listMovements(pagination: Pagination, filters: Record<string, unknown>) {
  const filterEntries = Object.entries(filters).filter(
    ([key, value]) =>
      key !== 'search' && key !== 'fromDate' && key !== 'toDate' && value !== undefined,
  );
  let nextIndex = filterEntries.length + 1 + (pagination.search ? 1 : 0);
  const nextParam = (): string => `$${nextIndex++}`;
  const where: { sql: string; params: unknown[] }[] = [];
  if (filters.fromDate) {
    where.push({ sql: `occurred_at >= ${nextParam()}`, params: [filters.fromDate] });
  }
  if (filters.toDate) {
    where.push({ sql: `occurred_at <= ${nextParam()}`, params: [filters.toDate] });
  }
  return listRecords({
    table: 'stock_movements',
    pagination,
    filters,
    searchColumns: ['source_type', 'notes'],
    where,
    defaultSort: 'occurred_at',
  });
}

export async function listBalances(pagination: Pagination, filters: Record<string, unknown>) {
  const { rows, total } = await listRecords({
    table: 'inventory_balances',
    pagination,
    filters,
    defaultSort: 'updated_at',
  });
  if (rows.length === 0) return { rows, total };

  const ids = rows.map((row) => row.ingredient_id);
  const details = await requestContext.db().query<{
    id: string;
    name: string;
    sku: string | null;
    symbol: string;
    reorder_point: string;
  }>(
    `SELECT i.id, i.name, i.sku, u.symbol, i.reorder_point
     FROM ${table('ingredients')} i
     JOIN ${table('units')} u ON u.tenant_id = i.tenant_id AND u.id = i.base_unit_id
     WHERE i.tenant_id = $1 AND i.id = ANY($2::uuid[])`,
    [requestContext.tenantId(), ids],
  );
  const detailMap = new Map(details.rows.map((row) => [row.id, row]));
  return {
    rows: rows.map((row) => ({
      ...row,
      ingredient: detailMap.get(row.ingredient_id as string) ?? null,
    })),
    total,
  };
}

export async function createAdjustment(input: CreateAdjustmentInput) {
  const isInflow = INFLOW.has(input.movementType);
  const expectedSign = isInflow ? 1 : -1;
  if (Math.sign(Number(input.quantity)) !== expectedSign) {
    throw new UnprocessableError(
      `${input.movementType} requires a ${isInflow ? 'positive' : 'negative'} quantity`,
    );
  }

  return insertRecord('stock_movements', {
    branch_id: input.branchId,
    location_id: input.locationId,
    ingredient_id: input.ingredientId,
    movement_type: input.movementType,
    quantity_delta: input.quantity,
    unit_cost: input.unitCost ?? null,
    occurred_at: input.occurredAt ?? new Date(),
    source_type: input.sourceType ?? 'manual_adjustment',
    idempotency_key: input.idempotencyKey ?? null,
    notes: input.notes ?? null,
    created_by: requestContext.user()?.id ?? null,
  });
}
