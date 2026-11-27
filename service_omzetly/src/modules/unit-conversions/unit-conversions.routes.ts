import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { decimal, uuid } from '../../common/schema';

const createSchema = z.object({
  fromUnitId: uuid,
  toUnitId: uuid,
  factor: decimal.refine((value) => Number(value) > 0, 'Factor must be greater than zero'),
});

export const unitConversionsRouter = crudRouter({
  table: 'unit_conversions',
  resource: 'units',
  createSchema,
  onBeforeCreate: (data) => ({
    from_unit_id: data.fromUnitId,
    to_unit_id: data.toUnitId,
    factor: data.factor,
  }),
  onBeforeUpdate: (data) => ({
    ...(data.fromUnitId !== undefined ? { from_unit_id: data.fromUnitId } : {}),
    ...(data.toUnitId !== undefined ? { to_unit_id: data.toUnitId } : {}),
    ...(data.factor !== undefined ? { factor: data.factor } : {}),
  }),
  filters: { from_unit_id: uuid.optional(), to_unit_id: uuid.optional() },
  defaultSort: 'created_at',
});
