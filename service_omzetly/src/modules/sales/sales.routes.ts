import { Router } from 'express';
import { z } from 'zod';
import { salesController } from '../../controllers';
import { paginationQuery, uuid } from '../../common/schema';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { completeSaleSchema, createSaleSchema, listSalesSchema } from './sales.schema';

export const salesRouter = Router();

salesRouter.use(authenticate);

salesRouter.get(
  '/',
  requirePermission('sales', 'read'),
  validate(paginationQuery.extend(listSalesSchema.shape), 'query'),
  salesController.list,
);
salesRouter.get(
  '/:id',
  requirePermission('sales', 'read'),
  validate(z.object({ id: uuid }), 'params'),
  salesController.getById,
);
salesRouter.post(
  '/',
  requirePermission('sales', 'write'),
  validate(createSaleSchema),
  salesController.create,
);
salesRouter.post(
  '/:id/complete',
  requirePermission('sales', 'write'),
  validate(z.object({ id: uuid }), 'params'),
  validate(completeSaleSchema),
  salesController.completeSale,
);
salesRouter.post(
  '/:id/cancel',
  requirePermission('sales', 'write'),
  validate(z.object({ id: uuid }), 'params'),
  salesController.cancelDraft,
);
salesRouter.post(
  '/:id/void',
  requirePermission('sales', 'delete'),
  validate(z.object({ id: uuid }), 'params'),
  salesController.voidSale,
);
