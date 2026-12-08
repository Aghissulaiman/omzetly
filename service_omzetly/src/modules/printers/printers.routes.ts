import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { optionalText, uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';

const createSchema = z.object({
  branchId: uuid.optional().nullable(),
  name: z.string().trim().min(2).max(120),
  connectionType: z.enum(['network', 'usb', 'bluetooth', 'browser']).default('network'),
  address: optionalText,
  paperWidth: z.coerce.number().int().refine((value) => value === 58 || value === 80, {
    message: 'Paper width must be 58 or 80',
  }).default(80),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

type PrinterInput = z.infer<typeof createSchema>;

const mapping: Record<string, string> = {
  branchId: 'branch_id',
  name: 'name',
  connectionType: 'connection_type',
  address: 'address',
  paperWidth: 'paper_width',
  isDefault: 'is_default',
  isActive: 'is_active',
};

function toColumns(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([key, value]) => mapping[key] && value !== undefined)
      .map(([key, value]) => [mapping[key]!, value]),
  );
}

async function clearOtherDefaults(data: Record<string, unknown>): Promise<void> {
  if (data.is_default !== true) return;
  await requestContext.db().query(
    `UPDATE ${table('printers')} SET is_default = false
     WHERE tenant_id = $1 AND is_default = true`,
    [requestContext.tenantId()],
  );
}

export const printersRouter = crudRouter({
  table: 'printers',
  resource: 'printers',
  createSchema,
  onBeforeCreate: async (data) => {
    const columns = toColumns(data);
    await clearOtherDefaults(columns);
    return { ...columns, address: columns.address ?? null, branch_id: columns.branch_id ?? null };
  },
  onBeforeUpdate: async (data) => {
    const columns = toColumns(data);
    await clearOtherDefaults(columns);
    return columns;
  },
  filters: {
    branch_id: uuid.optional(),
    connection_type: z.enum(['network', 'usb', 'bluetooth', 'browser']).optional(),
    is_active: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
  },
  searchColumns: ['name', 'address'],
  defaultSort: 'created_at',
  softDelete: { column: 'is_active', value: false },
});

export type { PrinterInput };
