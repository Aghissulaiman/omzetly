import { Router } from 'express';
import { z } from 'zod';
import { tenantsController } from '../../controllers';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';

export const tenantsRouter = Router();

const updateTenantSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  legalName: z.string().trim().max(160).optional(),
  businessType: z.string().trim().max(80).optional(),
  timezone: z.string().trim().min(3).max(64).optional(),
  currency: z.string().length(3).optional(),
  planTier: z.enum(['lite', 'advance']).optional(),
});

const createMemberSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(120),
  role: z.string().trim().min(2).max(64).regex(/^[a-z0-9_]+$/, 'Role key tidak valid').default('cashier'),
});

tenantsRouter.use(authenticate);

tenantsRouter.get('/me', requirePermission('tenants', 'read'), tenantsController.getCurrent);
tenantsRouter.get('/me/features', tenantsController.getFeatures);
tenantsRouter.patch(
  '/me',
  requirePermission('tenants', 'write'),
  validate(updateTenantSchema),
  tenantsController.updateCurrent,
);

// Tenant-scoped membership directory is exposed under /tenants/members.
tenantsRouter.get('/members', requirePermission('members', 'read'), tenantsController.listMembers);
tenantsRouter.post(
  '/members',
  requirePermission('members', 'write'),
  validate(createMemberSchema),
  tenantsController.createMember,
);
