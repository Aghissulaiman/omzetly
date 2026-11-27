import { describe, expect, it } from 'vitest';
import { RESOURCES, ROLES, hasPermission, type Resource, type Role } from '../src/config/constants';

describe('RBAC permission matrix', () => {
  it('gives owner and admin every action on every resource', () => {
    for (const role of ['owner', 'admin'] as Role[]) {
      for (const resource of RESOURCES) {
        for (const action of ['read', 'write', 'delete'] as const) {
          expect(hasPermission(role, resource, action)).toBe(true);
        }
      }
    }
  });

  it('keeps viewer strictly read-only', () => {
    for (const resource of RESOURCES) {
      expect(hasPermission('viewer', resource, 'read')).toBe(true);
      expect(hasPermission('viewer', resource, 'write')).toBe(false);
      expect(hasPermission('viewer', resource, 'delete')).toBe(false);
    }
  });

  it('lets cashiers sell but not change master data or void sales', () => {
    expect(hasPermission('cashier', 'sales', 'write')).toBe(true);
    expect(hasPermission('cashier', 'sales', 'delete')).toBe(false);
    expect(hasPermission('cashier', 'products', 'write')).toBe(false);
    expect(hasPermission('cashier', 'reports', 'read')).toBe(true);
    expect(hasPermission('cashier', 'audit', 'read')).toBe(false);
  });

  it('lets inventory staff manage stock without selling', () => {
    expect(hasPermission('inventory_staff', 'inventory', 'write')).toBe(true);
    expect(hasPermission('inventory_staff', 'purchases', 'write')).toBe(true);
    expect(hasPermission('inventory_staff', 'waste', 'write')).toBe(true);
    expect(hasPermission('inventory_staff', 'sales', 'write')).toBe(false);
    expect(hasPermission('inventory_staff', 'sales', 'read')).toBe(true);
  });

  it('lets managers run operations but not manage members or audit', () => {
    expect(hasPermission('manager', 'sales', 'delete')).toBe(true);
    expect(hasPermission('manager', 'products', 'write')).toBe(true);
    expect(hasPermission('manager', 'forecasts', 'write')).toBe(true);
    expect(hasPermission('manager', 'members', 'read')).toBe(false);
    expect(hasPermission('manager', 'audit', 'read')).toBe(false);
  });

  it('only accepts declared role and resource names', () => {
    expect(ROLES).toHaveLength(6);
    expect(RESOURCES).toContain('traceability' as Resource);
    expect(hasPermission('unknown' as Role, 'products', 'read')).toBe(false);
  });
});
