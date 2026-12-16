import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../common/http';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { apiLimiter } from '../../middleware/rate-limit';
import { input, validate } from '../../middleware/validate';

export const publicTestimonialsRouter = Router();

publicTestimonialsRouter.use(apiLimiter);

const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(12),
});

publicTestimonialsRouter.get(
  '/testimonials',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    const { limit } = input(req, listSchema, 'query');
    const result = await requestContext.db().query(
      `SELECT t.id, t.rating, t.comment AS quote, u.display_name AS name, t.created_at
       FROM ${table('testimonials')} t
       JOIN ${table('users')} u ON u.id = t.user_id
       WHERE t.is_published = true
         AND t.rating = 5
         AND t.comment IS NOT NULL
         AND btrim(t.comment) <> ''
       ORDER BY t.created_at DESC
       LIMIT $1`,
      [limit],
    );

    const rows = result.rows.map((row) => ({
      id: row.id,
      rating: Number(row.rating),
      quote: typeof row.quote === 'string' ? row.quote : '',
      name: typeof row.name === 'string' && row.name.trim() ? row.name.trim() : 'Pelanggan Omzetly',
      created_at: row.created_at,
    }));

    ok(res, rows);
  }),
);
