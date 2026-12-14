import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../common/http';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { validate } from '../../middleware/validate';
import { logPlatformAudit } from './platform-audit';

export const rolesRouter = Router();

const PLATFORM_ROLES = ['superadmin', 'admin', 'support', 'finance'] as const;
type PlatformRole = (typeof PLATFORM_ROLES)[number];

const roleSchema = z.enum(PLATFORM_ROLES);
const promoteSchema = z.object({
  email: z.string().trim().email().max(160),
  role: roleSchema.default('admin'),
});

function isSuperadmin(req: Request): boolean {
  return req.user?.platformRole === 'superadmin';
}

function rejectNonSuperadmin(req: Request, res: Response): boolean {
  if (isSuperadmin(req)) return false;
  res.status(403).json({
    success: false,
    error: { code: 'FORBIDDEN', message: 'Hanya superadmin yang bisa mengubah peran admin platform.' },
  });
  return true;
}

async function countSuperadmins(excludeUserId?: string): Promise<number> {
  const params: unknown[] = [];
  let clause = '';
  if (excludeUserId) {
    params.push(excludeUserId);
    clause = 'WHERE user_id <> $1';
  }
  const rows = await requestContext
    .db()
    .query<{ count: number }>(
      `SELECT count(*)::int AS count FROM ${table('platform_admins')} ${clause} ${clause ? 'AND' : 'WHERE'} role = 'superadmin'`,
      params,
    );
  return rows.rows[0]?.count ?? 0;
}

rolesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const rows = await requestContext.db().query(
      `SELECT u.id AS user_id, u.email, u.display_name, u.status, u.last_login_at, u.created_at,
              pa.role, pa.created_at AS admin_since
       FROM ${table('platform_admins')} pa
       JOIN ${table('users')} u ON u.id = pa.user_id
       ORDER BY pa.created_at ASC`,
    );
    ok(res, { admins: rows.rows, roles: PLATFORM_ROLES });
  }),
);

rolesRouter.post(
  '/',
  validate(promoteSchema),
  asyncHandler(async (req, res) => {
    if (rejectNonSuperadmin(req, res)) return;
    const { email, role } = req.validated.body as z.infer<typeof promoteSchema>;
    const db = requestContext.db();
    const user = await db.query<{ id: string; email: string; display_name: string | null }>(
      `SELECT id, email, display_name FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
      [email],
    );
    const target = user.rows[0];
    if (!target) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'User dengan email tersebut tidak ditemukan.' },
      });
      return;
    }
    await db.query(
      `INSERT INTO ${table('platform_admins')} (user_id, role)
       VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role`,
      [target.id, role],
    );
    await logPlatformAudit(req, 'role.grant', 'platform_admin', target.id, { email: target.email, role });
    ok(res, { userId: target.id, email: target.email, displayName: target.display_name, role });
  }),
);

rolesRouter.patch(
  '/:userId',
  validate(z.object({ userId: z.string().uuid() }), 'params'),
  validate(z.object({ role: roleSchema })),
  asyncHandler(async (req, res) => {
    if (rejectNonSuperadmin(req, res)) return;
    const { userId } = req.validated.params as { userId: string };
    const { role } = req.validated.body as { role: PlatformRole };
    const db = requestContext.db();
    const existing = await db.query<{ role: string }>(
      `SELECT role FROM ${table('platform_admins')} WHERE user_id = $1`,
      [userId],
    );
    const current = existing.rows[0];
    if (!current) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Akun admin platform tidak ditemukan.' },
      });
      return;
    }
    if (userId === req.user!.id && current.role !== role) {
      res.status(400).json({
        success: false,
        error: { code: 'BAD_REQUEST', message: 'Tidak bisa mengubah peran akun sendiri.' },
      });
      return;
    }
    if (current.role === 'superadmin' && role !== 'superadmin') {
      const remaining = await countSuperadmins(userId);
      if (remaining < 1) {
        res.status(400).json({
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Minimal harus ada satu superadmin aktif.' },
        });
        return;
      }
    }
    const result = await db.query(
      `UPDATE ${table('platform_admins')} SET role = $2 WHERE user_id = $1
       RETURNING user_id, role`,
      [userId, role],
    );
    await logPlatformAudit(req, 'role.update', 'platform_admin', userId, {
      from: current.role,
      to: role,
    });
    ok(res, result.rows[0]);
  }),
);

rolesRouter.delete(
  '/:userId',
  validate(z.object({ userId: z.string().uuid() }), 'params'),
  asyncHandler(async (req, res) => {
    if (rejectNonSuperadmin(req, res)) return;
    const { userId } = req.validated.params as { userId: string };
    if (userId === req.user!.id) {
      res.status(400).json({
        success: false,
        error: { code: 'BAD_REQUEST', message: 'Tidak bisa menghapus akses admin akun sendiri.' },
      });
      return;
    }
    const existing = await requestContext
      .db()
      .query<{ role: string }>(`SELECT role FROM ${table('platform_admins')} WHERE user_id = $1`, [
        userId,
      ]);
    const current = existing.rows[0];
    if (!current) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Akun admin platform tidak ditemukan.' },
      });
      return;
    }
    if (current.role === 'superadmin') {
      const remaining = await countSuperadmins(userId);
      if (remaining < 1) {
        res.status(400).json({
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Minimal harus ada satu superadmin aktif.' },
        });
        return;
      }
    }
    await requestContext
      .db()
      .query(`DELETE FROM ${table('platform_admins')} WHERE user_id = $1`, [userId]);
    await logPlatformAudit(req, 'role.revoke', 'platform_admin', userId, { role: current.role });
    ok(res, { userId });
  }),
);
