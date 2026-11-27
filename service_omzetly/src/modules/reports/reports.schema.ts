import { z } from 'zod';
import { timestamp, uuid } from '../../common/schema';

export const reportQuerySchema = z.object({
  branchId: uuid.optional(),
  fromDate: timestamp.optional(),
  toDate: timestamp.optional(),
});

export const topProductsQuerySchema = reportQuerySchema.extend({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
