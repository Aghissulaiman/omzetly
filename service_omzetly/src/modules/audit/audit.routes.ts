import { Router } from 'express';
import { z } from 'zod';
import { auditController } from '../../controllers';
import { paginationQuery, timestamp, uuid } from '../../common/schema';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';

export const auditRouter = Router();

auditRouter.use(authenticate, requirePermission('audit', 'read'));

const listAuditSchema = paginationQuery.extend({
  action: z.string().max(80).optional(),
  entity_table: z.string().max(80).optional(),
  actor_user_id: uuid.optional(),
  fromDate: timestamp.optional(),
  toDate: timestamp.optional(),
});

auditRouter.get('/', validate(listAuditSchema, 'query'), auditController.list);
auditRouter.get(
  '/:id',
  validate(z.object({ id: z.string().regex(/^\d+$/) }), 'params'),
  auditController.getById,
);
