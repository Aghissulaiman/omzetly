import { Router } from 'express';
import { z } from 'zod';
import { recommendationsController } from '../../controllers';
import { uuid } from '../../common/schema';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import {
  generateRecommendationsSchema,
  listRecommendationsSchema,
  updateRecommendationSchema,
} from './recommendations.schema';

export const recommendationsRouter = Router();

recommendationsRouter.use(authenticate, requirePermission('recommendations', 'read'));

recommendationsRouter.get(
  '/',
  validate(listRecommendationsSchema, 'query'),
  recommendationsController.list,
);
recommendationsRouter.get(
  '/:id',
  validate(z.object({ id: uuid }), 'params'),
  recommendationsController.getById,
);
recommendationsRouter.post(
  '/generate',
  requirePermission('recommendations', 'write'),
  validate(generateRecommendationsSchema),
  recommendationsController.generate,
);
recommendationsRouter.patch(
  '/:id',
  requirePermission('recommendations', 'write'),
  validate(z.object({ id: uuid }), 'params'),
  validate(updateRecommendationSchema),
  recommendationsController.update,
);
