import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { optionalText, timestamp, uuid } from '../../common/schema';
import { requestContext } from '../../database/context';

const RESERVATION_STATUSES = [
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
  'no_show',
] as const;

const createSchema = z.object({
  branchId: uuid,
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().max(40).optional().nullable(),
  partySize: z.coerce.number().int().min(1).max(1000).default(2),
  reservedAt: timestamp,
  durationMinutes: z.coerce.number().int().min(15).max(720).default(120),
  tableLabel: z.string().trim().max(40).optional().nullable(),
  status: z.enum(RESERVATION_STATUSES).default('pending'),
  notes: optionalText,
});

const mapping: Record<string, string> = {
  branchId: 'branch_id',
  customerName: 'customer_name',
  customerPhone: 'customer_phone',
  partySize: 'party_size',
  reservedAt: 'reserved_at',
  durationMinutes: 'duration_minutes',
  tableLabel: 'table_label',
  status: 'status',
  notes: 'notes',
};

function toColumns(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([key, value]) => mapping[key] && value !== undefined)
      .map(([key, value]) => [mapping[key]!, value]),
  );
}

export const reservationsRouter = crudRouter({
  table: 'reservations',
  resource: 'reservations',
  createSchema,
  onBeforeCreate: (data) => ({
    ...toColumns(data),
    customer_phone: data.customerPhone ?? null,
    table_label: data.tableLabel ?? null,
    notes: data.notes ?? null,
    created_by: requestContext.user()?.id ?? null,
  }),
  onBeforeUpdate: (data) => toColumns(data),
  filters: {
    branch_id: uuid.optional(),
    status: z.enum(RESERVATION_STATUSES).optional(),
  },
  searchColumns: ['customer_name', 'customer_phone', 'table_label'],
  defaultSort: 'reserved_at',
  softDelete: { column: 'status', value: 'cancelled' },
});
