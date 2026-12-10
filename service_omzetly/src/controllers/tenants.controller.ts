import { writeAudit } from '../common/audit';
import { asyncHandler, ok } from '../common/http';
import { requestContext } from '../database/context';
import { requireById, updateRecord } from '../database/repository';
import { table } from '../database/pool';

export const getCurrent = asyncHandler(async (req, res) => {
  ok(res, await requireById('tenants', req.user!.tenantId, [], false));
});

// Lightweight endpoint for every authenticated member (including cashiers) so
// the shell can render the correct feature tier without tenants:read access.
export const getFeatures = asyncHandler(async (req, res) => {
  const result = await requestContext.db().query<{ plan_tier: string | null }>(
    `SELECT plan_tier FROM ${table('tenants')} WHERE id = $1`,
    [req.user!.tenantId],
  );
  ok(res, {
    planTier: result.rows[0]?.plan_tier === 'advance' ? 'advance' : 'lite',
  });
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
