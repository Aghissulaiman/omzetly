import { writeAudit } from '../common/audit';
import { pickFilters } from '../common/filters';
import { asyncHandler, created, ok, paginationMeta } from '../common/http';
import * as service from '../modules/inventory/inventory.service';

export const listMovements = asyncHandler(async (req, res) => {
  const query = req.validated.query as Parameters<typeof service.listMovements>[0];
  const filters = pickFilters(query as unknown as Record<string, unknown>, [
    'branch_id',
    'location_id',
    'ingredient_id',
    'movement_type',
    'source_type',
    'fromDate',
    'toDate',
  ]);
  const { rows, total } = await service.listMovements(query, filters);
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const listBalances = asyncHandler(async (req, res) => {
  const query = req.validated.query as Parameters<typeof service.listBalances>[0];
  const filters = pickFilters(query as unknown as Record<string, unknown>, [
    'branch_id',
    'location_id',
    'ingredient_id',
  ]);
  const { rows, total } = await service.listBalances(query, filters);
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const createAdjustment = asyncHandler(async (req, res) => {
  const movement = await service.createAdjustment(
    req.validated.body as Parameters<typeof service.createAdjustment>[0],
  );
  await writeAudit({
    action: 'stock_adjustment',
    entityTable: 'stock_movements',
    entityId: String(movement.id),
    newValues: movement,
  });
  created(res, movement);
});
