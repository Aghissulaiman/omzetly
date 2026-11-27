import { Router } from 'express';
import { z } from 'zod';
import { purchasesController } from '../../controllers';
import { paginationQuery, uuid } from '../../common/schema';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import {
  createPurchaseOrderSchema,
  goodsReceiptListSchema,
  purchaseOrderListSchema,
  receiveGoodsSchema,
} from './purchases.schema';

export const purchasesRouter = Router();
export const receiptsRouter = Router();

purchasesRouter.use(authenticate);
receiptsRouter.use(authenticate);

purchasesRouter.get(
  '/',
  requirePermission('purchases', 'read'),
  validate(paginationQuery.extend(purchaseOrderListSchema.shape), 'query'),
  purchasesController.listOrders,
);
purchasesRouter.get(
  '/:id',
  requirePermission('purchases', 'read'),
  validate(z.object({ id: uuid }), 'params'),
  purchasesController.getOrder,
);
purchasesRouter.post(
  '/',
  requirePermission('purchases', 'write'),
  validate(createPurchaseOrderSchema),
  purchasesController.createOrder,
);
purchasesRouter.patch(
  '/:id/status',
  requirePermission('purchases', 'write'),
  validate(z.object({ id: uuid }), 'params'),
  validate(
    z.object({
      status: z.enum(['draft', 'ordered', 'partially_received', 'received', 'cancelled']),
    }),
  ),
  purchasesController.updateOrderStatus,
);

receiptsRouter.get(
  '/',
  requirePermission('purchases', 'read'),
  validate(paginationQuery.extend(goodsReceiptListSchema.shape), 'query'),
  purchasesController.listReceipts,
);
receiptsRouter.get(
  '/:id',
  requirePermission('purchases', 'read'),
  validate(z.object({ id: uuid }), 'params'),
  purchasesController.getReceipt,
);
receiptsRouter.post(
  '/',
  requirePermission('purchases', 'write'),
  validate(receiveGoodsSchema),
  purchasesController.receiveGoods,
);
