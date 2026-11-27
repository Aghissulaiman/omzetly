import { UnprocessableError } from '../../common/errors';
import { requestContext } from '../../database/context';
import { insertRecord, listRecords, requireById, updateRecord } from '../../database/repository';
import { table } from '../../database/pool';
import type { Pagination } from '../../common/schema';
import type { CreateWasteEventInput } from './waste.schema';

export async function createWasteEvent(input: CreateWasteEventInput) {
  const occurredAt = input.occurredAt ?? new Date();
  const event = await insertRecord('waste_events', {
    branch_id: input.branchId,
    location_id: input.locationId ?? null,
    event_number: input.eventNumber,
    occurred_at: occurredAt,
    reason: input.reason,
    notes: input.notes ?? null,
    recorded_by: requestContext.user()?.id ?? null,
    status: input.status ?? 'posted',
  });

  const lines: Record<string, unknown>[] = [];
  for (const line of input.lines) {
    lines.push(
      await insertRecord('waste_event_lines', {
        waste_event_id: event.id,
        ingredient_id: line.ingredientId,
        quantity: line.quantity,
        unit_id: line.unitId,
        estimated_unit_cost: line.estimatedUnitCost,
      }),
    );

    if (event.status === 'posted' && input.locationId) {
      await insertRecord('stock_movements', {
        branch_id: input.branchId,
        location_id: input.locationId,
        ingredient_id: line.ingredientId,
        movement_type: 'waste',
        quantity_delta: `-${Number(line.quantity).toFixed(4)}`,
        unit_cost: line.estimatedUnitCost,
        occurred_at: occurredAt,
        source_type: 'waste_event',
        source_id: event.id,
        created_by: requestContext.user()?.id ?? null,
      });
    }
  }

  return { ...event, lines };
}

export async function getWasteEvent(id: string) {
  const event = await requireById('waste_events', id);
  const lines = await requestContext
    .db()
    .query(
      `SELECT * FROM ${table('waste_event_lines')} WHERE tenant_id = $1 AND waste_event_id = $2 ORDER BY created_at`,
      [requestContext.tenantId(), id],
    );
  return { ...event, lines: lines.rows };
}

export async function listWasteEvents(pagination: Pagination, filters: Record<string, unknown>) {
  let index = 1;
  const where: { sql: string; params: unknown[] }[] = [];
  for (const [column, value] of Object.entries(filters)) {
    if (value === undefined || column === 'search' || column === 'fromDate' || column === 'toDate')
      continue;
    index += 1;
    where.push({ sql: `w.${column} = $${index}`, params: [value] });
  }
  if (pagination.search) {
    index += 1;
    where.push({ sql: `w.event_number ILIKE $${index}`, params: [`%${pagination.search}%`] });
  }
  if (filters.fromDate) {
    index += 1;
    where.push({ sql: `w.occurred_at >= $${index}`, params: [filters.fromDate] });
  }
  if (filters.toDate) {
    index += 1;
    where.push({ sql: `w.occurred_at <= $${index}`, params: [filters.toDate] });
  }
  return listRecords({
    table: 'waste_events w',
    columns: ['w.*'],
    pagination,
    where,
    defaultSort: 'occurred_at',
  });
}

export async function voidWasteEvent(id: string) {
  const event = await requireById<{
    id: string;
    status: string;
    branch_id: string;
    location_id: string | null;
  }>('waste_events', id);
  if (event.status !== 'posted')
    throw new UnprocessableError('Only posted waste events can be voided');

  const lines = await requestContext
    .db()
    .query<{ ingredient_id: string; quantity: string; estimated_unit_cost: string }>(
      `SELECT ingredient_id, quantity, estimated_unit_cost FROM ${table('waste_event_lines')}
     WHERE tenant_id = $1 AND waste_event_id = $2`,
      [requestContext.tenantId(), id],
    );

  for (const line of lines.rows) {
    if (!event.location_id) continue;
    await insertRecord('stock_movements', {
      branch_id: event.branch_id,
      location_id: event.location_id,
      ingredient_id: line.ingredient_id,
      movement_type: 'return_in',
      quantity_delta: Number(line.quantity).toFixed(4),
      unit_cost: line.estimated_unit_cost,
      source_type: 'waste_event_void',
      source_id: id,
      created_by: requestContext.user()?.id ?? null,
    });
  }

  return updateRecord('waste_events', id, { status: 'voided' });
}
