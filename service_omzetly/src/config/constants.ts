/**
 * Domain constants shared across modules.
 * Role names mirror the `tenant_memberships.role` CHECK constraint.
 */

export const ROLES = ['owner', 'admin', 'manager', 'cashier', 'inventory_staff', 'viewer'] as const;

export type Role = (typeof ROLES)[number];

export const RESOURCES = [
  'tenants',
  'members',
  'roles',
  'branches',
  'units',
  'products',
  'ingredients',
  'recipes',
  'locations',
  'suppliers',
  'purchases',
  'sales',
  'expenses',
  'waste',
  'inventory',
  'reports',
  'forecasts',
  'recommendations',
  'traceability',
  'audit',
  'orders',
  'reservations',
  'chat',
  'printers',
] as const;

export type Resource = (typeof RESOURCES)[number];
export type Action = 'read' | 'write' | 'delete';

const ALL = new Set<Permission>(['*:read', '*:write', '*:delete']);

export type Permission = `${Resource | '*'}:${Action}`;

/** Minimal privilege matrix: owner/admin are full, others are scoped by job function. */
const ROLE_PERMISSIONS: Record<Role, Set<Permission>> = {
  owner: new Set(ALL),
  admin: new Set(ALL),
  manager: new Set<Permission>([
    'branches:read',
    'units:read',
    'products:read',
    'products:write',
    'ingredients:read',
    'ingredients:write',
    'recipes:read',
    'recipes:write',
    'locations:read',
    'suppliers:read',
    'suppliers:write',
    'purchases:read',
    'purchases:write',
    'sales:read',
    'sales:write',
    'sales:delete',
    'orders:read',
    'orders:write',
    'reservations:read',
    'reservations:write',
    'chat:read',
    'chat:write',
    'printers:read',
    'printers:write',
    'expenses:read',
    'expenses:write',
    'waste:read',
    'waste:write',
    'inventory:read',
    'reports:read',
    'forecasts:read',
    'forecasts:write',
    'recommendations:read',
    'recommendations:write',
    'traceability:read',
    'traceability:write',
  ]),
  cashier: new Set<Permission>([
    'branches:read',
    'products:read',
    'ingredients:read',
    'inventory:read',
    'sales:read',
    'sales:write',
    'orders:read',
    'orders:write',
    'reservations:read',
    'reservations:write',
    'chat:read',
    'chat:write',
    'printers:read',
    'printers:write',
    'reports:read',
    'traceability:read',
  ]),
  inventory_staff: new Set<Permission>([
    'products:read',
    'ingredients:read',
    'ingredients:write',
    'recipes:read',
    'locations:read',
    'suppliers:read',
    'purchases:read',
    'purchases:write',
    'sales:read',
    'orders:read',
    'reservations:read',
    'chat:read',
    'printers:read',
    'waste:read',
    'waste:write',
    'inventory:read',
    'inventory:write',
    'traceability:read',
    'traceability:write',
  ]),
  viewer: new Set<Permission>(RESOURCES.map((resource) => `${resource}:read` as Permission)),
};

export function hasPermission(role: string, resource: Resource, action: Action): boolean {
  const permissions = (ROLE_PERMISSIONS as Record<string, Set<Permission> | undefined>)[role];
  if (!permissions) return false;
  return permissions.has(`${resource}:${action}`) || permissions.has(`*:${action}`);
}

export function isBuiltInRole(role: string): role is Role {
  return (ROLES as readonly string[]).includes(role);
}

export function getBuiltInRolePermissions(role: Role): Permission[] {
  return [...(ROLE_PERMISSIONS[role] ?? new Set<Permission>())];
}

export function permissionAllowed(permissions: Iterable<string>, resource: Resource, action: Action): boolean {
  const set = permissions instanceof Set ? permissions : new Set(permissions);
  return set.has(`${resource}:${action}`) || set.has(`*:${action}`) || set.has('*:*');
}

export const PERMISSION_OPTIONS = RESOURCES.flatMap((resource) =>
  (['read', 'write', 'delete'] as const).map((action) => ({
    resource,
    action,
    key: `${resource}:${action}` as Permission,
  })),
);

export const MOVEMENT_TYPES = [
  'opening',
  'purchase_receipt',
  'sale_consumption',
  'waste',
  'adjustment_in',
  'adjustment_out',
  'return_in',
  'transfer_in',
  'transfer_out',
] as const;

export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'card', 'e_wallet', 'other'] as const;
export const SALE_CHANNELS = ['in_store', 'online', 'manual', 'other'] as const;
export const RECOMMENDATION_TYPES = [
  'purchase_quantity',
  'production_quantity',
  'low_stock',
  'waste_risk',
  'sales_decline',
  'profit_anomaly',
] as const;
