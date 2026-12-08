import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../common/http';
import { uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { validate } from '../../middleware/validate';
import { logPlatformAudit } from './platform-audit';

export const announcementsRouter = Router();

announcementsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const rows = await requestContext.db().query(
      `SELECT a.*, u.display_name AS created_by_name
       FROM ${table('announcements')} a
       LEFT JOIN ${table('users')} u ON u.id = a.created_by
       ORDER BY a.created_at DESC`,
    );
    ok(res, rows.rows);
  }),
);

const announcementSchema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(3).max(2000),
  type: z.enum(['info', 'maintenance', 'feature', 'warning']).default('info'),
  audience: z.enum(['all', 'free', 'pro', 'enterprise']).default('all'),
  isActive: z.boolean().default(true),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().nullable().optional(),
});

announcementsRouter.post(
  '/',
  validate(announcementSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof announcementSchema>;
    const result = await requestContext.db().query(
      `INSERT INTO ${table('announcements')}
         (title, body, type, audience, is_active, starts_at, ends_at, created_by)
       VALUES ($1, $2, $3, $4, $5, coalesce($6, now()), $7, $8)
       RETURNING *`,
      [
        body.title,
        body.body,
        body.type,
        body.audience,
        body.isActive,
        body.startsAt ?? null,
        body.endsAt ?? null,
        req.user!.id,
      ],
    );
    await logPlatformAudit(req, 'announcement.create', 'announcement', result.rows[0].id, {
      type: body.type,
      audience: body.audience,
    });
    ok(res, result.rows[0], undefined, 201);
  }),
);

const announcementUpdateSchema = announcementSchema.partial();

announcementsRouter.patch(
  '/:id',
  validate(z.object({ id: uuid }), 'params'),
  validate(announcementUpdateSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const body = req.validated.body as z.infer<typeof announcementUpdateSchema>;
    const mapping: Record<string, string> = {
      title: 'title',
      body: 'body',
      type: 'type',
      audience: 'audience',
      isActive: 'is_active',
      startsAt: 'starts_at',
      endsAt: 'ends_at',
    };
    const params: unknown[] = [id];
    const sets: string[] = [];
    for (const [key, column] of Object.entries(mapping)) {
      const value = (body as Record<string, unknown>)[key];
      if (value !== undefined) {
        params.push(value);
        sets.push(`${column} = $${params.length}`);
      }
    }
    if (!sets.length) {
      res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'No changes supplied' } });
      return;
    }
    const result = await requestContext
      .db()
      .query(`UPDATE ${table('announcements')} SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
    if (!result.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Announcement not found' } });
      return;
    }
    await logPlatformAudit(req, 'announcement.update', 'announcement', id, body);
    ok(res, result.rows[0]);
  }),
);

announcementsRouter.delete(
  '/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const result = await requestContext.db().query(
      `DELETE FROM ${table('announcements')} WHERE id = $1 RETURNING id, title`,
      [id],
    );
    if (!result.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Announcement not found' } });
      return;
    }
    await logPlatformAudit(req, 'announcement.delete', 'announcement', id, {
      title: result.rows[0].title,
    });
    ok(res, { id });
  }),
);
