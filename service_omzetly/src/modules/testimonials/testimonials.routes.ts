import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../common/http';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';

export const testimonialsRouter = Router();

testimonialsRouter.use(authenticate);

const upsertSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().nullable(),
});

testimonialsRouter.get(
  '/me',
  asyncHandler(async (_req, res) => {
    const db = requestContext.db();
    const tenantId = requestContext.tenantId();
    const userId = requestContext.user()!.id;
    const result = await db.query(
      `SELECT id, tenant_id, user_id, rating, comment, is_published, created_at, updated_at
       FROM ${table('testimonials')}
       WHERE user_id = $1 AND tenant_id = $2
       LIMIT 1`,
      [userId, tenantId],
    );
    ok(res, result.rows[0] ?? null);
  }),
);

testimonialsRouter.post(
  '/',
  validate(upsertSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as { rating: number; comment?: string | null };
    const db = requestContext.db();
    const tenantId = requestContext.tenantId();
    const userId = requestContext.user()!.id;

    const existing = await db.query<{ id: string }>(
      `SELECT id FROM ${table('testimonials')} WHERE user_id = $1 LIMIT 1`,
      [userId],
    );
    if (existing.rows[0]) {
      res.status(409).json({
        success: false,
        error: { code: 'CONFLICT', message: 'Anda sudah pernah memberikan ulasan. Satu akun hanya bisa memberi ulasan satu kali.' },
      });
      return;
    }

    const inserted = await db.query(
      `INSERT INTO ${table('testimonials')} (tenant_id, user_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       RETURNING id, tenant_id, user_id, rating, comment, is_published, created_at, updated_at`,
      [tenantId, userId, body.rating, body.comment?.trim() || null],
    );

    ok(res, inserted.rows[0], undefined, 201);
  }),
);
