import { randomUUID } from 'node:crypto';
import { writeAudit } from '../common/audit';
import { asyncHandler, ok } from '../common/http';
import { requestContext } from '../database/context';
import { requireById, updateRecord } from '../database/repository';
import { table } from '../database/pool';
import { hashPassword } from '../modules/auth/auth.service';
import { asStringFeatures, derivePlanTier } from '../common/plan-features';

export const getCurrent = asyncHandler(async (req, res) => {
  ok(res, await requireById('tenants', req.user!.tenantId, [], false));
});

// Lightweight endpoint for every authenticated member (including cashiers) so
// the shell can render the correct feature tier without tenants:read access.
export const getFeatures = asyncHandler(async (req, res) => {
  const db = requestContext.db();
  const result = await db.query<{ plan_tier: string | null; features: unknown }>(
    `SELECT t.plan_tier, p.features
     FROM ${table('tenants')} t
     LEFT JOIN ${table('subscriptions')} s
       ON s.tenant_id = t.id
      AND s.status IN ('active', 'trialing')
      AND (s.current_period_end IS NULL OR s.current_period_end > now())
     LEFT JOIN ${table('plans')} p ON p.id = s.plan_id
     WHERE t.id = $1`,
    [req.user!.tenantId],
  );
  const row = result.rows[0];
  const features = asStringFeatures(row?.features);
  const storedTier = row?.plan_tier === 'advance' ? 'advance' : 'lite';
  // Paket yang punya daftar fitur mengikuti fiturnya; paket lama tanpa daftar
  // fitur tetap memakai tier yang tersimpan.
  const planTier = features.length > 0 ? derivePlanTier(features, storedTier) : storedTier;
  ok(res, { planTier, features });
});

export const updateCurrent = asyncHandler(async (req, res) => {
  const body = req.validated.body as Record<string, unknown>;
  const mapping: Record<string, string> = {
    name: 'name',
    legalName: 'legal_name',
    businessType: 'business_type',
    timezone: 'timezone',
    currency: 'currency',
    planTier: 'plan_tier',
  };
  const data: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(mapping)) {
    if (body[key] !== undefined) data[column] = body[key];
  }
  const before = await requireById('tenants', req.user!.tenantId, [], false);
  const row = await updateRecord('tenants', req.user!.tenantId, data, false);
  await writeAudit({
    action: 'update',
    entityTable: 'tenants',
    entityId: req.user!.tenantId,
    oldValues: before,
    newValues: row,
  });
  ok(res, row);
});

export const listMembers = asyncHandler(async (req, res) => {
  const result = await requestContext.db().query(
    `SELECT m.id, m.user_id, m.role, m.status, m.joined_at, u.email, u.display_name
     FROM ${table('tenant_memberships')} m
     JOIN ${table('users')} u ON u.id = m.user_id
     WHERE m.tenant_id = $1
     ORDER BY m.created_at DESC`,
    [req.user!.tenantId],
  );
  ok(res, result.rows);
});

export const createMember = asyncHandler(async (req, res) => {
  const body = req.validated.body as { displayName: string; email: string; password: string; role: string };
  const tenantId = req.user!.tenantId;
  const email = body.email.trim().toLowerCase();
  const role = body.role.trim().toLowerCase();

  const builtIn = ['owner', 'admin', 'manager', 'cashier', 'inventory', 'kitchen', 'viewer'];
  if (!builtIn.includes(role)) {
    const roleRow = await requestContext.db().query(
      `SELECT 1 FROM ${table('tenant_roles')} WHERE tenant_id = $1 AND key = $2 LIMIT 1`,
      [tenantId, role],
    );
    if (!roleRow.rowCount) {
      res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: `Role '${role}' tidak ditemukan.` } });
      return;
    }
  }


  const existingUser = await requestContext.db().query<{ id: string }>(
    `SELECT id FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
    [email],
  );

  let userId = existingUser.rows[0]?.id ?? null;
  let createdUser = false;

  if (!userId) {
    userId = randomUUID();
    const passwordHash = await hashPassword(body.password);
    await requestContext.db().query(
      `INSERT INTO ${table('users')} (id, email, display_name, password_hash, email_verified_at)
       VALUES ($1, $2, $3, $4, now())`,
      [userId, email, body.displayName, passwordHash],
    );
    createdUser = true;
  } else {
    const existingMember = await requestContext.db().query(
      `SELECT 1 FROM ${table('tenant_memberships')} WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
      [tenantId, userId],
    );
    if (existingMember.rowCount) {
      res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'User dengan email ini sudah menjadi anggota tenant.' } });
      return;
    }
  }

  const membershipId = randomUUID();
  await requestContext.db().query(
    `INSERT INTO ${table('tenant_memberships')} (id, tenant_id, user_id, role, status, invited_by, joined_at)
     VALUES ($1, $2, $3, $4, 'active', $5, now())`,
    [membershipId, tenantId, userId, role, req.user!.id],
  );

  const row = await requestContext.db().query(
    `SELECT m.id, m.user_id, m.role, m.status, m.joined_at, u.email, u.display_name
     FROM ${table('tenant_memberships')} m
     JOIN ${table('users')} u ON u.id = m.user_id
     WHERE m.id = $1`,
    [membershipId],
  );

  ok(res, { ...(row.rows[0] as Record<string, unknown>), created_user: createdUser }, undefined, 201);
});
