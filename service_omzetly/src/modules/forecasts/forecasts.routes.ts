import { Router } from 'express';
import { z } from 'zod';
import { forecastsController } from '../../controllers';
import { uuid } from '../../common/schema';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { generateForecastSchema, listForecastRunsSchema, monthlyForecastQuerySchema } from './forecasts.schema';

export const forecastsRouter = Router();

forecastsRouter.use(authenticate, requirePermission('forecasts', 'read'));

forecastsRouter.get(
  '/monthly',
  validate(monthlyForecastQuerySchema, 'query'),
  forecastsController.monthly,
);
forecastsRouter.get(
  '/runs',
  validate(listForecastRunsSchema, 'query'),
  forecastsController.listRuns,
);
forecastsRouter.get(
  '/runs/:id',
  validate(z.object({ id: uuid }), 'params'),
  forecastsController.getRun,
);
forecastsRouter.post(
  '/generate',
  requirePermission('forecasts', 'write'),
  validate(generateForecastSchema),
  forecastsController.generate,
);
