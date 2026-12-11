import { z } from 'zod';

const phone = z
  .string()
  .trim()
  .min(8)
  .max(20)
  .regex(/^(\+62|62|0)8[0-9]{7,12}$/, 'Nomor telepon tidak valid')
  .transform((value) =>
    value.startsWith('0') ? `+62${value.slice(1)}` : value.startsWith('62') ? `+${value}` : value,
  );

export const startRegisterSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone,
  password: z.string().min(8, 'Password minimal 8 karakter').max(128),
  agreeToTerms: z.literal(true),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().email().max(160),
  code: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, 'Kode OTP harus 6 digit'),
});

export const resendOtpSchema = z.object({
  email: z.string().trim().email().max(160),
});

export const cancelRegistrationSchema = z.object({
  email: z.string().trim().email().max(160),
});

export const completeRegistrationSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone,
  password: z.string().min(8, 'Password minimal 8 karakter').max(128),
});

export const completeOAuthSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(30).optional().nullable(),
  supabaseAccessToken: z.string().min(1).optional(),
});

export const completeOnboardingSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  businessName: z.string().trim().min(2).max(120),
  businessType: z.string().trim().min(2).max(80),
  currency: z.string().trim().length(3).default('IDR'),
  monthlyTarget: z.preprocess(
    (value) => (value === '' || value == null ? undefined : Number(value)),
    z.number().finite().nonnegative().optional(),
  ),
  city: z.string().trim().max(120).optional().nullable(),
  employeeScale: z.string().trim().max(80).optional().nullable(),
});

export const finalizeRegistrationSchema = z.object({
  account: z.object({
    displayName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(160),
    phone,
    password: z.string().min(8, 'Password minimal 8 karakter').max(128),
  }),
  profile: completeOnboardingSchema,
  selectedPlanId: z.string().uuid().optional().nullable(),
});

