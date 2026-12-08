import { writeAudit } from '../common/audit';
import { pickFilters } from '../common/filters';
import { asyncHandler, created, ok, paginationMeta } from '../common/http';
import * as service from '../modules/sales/sales.service';

export const list = asyncHandler(async (req, res) => {
  const query = req.validated.query as Parameters<typeof service.listSales>[0];
  const filters = pickFilters(query as unknown as Record<string, unknown>, [
    'branch_id',
    'status',
    'channel',
    'fromDate',
    'toDate',
  ]);
  const { rows, total } = await service.listSales(query, filters);
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const getById = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  ok(res, await service.getSale(id));
});

export const create = asyncHandler(async (req, res) => {
  const sale = await service.createSale(
    req.validated.body as Parameters<typeof service.createSale>[0],
  );
  await writeAudit({
    action: 'create_sale',
    entityTable: 'sales',
    entityId: String(sale.id),
    newValues: sale,
  });
  created(res, sale);
});

export const completeSale = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  const sale = await service.completeSale(
    id,
    req.validated.body as Parameters<typeof service.completeSale>[1],
  );
  await writeAudit({
    action: 'complete_sale',
    entityTable: 'sales',
    entityId: id,
    newValues: sale,
  });
  ok(res, sale);
});

export const cancelDraft = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  const sale = await service.cancelDraftSale(id);
  await writeAudit({
    action: 'cancel_draft_sale',
    entityTable: 'sales',
    entityId: id,
    newValues: sale,
  });
  ok(res, sale);
});

export const voidSale = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  const sale = await service.voidSale(id);
  await writeAudit({ action: 'void_sale', entityTable: 'sales', entityId: id, newValues: sale });
  ok(res, sale);
});
