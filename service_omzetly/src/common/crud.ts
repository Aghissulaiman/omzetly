import { Router } from 'express';
import {
  createCrudController,
  idParamSchema,
  type CrudOptions,
} from '../controllers/crud.controller';
import { requirePermission } from '../middleware/authorize';
import { authenticate } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import { paginationQuery } from './schema';

export type { CrudOptions } from '../controllers/crud.controller';

/** Wires validation, auth and RBAC around the reusable CRUD controller. */
export function crudRouter(options: CrudOptions): Router {
  const router = Router();
  const controller = createCrudController(options);
  const listSchema = paginationQuery.extend(options.filters ?? {});

  router.use(authenticate);

  router.get('/', validate(listSchema, 'query'), controller.parseFilters, controller.list);
  router.get('/:id', validate(idParamSchema, 'params'), controller.get);

  router.post(
    '/',
    requirePermission(options.resource, 'write'),
    validate(options.createSchema),
    controller.create,
  );
  router.patch(
    '/:id',
    requirePermission(options.resource, 'write'),
    validate(idParamSchema, 'params'),
    validate(options.updateSchema ?? options.createSchema.partial()),
    controller.update,
  );
  router.delete(
    '/:id',
    requirePermission(options.resource, 'delete'),
    validate(idParamSchema, 'params'),
    controller.remove,
  );

  return router;
}
