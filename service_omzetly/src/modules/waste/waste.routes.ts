import { Router } from 'express';
import { z } from 'zod';
import { wasteController } from '../../controllers';
import { paginationQuery, uuid } from '../../common/schema';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { createWasteEventSchema, listWasteEventsSchema } from './waste.schema';

export const wasteRouter = Router();

wasteRouter.use(authenticate);

wasteRouter.get(
  '/',
  requirePermission('waste', 'read'),
  validate(paginationQuery.extend(listWasteEventsSchema.shape), 'query'),
  wasteController.list,
);
wasteRouter.get(
  '/:id',
  requirePermission('waste', 'read'),
  validate(z.object({ id: uuid }), 'params'),
  wasteController.getById,
);
wasteRouter.post(
  '/',
  requirePermission('waste', 'write'),
  validate(createWasteEventSchema),
  wasteController.create,
);
wasteRouter.post(
  '/:id/void',
  requirePermission('waste', 'delete'),
  validate(z.object({ id: uuid }), 'params'),
  wasteController.voidEvent,
);
