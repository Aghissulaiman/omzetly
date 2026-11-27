import { z } from 'zod';
import { decimal, optionalText, positiveDecimal, timestamp, uuid } from '../../common/schema';

export const createWasteEventSchema = z.object({
  branchId: uuid,
  locationId: uuid.optional(),
  eventNumber: z.string().trim().min(1).max(80),
  occurredAt: timestamp.optional(),
  reason: z.enum(['expired', 'overproduction', 'spoilage', 'damage', 'quality_issue', 'other']),
  notes: optionalText,
  status: z.enum(['draft', 'posted']).default('posted'),
  lines: z
    .array(
      z.object({
        ingredientId: uuid,
        quantity: positiveDecimal,
        unitId: uuid,
        estimatedUnitCost: decimal,
      }),
    )
    .min(1, 'A waste event needs at least one line'),
});

export const listWasteEventsSchema = z.object({
  branch_id: uuid.optional(),
  location_id: uuid.optional(),
  reason: createWasteEventSchema.shape.reason.optional(),
  status: z.enum(['draft', 'posted', 'voided']).optional(),
  fromDate: timestamp.optional(),
  toDate: timestamp.optional(),
});

export type CreateWasteEventInput = z.infer<typeof createWasteEventSchema>;
