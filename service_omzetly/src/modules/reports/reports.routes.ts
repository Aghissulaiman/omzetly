import { Router } from 'express';
import { reportsController } from '../../controllers';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { reportQuerySchema, topProductsQuerySchema } from './reports.schema';

export const reportsRouter = Router();

reportsRouter.use(authenticate, requirePermission('reports', 'read'));

reportsRouter.get('/daily', validate(reportQuerySchema, 'query'), reportsController.daily);
reportsRouter.get(
  '/product-margin',
  validate(reportQuerySchema, 'query'),
  reportsController.productMargin,
);
reportsRouter.get(
  '/top-products',
  validate(topProductsQuerySchema, 'query'),
  reportsController.topProducts,
);
reportsRouter.get('/inventory-valuation', reportsController.inventoryValuation);
reportsRouter.get('/low-stock', reportsController.lowStock);
reportsRouter.get(
  '/cash-flow',
  validate(reportQuerySchema, 'query'),
  reportsController.cashFlow,
);
