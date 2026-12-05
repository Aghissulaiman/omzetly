import { randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors';
import {
  isBuiltInRole,
  PERMISSION_OPTIONS,
  RESOURCES,
  ROLES,
  getBuiltInRolePermissions,
  type Permission,
} from '../../config/constants';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';

type RoleRow = {
  id: string;
  tenant_id: string;
  key: string;
  name: string;
  description: string | null;
  permissions: unknown;
  is_system: boolean;
  created_at: string;
  updated_at: string;
};

function normalizePermissions(input: unknown): string[] {
  const raw = Array.isArray(input) ? input : [];
  const allowed = new Set(PERMISSION_OPTIONS.map((p) => p.key));
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    if (!allowed.has(item as Permission)) {
      throw new BadRequestError(`Permission tidak dikenal: ${item}`);
    }
    if (!out.includes(item)) out.push(item);
  }
  return out;
}

function mapRow(row: RoleRow) {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    key: row.key,
    name: row.name,
    description: row.description,
    permissions: normalizePermissions(row.permissions),
    isSystem: row.is_system,
    builtIn: false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listBuiltInRoles() {
  return ROLES.map((role) => ({
    id: `builtin:${role}`,
    tenantId: null,
    key: role,
    name: role,
    description: 'Role bawaan sistem',
    permissions: getBuiltInRolePermissions(role),
    isSystem: true,
    builtIn: true,
    createdAt: null,
    updatedAt: null,
  }));
}

export async function listRoles() {
  const tenantId = requestContext.tenantId();
  const result = await requestContext
    .db()
    .query<RoleRow>(
      `SELECT * FROM ${table('tenant_roles')} WHERE tenant_id = $1 ORDER BY created_at ASC`,
      [tenantId],
    );
  return {
    builtIn: listBuiltInRoles(),
    custom: result.rows.map(mapRow),
  };
}

export async function getRole(id: string) {
  const tenantId = requestContext.tenantId();
  const result = await requestContext
    .db()
    .query<RoleRow>(`SELECT * FROM ${table('tenant_roles')} WHERE tenant_id = $1 AND id = $2 LIMIT 1`, [
      tenantId,
      id,
    ]);
  const row = result.rows[0];
  if (!row) throw new NotFoundError('Role');
  return mapRow(row);
}

export async function createRole(input: {
  key: string;
  name: string;
  description?: string | null;
  permissions: string[];
}) {
  if (isBuiltInRole(input.key)) {
    throw new BadRequestError('Key role ini sudah dipakai oleh role bawaan sistem');
  }
  const tenantId = requestContext.tenantId();
  const permissions = normalizePermissions(input.permissions);
  const id = randomUUID();

  const existing = await requestContext
    .db()
    .query(
      `SELECT 1 FROM ${table('tenant_roles')} WHERE tenant_id = $1 AND key = $2 LIMIT 1`,
      [tenantId, input.key],
    );
  if (existing.rowCount) throw new ConflictError('Key role sudah digunakan');

  const result = await requestContext.db().query<RoleRow>(
    `INSERT INTO ${table('tenant_roles')} (id, tenant_id, key, name, description, permissions, is_system)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, false)
     RETURNING *`,
    [id, tenantId, input.key, input.name, input.description ?? null, JSON.stringify(permissions)],
  );
  return mapRow(result.rows[0]!);
}

export async function updateRole(
  id: string,
  input: { name?: string; description?: string | null; permissions?: string[] },
) {
  const tenantId = requestContext.tenantId();
  const current = await requestContext
    .db()
    .query<RoleRow>(`SELECT * FROM ${table('tenant_roles')} WHERE tenant_id = $1 AND id = $2 LIMIT 1`, [
      tenantId,
      id,
    ]);
  const row = current.rows[0];
  if (!row) throw new NotFoundError('Role');
  if (row.is_system) throw new BadRequestError('Role sistem tidak bisa diubah');

  const permissions =
    input.permissions !== undefined ? normalizePermissions(input.permissions) : normalizePermissions(row.permissions);
  const name = input.name ?? row.name;
  const description = input.description !== undefined ? input.description : row.description;

  const result = await requestContext.db().query<RoleRow>(
    `UPDATE ${table('tenant_roles')}
     SET name = $1, description = $2, permissions = $3::jsonb, updated_at = now()
     WHERE tenant_id = $4 AND id = $5
     RETURNING *`,
    [name, description, JSON.stringify(permissions), tenantId, id],
  );
  return mapRow(result.rows[0]!);
}

export async function deleteRole(id: string) {
  const tenantId = requestContext.tenantId();
  const current = await requestContext
    .db()
    .query<RoleRow>(`SELECT * FROM ${table('tenant_roles')} WHERE tenant_id = $1 AND id = $2 LIMIT 1`, [
      tenantId,
      id,
    ]);
  const row = current.rows[0];
  if (!row) throw new NotFoundError('Role');
  if (row.is_system) throw new BadRequestError('Role sistem tidak bisa dihapus');

  // Prevent deletion when role is still assigned to memberships.
  const used = await requestContext
    .db()
    .query(`SELECT 1 FROM ${table('tenant_memberships')} WHERE tenant_id = $1 AND role = $2 LIMIT 1`, [
      tenantId,
      row.key,
    ]);
  if (used.rowCount) {
    throw new ConflictError('Role masih dipakai oleh member. Pindahkan member terlebih dahulu.');
  }

  await requestContext
    .db()
    .query(`DELETE FROM ${table('tenant_roles')} WHERE tenant_id = $1 AND id = $2`, [tenantId, id]);
  return { id };
}

export function listPermissionOptions() {
  return {
    resources: RESOURCES,
    options: PERMISSION_OPTIONS,
  };
}
