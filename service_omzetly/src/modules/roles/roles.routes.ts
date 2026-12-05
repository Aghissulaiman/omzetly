import { Router } from 'express';
import { asyncHandler, ok } from '../../common/http';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { idParamSchema } from '../../controllers/crud.controller';
import { createRoleSchema, updateRoleSchema } from './roles.schema';
import * as service from './roles.service';

export const rolesRouter = Router();

rolesRouter.use(authenticate);

rolesRouter.get(
  '/permissions/options',
  requirePermission('roles', 'read'),
  asyncHandler(async (_req, res) => {
    ok(res, service.listPermissionOptions());
  }),
);

rolesRouter.get(
  '/',
  requirePermission('roles', 'read'),
  asyncHandler(async (_req, res) => {
    ok(res, await service.listRoles());
  }),
);

rolesRouter.get(
  '/:id',
  requirePermission('roles', 'read'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    ok(res, await service.getRole((req.validated.params as { id: string }).id));
  }),
);

rolesRouter.post(
  '/',
  requirePermission('roles', 'write'),
  validate(createRoleSchema),
  asyncHandler(async (req, res) => {
    const created = await service.createRole(req.validated.body as Parameters<typeof service.createRole>[0]);
    res.status(201).json({ success: true, data: created });
  }),
);

rolesRouter.patch(
  '/:id',
  requirePermission('roles', 'write'),
  validate(idParamSchema, 'params'),
  validate(updateRoleSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    ok(res, await service.updateRole(id, req.validated.body as Parameters<typeof service.updateRole>[1]));
  }),
);

rolesRouter.delete(
  '/:id',
  requirePermission('roles', 'delete'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    ok(res, await service.deleteRole(id));
  }),
);
