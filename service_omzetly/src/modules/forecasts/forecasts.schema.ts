import { z } from 'zod';
import { dateString, paginationQuery, uuid } from '../../common/schema';

export const generateForecastSchema = z.object({
  branchId: uuid,
  productIds: z.array(uuid).min(1),
  windowDays: z.coerce.number().int().min(1).max(365).default(30),
  horizonDays: z.coerce.number().int().min(1).max(90).default(7),
  endDate: dateString.optional(),
  method: z
    .enum(['moving_average', 'weighted_average', 'seasonal', 'manual', 'other'])
    .default('moving_average'),
  modelName: z.string().trim().max(80).optional(),
});

export const listForecastRunsSchema = paginationQuery.extend({
  branch_id: uuid.optional(),
  status: z.enum(['queued', 'running', 'completed', 'failed']).optional(),
});

export const monthlyForecastQuerySchema = z.object({
  branchId: uuid.optional(),
  days: z.coerce.number().int().min(1).max(365).default(30),
});

export type GenerateForecastInput = z.infer<typeof generateForecastSchema>;
export type MonthlyForecastQuery = z.infer<typeof monthlyForecastQuerySchema>;
