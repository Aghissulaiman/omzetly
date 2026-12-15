import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../common/http';
import { paginationQuery, uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';

let ensured = false;
async function ensureTable() {
  if (ensured) return;
  const db = requestContext.db();
  await db.query(`
    CREATE TABLE IF NOT EXISTS ${table('notifications')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES ${table('tenants')}(id) ON DELETE CASCADE,
      title text NOT NULL,
      message text NOT NULL,
      type text NOT NULL DEFAULT 'info',
      created_at timestamptz NOT NULL DEFAULT now(),
      read_at timestamptz NULL
    )`);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_notifications_tenant_created ON ${table('notifications')}(tenant_id, created_at DESC)`);
  ensured = true;
}

const listSchema = paginationQuery.extend({
  tenantId: uuid.optional(),
  unreadOnly: z.coerce.boolean().optional(),
});

const createSchema = z.object({
  tenantId: uuid,
  title: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(2000),
  type: z.string().trim().max(50).optional().default('info'),
});

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

notificationsRouter.get(
  '/',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    await ensureTable();
    const query = req.validated.query as z.infer<typeof listSchema>;
    const db = requestContext.db();
    const tenantId = requestContext.tenantId();
    if (!tenantId) {
      res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Tenant context required' } });
      return;
    }
    const params: unknown[] = [tenantId];
    const clauses = [`n.tenant_id = $1`];
    if (query.unreadOnly) clauses.push('n.read_at IS NULL');
    const where = `WHERE ${clauses.join(' AND ')}`;
    const offset = (query.page - 1) * query.limit;
    const total = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${table('notifications')} n ${where}`, params);
    const rows = await db.query(
      `SELECT n.id, n.tenant_id, n.title, n.message, n.type, n.created_at, n.read_at
       FROM ${table('notifications')} n ${where}
       ORDER BY n.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );
    ok(res, rows.rows, { page: query.page, limit: query.limit, total: total.rows[0]?.count ?? 0, hasMore: offset + rows.rows.length < (total.rows[0]?.count ?? 0) });
  }),
);

notificationsRouter.get(
  '/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    await ensureTable();
    const { id } = req.validated.params as { id: string };
    const tenantId = requestContext.tenantId();
    const result = await requestContext.db().query(
      `SELECT id, tenant_id, title, message, type, created_at, read_at FROM ${table('notifications')} WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (!result.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Notification not found' } });
      return;
    }
    ok(res, result.rows[0]);
  }),
);

notificationsRouter.patch(
  '/:id/read',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    await ensureTable();
    const { id } = req.validated.params as { id: string };
    const tenantId = requestContext.tenantId();
    const result = await requestContext.db().query(
      `UPDATE ${table('notifications')} SET read_at = COALESCE(read_at, now()) WHERE id = $1 AND tenant_id = $2 RETURNING id, read_at`,
      [id, tenantId],
    );
    if (!result.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Notification not found' } });
      return;
    }
    ok(res, result.rows[0]);
  }),
);

notificationsRouter.post(
  '/read-all',
  asyncHandler(async (_req, res) => {
    await ensureTable();
    const tenantId = requestContext.tenantId();
    await requestContext.db().query(`UPDATE ${table('notifications')} SET read_at = now() WHERE tenant_id = $1 AND read_at IS NULL`, [tenantId]);
    ok(res, { ok: true });
  }),
);

export const platformNotificationsRouter = Router();

platformNotificationsRouter.get(
  '/',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    await ensureTable();
    const query = req.validated.query as z.infer<typeof listSchema>;
    const db = requestContext.db();
    const params: unknown[] = [];
    const clauses: string[] = [];
    if (query.tenantId) { params.push(query.tenantId); clauses.push(`n.tenant_id = $${params.length}`); }
    if (query.unreadOnly) clauses.push('n.read_at IS NULL');
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;
    const total = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${table('notifications')} n ${where}`, params);
    const rows = await db.query(
      `SELECT n.id, n.tenant_id, t.name AS tenant_name, n.title, n.message, n.type, n.created_at, n.read_at
       FROM ${table('notifications')} n
       JOIN ${table('tenants')} t ON t.id = n.tenant_id
       ${where}
       ORDER BY n.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );
    ok(res, rows.rows, { page: query.page, limit: query.limit, total: total.rows[0]?.count ?? 0, hasMore: offset + rows.rows.length < (total.rows[0]?.count ?? 0) });
  }),
);

platformNotificationsRouter.get(
  '/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    await ensureTable();
    const { id } = req.validated.params as { id: string };
    const result = await requestContext.db().query(
      `SELECT n.id, n.tenant_id, t.name AS tenant_name, n.title, n.message, n.type, n.created_at, n.read_at
       FROM ${table('notifications')} n JOIN ${table('tenants')} t ON t.id = n.tenant_id WHERE n.id = $1`,
      [id],
    );
    if (!result.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Notification not found' } });
      return;
    }
    ok(res, result.rows[0]);
  }),
);

platformNotificationsRouter.post(
  '/',
  validate(createSchema),
  asyncHandler(async (req, res) => {
    await ensureTable();
    const body = req.validated.body as z.infer<typeof createSchema>;
    const result = await requestContext.db().query(
      `INSERT INTO ${table('notifications')} (tenant_id, title, message, type) VALUES ($1,$2,$3,$4) RETURNING *`,
      [body.tenantId, body.title, body.message, body.type ?? 'info'],
    );
    ok(res, result.rows[0], undefined, 201);
  }),
);
