import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../common/http';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { validate } from '../../middleware/validate';
import { logPlatformAudit } from './platform-audit';

export const settingsRouter = Router();

const platformConfigSchema = z.object({
  platformName: z.string().trim().min(1).max(80),
  supportEmail: z.union([z.string().trim().email().max(200), z.literal('')]),
  defaultTimezone: z.string().trim().min(1).max(80),
  defaultCurrency: z.string().trim().length(3).toUpperCase(),
  maintenanceMode: z.boolean(),
  allowRegistration: z.boolean(),
});

settingsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const db = requestContext.db();
    const result = await db.query<{ value: Record<string, unknown>; updated_at: string }>(
      `SELECT value, updated_at FROM ${table('platform_settings')} WHERE key = 'platform'`,
    );
    const row = result.rows[0];
    ok(res, {
      platform: row?.value ?? null,
      updatedAt: row?.updated_at ?? null,
    });
  }),
);

settingsRouter.put(
  '/platform',
  validate(platformConfigSchema),
  asyncHandler(async (req, res) => {
    if (req.user?.platformRole !== 'superadmin' && req.user?.platformRole !== 'admin') {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Hanya admin platform yang bisa mengubah konfigurasi platform.',
        },
      });
      return;
    }
    const config = req.validated.body as z.infer<typeof platformConfigSchema>;
    const db = requestContext.db();
    await db.query(
      `INSERT INTO ${table('platform_settings')} (key, value, updated_by, updated_at)
       VALUES ('platform', $1::jsonb, $2, now())
       ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [JSON.stringify(config), req.user!.id],
    );
    await logPlatformAudit(req, 'settings.update', 'settings', 'platform', config);
    ok(res, { platform: config });
  }),
);
