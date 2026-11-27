import { z } from 'zod';
import { dateString, optionalText, paginationQuery, uuid } from '../../common/schema';
import { RECOMMENDATION_TYPES } from '../../config/constants';

export const generateRecommendationsSchema = z.object({
  branchId: uuid,
  asOfDate: dateString.optional(),
  forecastRunId: uuid.optional(),
});

export const listRecommendationsSchema = paginationQuery.extend({
  branch_id: uuid.optional(),
  recommendation_type: z.enum(RECOMMENDATION_TYPES).optional(),
  status: z.enum(['new', 'accepted', 'dismissed', 'completed', 'expired']).optional(),
  product_id: uuid.optional(),
  ingredient_id: uuid.optional(),
});

export const updateRecommendationSchema = z.object({
  status: z.enum(['new', 'accepted', 'dismissed', 'completed', 'expired']).optional(),
  feedback: optionalText,
});

export type GenerateRecommendationsInput = z.infer<typeof generateRecommendationsSchema>;
export type UpdateRecommendationInput = z.infer<typeof updateRecommendationSchema>;
