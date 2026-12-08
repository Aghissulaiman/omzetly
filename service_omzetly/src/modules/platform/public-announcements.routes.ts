import { Router } from 'express';
import { asyncHandler, ok } from '../../common/http';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';

/** Public, read-only announcements used by tenant apps for in-app banners. */
export const publicAnnouncementsRouter = Router();

publicAnnouncementsRouter.get(
  '/announcements',
  asyncHandler(async (_req, res) => {
    const rows = await requestContext.db().query(
      `SELECT id, title, body, type, audience, starts_at, ends_at
       FROM ${table('announcements')}
       WHERE is_active = true
         AND starts_at <= now()
         AND (ends_at IS NULL OR ends_at >= now())
         AND audience = 'all'
       ORDER BY
         CASE type WHEN 'maintenance' THEN 0 WHEN 'warning' THEN 1 WHEN 'feature' THEN 2 ELSE 3 END,
         created_at DESC`,
    );
    ok(res, rows.rows);
  }),
);
