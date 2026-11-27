import { writeAudit } from '../common/audit';
import { pickFilters } from '../common/filters';
import { asyncHandler, created, ok, paginationMeta } from '../common/http';
import * as service from '../modules/waste/waste.service';

export const list = asyncHandler(async (req, res) => {
  const query = req.validated.query as Parameters<typeof service.listWasteEvents>[0];
  const filters = pickFilters(query as unknown as Record<string, unknown>, [
    'branch_id',
    'location_id',
    'reason',
    'status',
    'fromDate',
    'toDate',
  ]);
  const { rows, total } = await service.listWasteEvents(query, filters);
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const getById = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  ok(res, await service.getWasteEvent(id));
});

export const create = asyncHandler(async (req, res) => {
  const event = await service.createWasteEvent(
    req.validated.body as Parameters<typeof service.createWasteEvent>[0],
  );
  await writeAudit({
    action: 'create_waste_event',
    entityTable: 'waste_events',
    entityId: String(event.id),
    newValues: event,
  });
  created(res, event);
});

export const voidEvent = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  ok(res, await service.voidWasteEvent(id));
});
