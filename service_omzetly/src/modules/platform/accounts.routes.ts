import { randomInt } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, paginationMeta } from '../../common/http';
import { logger } from '../../common/logger';
import { paginationQuery, uuid } from '../../common/schema';
import { env } from '../../config/env';
import { requestContext } from '../../database/context';
import { quoteIdentifier, table } from '../../database/pool';
import { validate } from '../../middleware/validate';
import { hashPassword, impersonate } from '../auth/auth.service';
import { logPlatformAudit } from './platform-audit';

export const accountsRouter = Router();

const userListSchema = paginationQuery.extend({
  status: z.enum(['active', 'invited', 'disabled']).optional(),
});

accountsRouter.get(
  '/users',
  validate(userListSchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as z.infer<typeof userListSchema>;
    const params: unknown[] = [];
    const clauses: string[] = [];

    if (query.status) {
      params.push(query.status);
      clauses.push(`u.status = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      clauses.push(
        `(u.email ILIKE $${params.length} OR u.display_name ILIKE $${params.length} OR EXISTS (
           SELECT 1 FROM ${table('tenant_memberships')} sm
           JOIN ${table('tenants')} st ON st.id = sm.tenant_id
           WHERE sm.user_id = u.id AND st.name ILIKE $${params.length}
         ))`,
      );
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;
    const db = requestContext.db();

    const total = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM ${table('users')} u ${where}`,
      params,
    );

    const rows = await db.query(
      `SELECT
         u.id, u.email, u.display_name, u.status, u.last_login_at, u.created_at,
         (SELECT count(*)::int FROM ${table('tenant_memberships')} m
          WHERE m.user_id = u.id AND m.status = 'active') AS tenant_count,
         coalesce((
           SELECT json_agg(json_build_object(
             'tenantId', m.tenant_id,
             'tenantName', t.name,
             'role', m.role,
             'status', m.status
           ) ORDER BY m.created_at)
           FROM ${table('tenant_memberships')} m
           JOIN ${table('tenants')} t ON t.id = m.tenant_id
           WHERE m.user_id = u.id
         ), '[]'::json) AS memberships,
         (SELECT p.code FROM ${table('subscriptions')} s
          JOIN ${table('plans')} p ON p.id = s.plan_id
          WHERE s.tenant_id = (
            SELECT m2.tenant_id FROM ${table('tenant_memberships')} m2
            WHERE m2.user_id = u.id AND m2.status = 'active'
            ORDER BY m2.created_at LIMIT 1
          ) LIMIT 1) AS plan_code,
         (SELECT count(*)::int FROM ${table('support_tickets')} tk
          WHERE tk.user_id = u.id AND tk.status IN ('open', 'in_progress')) AS open_tickets,
         EXISTS (SELECT 1 FROM ${table('platform_admins')} pa WHERE pa.user_id = u.id) AS is_platform_admin
       FROM ${table('users')} u
       ${where}
       ORDER BY u.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );

    ok(res, rows.rows, paginationMeta(total.rows[0]!.count, query.page, query.limit));
  }),
);

accountsRouter.get(
  '/users/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const db = requestContext.db();
    const user = await db.query(
      `SELECT u.id, u.email, u.display_name, u.status, u.last_login_at, u.created_at,
          EXISTS (SELECT 1 FROM ${table('platform_admins')} pa WHERE pa.user_id = u.id) AS is_platform_admin,
          (SELECT pa.role FROM ${table('platform_admins')} pa WHERE pa.user_id = u.id LIMIT 1) AS platform_role
        FROM ${table('users')} u WHERE u.id = $1`,
      [id],
    );
    if (!user.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }

    const memberships = await db.query(
      `SELECT m.tenant_id, t.name AS tenant_name, t.status AS tenant_status,
         m.role, m.status, m.joined_at, m.created_at
       FROM ${table('tenant_memberships')} m
       JOIN ${table('tenants')} t ON t.id = m.tenant_id
       WHERE m.user_id = $1
       ORDER BY m.created_at DESC`,
      [id],
    );
    const logins = await db.query(
      `SELECT id, tenant_id, context, occurred_at, ip_address
       FROM ${table('user_login_events')}
       WHERE user_id = $1
       ORDER BY occurred_at DESC
       LIMIT 20`,
      [id],
    );
    const tickets = await db.query(
      `SELECT id, subject, category, status, priority, created_at, updated_at
       FROM ${table('support_tickets')}
       WHERE user_id = $1
       ORDER BY updated_at DESC
       LIMIT 10`,
      [id],
    );

    ok(res, {
      ...user.rows[0],
      memberships: memberships.rows,
      loginEvents: logins.rows,
      tickets: tickets.rows,
    });
  }),
);

const userStatusSchema = z.object({ status: z.enum(['active', 'disabled']) });

accountsRouter.patch(
  '/users/:id/status',
  validate(z.object({ id: uuid }), 'params'),
  validate(userStatusSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const { status } = req.validated.body as z.infer<typeof userStatusSchema>;
    if (id === req.user!.id && status === 'disabled') {
      res.status(400).json({
        success: false,
        error: { code: 'BAD_REQUEST', message: 'Tidak bisa menonaktifkan akun sendiri' },
      });
      return;
    }

    const db = requestContext.db();
    const result = await db.query(
      `UPDATE ${table('users')} SET status = $2 WHERE id = $1 RETURNING id, email, display_name, status`,
      [id, status],
    );
    if (!result.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }
    if (status === 'disabled') {
      await db.query(
        `UPDATE ${table('auth_refresh_tokens')} SET revoked_at = now()
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [id],
      );
    }
    await logPlatformAudit(req, `user.${status === 'disabled' ? 'disable' : 'enable'}`, 'user', id, {
      email: result.rows[0].email,
    });
    ok(res, result.rows[0]);
  }),
);

async function deleteSupabaseUserByEmail(email: string): Promise<void> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return;
  const headers = {
    Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
    apikey: env.SUPABASE_SECRET_KEY,
  };
  const list = await fetch(
    `${env.SUPABASE_URL}/auth/v1/admin/users?per_page=1000`,
    { headers, signal: AbortSignal.timeout(8_000) },
  ).catch(() => null);
  if (!list?.ok) {
    logger.warn({ status: list?.status }, 'Gagal mencari user Supabase saat hapus akun');
    return;
  }
  const payload = (await list.json().catch(() => ({ users: [] }))) as {
    users?: Array<{ id: string; email?: string }>;
  };
  const target = payload.users?.find(
    (candidate) => candidate.email?.toLowerCase() === email.toLowerCase(),
  );
  if (!target) return;
  const removed = await fetch(
    `${env.SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(target.id)}`,
    { method: 'DELETE', headers, signal: AbortSignal.timeout(8_000) },
  ).catch(() => null);
  if (!removed?.ok) {
    logger.warn({ status: removed?.status }, 'Gagal menghapus user Supabase saat hapus akun');
  }
}

accountsRouter.delete(
  '/users/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    if (id === req.user!.id) {
      res.status(400).json({
        success: false,
        error: { code: 'BAD_REQUEST', message: 'Tidak bisa menghapus akun sendiri.' },
      });
      return;
    }

    const db = requestContext.db();
    const targetResult = await db.query<{ email: string; platform_role: string | null }>(
      `SELECT u.email, pa.role AS platform_role
       FROM ${table('users')} u
       LEFT JOIN ${table('platform_admins')} pa ON pa.user_id = u.id
       WHERE u.id = $1`,
      [id],
    );
    const target = targetResult.rows[0];
    if (!target) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User tidak ditemukan.' } });
      return;
    }
    if (target.platform_role === 'superadmin') {
      const remaining = await db.query<{ count: number }>(
        `SELECT count(*)::int AS count FROM ${table('platform_admins')}
         WHERE role = 'superadmin' AND user_id <> $1`,
        [id],
      );
      if ((remaining.rows[0]?.count ?? 0) < 1) {
        res.status(400).json({
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Minimal harus ada satu superadmin aktif.' },
        });
        return;
      }
    }

    const references = await db.query<{ table_name: string; column_name: string }>(
      `SELECT kcu.table_name, kcu.column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON kcu.constraint_name = tc.constraint_name AND kcu.constraint_schema = tc.constraint_schema
       JOIN information_schema.referential_constraints rc
         ON rc.constraint_name = tc.constraint_name AND rc.constraint_schema = tc.constraint_schema
       JOIN information_schema.key_column_usage pk
         ON pk.constraint_name = rc.unique_constraint_name AND pk.constraint_schema = rc.unique_constraint_schema
       JOIN information_schema.columns c
         ON c.table_schema = kcu.table_schema AND c.table_name = kcu.table_name AND c.column_name = kcu.column_name
       WHERE tc.constraint_type = 'FOREIGN KEY'
         AND tc.table_schema = 'app' AND pk.table_name = 'users'
         AND c.is_nullable = 'YES' AND rc.delete_rule = 'NO ACTION'`,
    );
    for (const reference of references.rows) {
      await db.query(
        `UPDATE ${table(reference.table_name)}
         SET ${quoteIdentifier(reference.column_name)} = NULL
         WHERE ${quoteIdentifier(reference.column_name)} = $1`,
        [id],
      );
    }
    await db.query(`DELETE FROM ${table('auth_refresh_tokens')} WHERE user_id = $1`, [id]);
    await db.query(`DELETE FROM ${table('tenant_memberships')} WHERE user_id = $1`, [id]);
    const deleted = await db.query<{ id: string; email: string }>(
      `DELETE FROM ${table('users')} WHERE id = $1 RETURNING id, email`,
      [id],
    );

    const deletedUser = deleted.rows[0];
    if (!deletedUser) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User tidak ditemukan.' } });
      return;
    }

    await deleteSupabaseUserByEmail(target.email);
    await logPlatformAudit(req, 'user.delete', 'user', id, {
      email: deletedUser.email,
    });
    ok(res, { userId: id, email: deletedUser.email });
  }),
);

const passwordChars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#';

accountsRouter.post(
  '/users/:id/reset-password',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const db = requestContext.db();
    const user = await db.query<{ email: string }>(
      `SELECT email FROM ${table('users')} WHERE id = $1`,
      [id],
    );
    if (!user.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }

    const temporaryPassword =
      'Omz-' +
      Array.from({ length: 10 }, () => passwordChars[randomInt(passwordChars.length)]).join('');
    const hash = await hashPassword(temporaryPassword);
    await db.query(
      `UPDATE ${table('users')} SET password_hash = $2, status = 'active' WHERE id = $1`,
      [id, hash],
    );
    await db.query(
      `UPDATE ${table('auth_refresh_tokens')} SET revoked_at = now()
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [id],
    );
    await logPlatformAudit(req, 'user.reset_password', 'user', id, { email: user.rows[0].email });
    ok(res, { temporaryPassword, email: user.rows[0].email });
  }),
);

const impersonateSchema = z.object({ tenantId: uuid.optional() });

accountsRouter.post(
  '/users/:id/impersonate',
  validate(z.object({ id: uuid }), 'params'),
  validate(impersonateSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const { tenantId } = req.validated.body as z.infer<typeof impersonateSchema>;
    const session = await impersonate(id, tenantId);
    await logPlatformAudit(req, 'user.impersonate', 'user', id, {
      tenantId: session.user.tenantId,
      email: session.user.email,
    });
    ok(res, session);
  }),
);

const tenantListSchema = paginationQuery.extend({
  status: z.enum(['active', 'suspended', 'closed']).optional(),
});

accountsRouter.get(
  '/tenants',
  validate(tenantListSchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as z.infer<typeof tenantListSchema>;
    const params: unknown[] = [];
    const clauses: string[] = [];

    if (query.status) {
      params.push(query.status);
      clauses.push(`t.status = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      clauses.push(`(t.name ILIKE $${params.length} OR t.legal_name ILIKE $${params.length})`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;
    const db = requestContext.db();

    const total = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM ${table('tenants')} t ${where}`,
      params,
    );

    const rows = await db.query(
      `SELECT
         t.id, t.name, t.legal_name, t.business_type, t.status, t.created_at,
         (SELECT count(*)::int FROM ${table('tenant_memberships')} m
          WHERE m.tenant_id = t.id AND m.status = 'active') AS member_count,
         (SELECT count(*)::int FROM ${table('branches')} b
          WHERE b.tenant_id = t.id) AS branch_count,
         o.email AS owner_email, o.display_name AS owner_name,
         (SELECT p.code FROM ${table('subscriptions')} s
          JOIN ${table('plans')} p ON p.id = s.plan_id
          WHERE s.tenant_id = t.id LIMIT 1) AS plan_code,
         (SELECT p.name FROM ${table('subscriptions')} s
          JOIN ${table('plans')} p ON p.id = s.plan_id
          WHERE s.tenant_id = t.id LIMIT 1) AS plan_name,
         (SELECT coalesce(sum(sa.total_amount), 0)::float8 FROM ${table('sales')} sa
          WHERE sa.tenant_id = t.id AND sa.status = 'completed') AS gmv,
         (SELECT count(*)::int FROM ${table('support_tickets')} tk
          WHERE tk.tenant_id = t.id AND tk.status IN ('open', 'in_progress')) AS open_tickets
       FROM ${table('tenants')} t
       LEFT JOIN LATERAL (
         SELECT u.email, u.display_name
         FROM ${table('tenant_memberships')} m
         JOIN ${table('users')} u ON u.id = m.user_id
         WHERE m.tenant_id = t.id AND m.role = 'owner'
         ORDER BY m.created_at LIMIT 1
       ) o ON true
       ${where}
       ORDER BY t.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );

    ok(res, rows.rows, paginationMeta(total.rows[0]!.count, query.page, query.limit));
  }),
);

accountsRouter.get(
  '/tenants/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const db = requestContext.db();
    const tenant = await db.query(
      `SELECT t.*,
         (SELECT p.code FROM ${table('subscriptions')} s JOIN ${table('plans')} p ON p.id = s.plan_id WHERE s.tenant_id = t.id LIMIT 1) AS plan_code,
         (SELECT p.name FROM ${table('subscriptions')} s JOIN ${table('plans')} p ON p.id = s.plan_id WHERE s.tenant_id = t.id LIMIT 1) AS plan_name,
         (SELECT coalesce(sum(sa.total_amount), 0)::float8 FROM ${table('sales')} sa WHERE sa.tenant_id = t.id AND sa.status = 'completed') AS gmv
       FROM ${table('tenants')} t WHERE t.id = $1`,
      [id],
    );
    if (!tenant.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tenant not found' } });
      return;
    }
    const members = await db.query(
      `SELECT u.id, u.email, u.display_name, u.status, m.role, m.status AS membership_status
       FROM ${table('tenant_memberships')} m
       JOIN ${table('users')} u ON u.id = m.user_id
       WHERE m.tenant_id = $1
       ORDER BY m.created_at`,
      [id],
    );
    const invoices = await db.query(
      `SELECT id, number, amount::float8, status, issued_at, paid_at
       FROM ${table('invoices')} WHERE tenant_id = $1
       ORDER BY issued_at DESC LIMIT 10`,
      [id],
    );
    ok(res, { ...tenant.rows[0], members: members.rows, invoices: invoices.rows });
  }),
);

const tenantStatusSchema = z.object({ status: z.enum(['active', 'suspended', 'closed']) });

accountsRouter.patch(
  '/tenants/:id/status',
  validate(z.object({ id: uuid }), 'params'),
  validate(tenantStatusSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const { status } = req.validated.body as z.infer<typeof tenantStatusSchema>;
    const db = requestContext.db();
    const result = await db.query(
      `UPDATE ${table('tenants')} SET status = $2 WHERE id = $1 RETURNING id, name, status`,
      [id, status],
    );
    if (!result.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tenant not found' } });
      return;
    }
    await logPlatformAudit(req, `tenant.${status === 'suspended' ? 'suspend' : status === 'closed' ? 'close' : 'activate'}`, 'tenant', id, {
      name: result.rows[0].name,
    });
    ok(res, result.rows[0]);
  }),
);
