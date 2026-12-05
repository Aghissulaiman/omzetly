import type { RequestHandler } from 'express';
import {
  hasPermission,
  isBuiltInRole,
  permissionAllowed,
  type Action,
  type Resource,
  type Role,
} from '../config/constants';
import { ForbiddenError, UnauthorizedError } from '../common/errors';
import { requestContext } from '../database/context';
import { table } from '../database/pool';

type ReqWithPerms = {
  _rolePermissions?: { role: string; tenantId: string; permissions: string[] } | null;
};

async function loadCustomRolePermissions(role: string, tenantId: string): Promise<string[] | null> {
  const db = requestContext.tryGet()?.db;
  if (!db) return null;
  const result = await db.query<{ permissions: unknown }>(
    `SELECT permissions FROM ${table('tenant_roles')} WHERE tenant_id = $1 AND key = $2 LIMIT 1`,
    [tenantId, role],
  );
  const row = result.rows[0];
  if (!row) return null;
  const raw = row.permissions;
  if (Array.isArray(raw)) return raw.filter((p): p is string => typeof p === 'string');
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === 'string') : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function requirePermission(resource: Resource, action: Action): RequestHandler {
  return async (req, _res, next) => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }

    // Built-in roles use the static permission matrix.
    if (isBuiltInRole(req.user.role)) {
      if (!hasPermission(req.user.role, resource, action)) {
        next(new ForbiddenError(`Missing permission: ${resource}:${action}`));
        return;
      }
      next();
      return;
    }

    try {
      const cache = req as typeof req & ReqWithPerms;
      const tenantId = req.user.tenantId;
      if (
        !cache._rolePermissions ||
        cache._rolePermissions.role !== req.user.role ||
        cache._rolePermissions.tenantId !== tenantId
      ) {
        const permissions = await loadCustomRolePermissions(req.user.role, tenantId);
        cache._rolePermissions = permissions
          ? { role: req.user.role, tenantId, permissions }
          : null;
      }

      const permissions = cache._rolePermissions?.permissions;
      if (!permissions || !permissionAllowed(permissions, resource, action)) {
        next(new ForbiddenError(`Missing permission: ${resource}:${action}`));
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireRoles(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    if (!roles.includes(req.user.role as Role)) {
      next(new ForbiddenError('Your role cannot perform this action'));
      return;
    }
    next();
  };
}
