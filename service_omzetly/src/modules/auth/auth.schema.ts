import { z } from 'zod';
import { uuid } from '../../common/schema';

export const registerSchema = z.object({
  tenantName: z.string().trim().min(2).max(120),
  legalName: z.string().trim().max(160).optional(),
  businessType: z.string().trim().max(80).optional(),
  email: z.string().trim().email().max(160),
  displayName: z.string().trim().min(2).max(120),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  tenantId: uuid.optional(),
});

export const checkEmailSchema = z.object({
  email: z.string().trim().email().max(160),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export const switchTenantSchema = z.object({
  tenantId: uuid,
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(8, 'Password minimal 8 karakter').max(128),
  supabaseAccessToken: z.string().min(1),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
