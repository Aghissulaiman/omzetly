import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, paginationMeta } from '../../common/http';
import { paginationQuery } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { validate } from '../../middleware/validate';

export const platformTestimonialsRouter = Router();


const listSchema = paginationQuery.extend({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  published: z.enum(['true', 'false']).optional(),
});

platformTestimonialsRouter.get(
  '/',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as z.infer<typeof listSchema>;
    const db = requestContext.db();
    const params: unknown[] = [];
    const clauses: string[] = [];

    if (query.rating) {
      params.push(query.rating);
      clauses.push(`t.rating = $${params.length}`);
    }
    if (query.published === 'true' || query.published === 'false') {
      params.push(query.published === 'true');
      clauses.push(`t.is_published = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      clauses.push(
        `(t.comment ILIKE $${params.length} OR u.display_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR COALESCE(ten.name, '') ILIKE $${params.length})`,
      );
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const total = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count
       FROM ${table('testimonials')} t
       JOIN ${table('users')} u ON u.id = t.user_id
       LEFT JOIN ${table('tenants')} ten ON ten.id = t.tenant_id
       ${where}`,
      params,
    );

    const rows = await db.query(
      `SELECT
         t.id, t.rating, t.comment, t.is_published, t.created_at, t.updated_at,
         t.user_id, u.display_name AS user_name, u.email AS user_email,
         t.tenant_id, ten.name AS tenant_name
       FROM ${table('testimonials')} t
       JOIN ${table('users')} u ON u.id = t.user_id
       LEFT JOIN ${table('tenants')} ten ON ten.id = t.tenant_id
       ${where}
       ORDER BY t.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );

    ok(res, rows.rows, paginationMeta(total.rows[0]?.count ?? 0, query.page, query.limit));
  }),
);

platformTestimonialsRouter.get(
  '/summary',
  asyncHandler(async (_req, res) => {
    const db = requestContext.db();
    const result = await db.query<{
      total: number;
      avg_rating: string | null;
      five_star: number;
      published: number;
    }>(
      `SELECT
         count(*)::int AS total,
         avg(rating)::numeric(10,2) AS avg_rating,
         count(*) FILTER (WHERE rating = 5)::int AS five_star,
         count(*) FILTER (WHERE is_published = true)::int AS published
       FROM ${table('testimonials')}`,
    );
    const row = result.rows[0];
    ok(res, {
      total: row?.total ?? 0,
      averageRating: row?.avg_rating ? Number(row.avg_rating) : 0,
      fiveStar: row?.five_star ?? 0,
      published: row?.published ?? 0,
    });
  }),
);
