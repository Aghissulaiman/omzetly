import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, paginationMeta } from '../../common/http';
import { paginationQuery } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { validate } from '../../middleware/validate';

export const auditRouter = Router();

const listSchema = paginationQuery.extend({
  action: z.string().trim().max(80).optional(),
  entityType: z.string().trim().max(80).optional(),
});

auditRouter.get(
  '/',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as z.infer<typeof listSchema>;
    const params: unknown[] = [];
    const clauses: string[] = [];
    if (query.action) {
      params.push(`%${query.action}%`);
      clauses.push(`l.action ILIKE $${params.length}`);
    }
    if (query.entityType) {
      params.push(query.entityType);
      clauses.push(`l.entity_type = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      clauses.push(
        `(l.action ILIKE $${params.length} OR l.entity_type ILIKE $${params.length} OR u.email ILIKE $${params.length} OR l.details::text ILIKE $${params.length})`,
      );
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;
    const db = requestContext.db();

    const total = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM ${table('platform_audit_logs')} l
       LEFT JOIN ${table('users')} u ON u.id = l.admin_user_id ${where}`,
      params,
    );
    const rows = await db.query(
      `SELECT l.id, l.admin_user_id, u.email AS admin_email, u.display_name AS admin_name,
         l.action, l.entity_type, l.entity_id, l.details, l.ip_address, l.created_at
       FROM ${table('platform_audit_logs')} l
       LEFT JOIN ${table('users')} u ON u.id = l.admin_user_id
       ${where}
       ORDER BY l.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );
    const actions = await db.query<{ action: string }>(
      `SELECT DISTINCT action FROM ${table('platform_audit_logs')} ORDER BY action`,
    );
    ok(res, rows.rows, {
      ...paginationMeta(total.rows[0]!.count, query.page, query.limit),
      actions: actions.rows.map((row) => row.action),
    });
  }),
);
