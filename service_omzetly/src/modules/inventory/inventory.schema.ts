import { z } from 'zod';
import {
  decimal,
  optionalText,
  paginationQuery,
  signedDecimal,
  timestamp,
  uuid,
} from '../../common/schema';
import { MOVEMENT_TYPES } from '../../config/constants';

const movementType = z.enum(MOVEMENT_TYPES);

export const listMovementsSchema = paginationQuery.extend({
  branch_id: uuid.optional(),
  location_id: uuid.optional(),
  ingredient_id: uuid.optional(),
  movement_type: movementType.optional(),
  source_type: z.string().max(60).optional(),
  fromDate: timestamp.optional(),
  toDate: timestamp.optional(),
});

export const listBalancesSchema = paginationQuery.extend({
  branch_id: uuid.optional(),
  location_id: uuid.optional(),
  ingredient_id: uuid.optional(),
});

export const createAdjustmentSchema = z.object({
  branchId: uuid,
  locationId: uuid,
  ingredientId: uuid,
  movementType: movementType.refine(
    (value) => !['purchase_receipt', 'sale_consumption', 'waste'].includes(value),
    'Use the purchase, sales, or waste endpoints for source movements',
  ),
  quantity: signedDecimal,
  unitCost: decimal.optional(),
  occurredAt: timestamp.optional(),
  sourceType: z.string().trim().max(60).optional(),
  idempotencyKey: z.string().trim().max(120).optional(),
  notes: optionalText,
});

export type CreateAdjustmentInput = z.infer<typeof createAdjustmentSchema>;
