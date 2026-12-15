import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv();

const positiveInt = z.coerce.number().int().positive();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: positiveInt.default(3000),
    API_PREFIX: z.string().startsWith('/').default('/api/v1'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    TRUST_PROXY: z.coerce.number().int().nonnegative().default(1),

    DATABASE_URL: z.string().min(1).default('postgres://postgres:postgres@localhost:5432/omzetly'),
    DB_SCHEMA: z
      .string()
      .regex(/^[a-z_][a-z0-9_]*$/, 'DB_SCHEMA must be a safe identifier')
      .default('app'),
    DB_POOL_MAX: positiveInt.default(10),
    DB_IDLE_TIMEOUT_MS: positiveInt.default(30_000),
    DB_CONNECTION_TIMEOUT_MS: positiveInt.default(5_000),

    JWT_ACCESS_SECRET: z
      .string()
      .min(16, 'JWT_ACCESS_SECRET must be at least 16 characters')
      .default('dev-only-access-secret-change-me'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(16, 'JWT_REFRESH_SECRET must be at least 16 characters')
      .default('dev-only-refresh-secret-change-me'),
    // Tenant/user app tokens (cashier/web user)
    JWT_ACCESS_TTL: z.string().default('1d'),
    JWT_REFRESH_TTL: z.string().default('90d'),
    // Platform admin console tokens
    JWT_PLATFORM_ACCESS_TTL: z.string().default('1d'),
    JWT_PLATFORM_REFRESH_TTL: z.string().default('30d'),
    BCRYPT_ROUNDS: positiveInt.max(15).default(12),

    // Optional email provider for registration OTP delivery.
    RESEND_API_KEY: z.string().trim().min(1).optional(),
    EMAIL_FROM: z.string().trim().min(3).default('Omzetly <no-reply@omzetly.app>'),

    // Midtrans Snap. The server key is optional so local development can run
    // without payments; checkout returns a clear error when it is missing.
    MIDTRANS_SERVER_KEY: z.string().trim().min(1).optional(),
    MIDTRANS_IS_PRODUCTION: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    CASHIER_APP_URL: z.string().url().default('http://localhost:3002'),

    // Supabase Auth (OTP verification) + Storage (product images).
    // Secret key stays server-side only; anon key verifies user access tokens.
    SUPABASE_URL: z.string().url().optional(),
    SUPABASE_ANON_KEY: z.string().trim().min(1).optional(),
    SUPABASE_SECRET_KEY: z.string().trim().min(1).optional(),
    SUPABASE_STORAGE_BUCKET: z.string().trim().min(1).default('product-images'),

    CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
    RATE_LIMIT_WINDOW_MS: positiveInt.default(60_000),
    RATE_LIMIT_MAX: positiveInt.default(300),
    IDEMPOTENCY_TTL_MINUTES: positiveInt.default(60),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV !== 'production') return;
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
      if (value[key].startsWith('dev-only')) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} must be replaced in production`,
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  corsOrigins: parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});

export type Env = typeof env;
