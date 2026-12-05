import { z } from 'zod';

const permissionKey = z
  .string()
  .regex(/^[a-z_]+:(read|write|delete)$/, 'Invalid permission format');

export const createRoleSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9_]+$/, 'Key harus huruf kecil, angka, atau underscore'),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(255).optional().nullable(),
  permissions: z.array(permissionKey).max(200).default([]),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(255).optional().nullable(),
  permissions: z.array(permissionKey).max(200).optional(),
});
