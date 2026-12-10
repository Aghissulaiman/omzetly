import { Router } from 'express';
import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { asyncHandler, ok } from '../../common/http';
import { uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { idParamSchema } from '../../controllers/crud.controller';
import { validate } from '../../middleware/validate';
import { NotFoundError } from '../../common/errors';

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  parentId: uuid.optional().nullable(),
});

export const categoriesRouter = Router();

// Friendly delete: detach products/sub-categories before removing the category.
categoriesRouter.delete(
  '/:id',
  authenticate,
  requirePermission('products', 'delete'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = (req.validated.params ?? {}) as { id: string };
    const db = requestContext.db();
    const tenantId = requestContext.tenantId();

    const existing = await db.query(
      `SELECT id FROM ${table('product_categories')} WHERE tenant_id = $1 AND id = $2`,
      [tenantId, id],
    );
    if (!existing.rows[0]) throw new NotFoundError('Kategori');

    await db.query(
      `UPDATE ${table('products')} SET category_id = NULL, updated_at = now()
       WHERE tenant_id = $1 AND category_id = $2`,
      [tenantId, id],
    );
    await db.query(
      `UPDATE ${table('product_categories')} SET parent_id = NULL, updated_at = now()
       WHERE tenant_id = $1 AND parent_id = $2`,
      [tenantId, id],
    );
    await db.query(
      `DELETE FROM ${table('product_categories')} WHERE tenant_id = $1 AND id = $2`,
      [tenantId, id],
    );

    ok(res, { id, deleted: true });
  }),
);

categoriesRouter.use(
  '/',
  crudRouter({
    table: 'product_categories',
    resource: 'products',
    createSchema,
    onBeforeCreate: (data) => ({ name: data.name, parent_id: data.parentId ?? null }),
    onBeforeUpdate: (data) => ({
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.parentId !== undefined ? { parent_id: data.parentId } : {}),
    }),
    filters: { parent_id: uuid.optional() },
    searchColumns: ['name'],
    defaultSort: 'name',
  }),
);
