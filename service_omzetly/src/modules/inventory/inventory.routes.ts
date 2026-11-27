import { Router } from 'express';
import { inventoryController } from '../../controllers';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import {
  createAdjustmentSchema,
  listBalancesSchema,
  listMovementsSchema,
} from './inventory.schema';

export const inventoryRouter = Router();

inventoryRouter.use(authenticate);

inventoryRouter.get(
  '/movements',
  requirePermission('inventory', 'read'),
  validate(listMovementsSchema, 'query'),
  inventoryController.listMovements,
);
inventoryRouter.get(
  '/balances',
  requirePermission('inventory', 'read'),
  validate(listBalancesSchema, 'query'),
  inventoryController.listBalances,
);
inventoryRouter.post(
  '/adjustments',
  requirePermission('inventory', 'write'),
  validate(createAdjustmentSchema),
  inventoryController.createAdjustment,
);
