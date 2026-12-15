import { Router } from 'express';
import { asyncHandler, ok } from '../../common/http';
import { authenticate } from '../../middleware/authenticate';
import { authLimiter } from '../../middleware/rate-limit';
import { validate } from '../../middleware/validate';
import {
  cancelRegistrationSchema,
  completeOAuthSchema,
  completeOnboardingSchema,
  finalizeRegistrationSchema,
  resendOtpSchema,
  startRegisterSchema,
  verifyOtpSchema,
} from './onboarding.schema';
import * as service from './onboarding.service';

export const onboardingRouter = Router();

onboardingRouter.post(
  '/register',
  authLimiter,
  validate(startRegisterSchema),
  asyncHandler(async (req, res) => {
    const data = await service.startRegistration(
      req.validated.body as Parameters<typeof service.startRegistration>[0],
    );
    ok(res, data, undefined, 201);
  }),
);

onboardingRouter.post(
  '/register/verify',
  authLimiter,
  validate(verifyOtpSchema),
  asyncHandler(async (req, res) => {
    const data = await service.verifyOtp(
      req.validated.body as Parameters<typeof service.verifyOtp>[0],
    );
    ok(res, data);
  }),
);

onboardingRouter.post(
  '/register/resend',
  authLimiter,
  validate(resendOtpSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as { email: string };
    ok(res, await service.resendOtp(body.email));
  }),
);

onboardingRouter.post(
  '/register/cancel',
  authLimiter,
  validate(cancelRegistrationSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as { email: string };
    ok(res, await service.cancelRegistration(body.email));
  }),
);

// Endpoint lama yang menerbitkan sesi langsung setelah registrasi tanpa OTP.
// Registrasi sekarang memakai /register + /register/finalize; sesi hanya terbit
// setelah login OTP terverifikasi.
onboardingRouter.post('/register/complete', (_req, res) => {
  res.status(410).json({
    success: false,
    error: {
      code: 'GONE',
      message:
        'Penyelesaian registrasi dengan sesi langsung sudah dinonaktifkan. Selesaikan registrasi lalu masuk dengan OTP.',
    },
  });
});

onboardingRouter.post(
  '/register/finalize',
  authLimiter,
  validate(finalizeRegistrationSchema),
  asyncHandler(async (req, res) => {
    const data = await service.finalizeRegistration(
      req.validated.body as Parameters<typeof service.finalizeRegistration>[0],
    );
    ok(res, data, undefined, 201);
  }),
);

async function verifySupabaseToken(accessToken: string): Promise<{ email: string } | null> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !anonKey) return null;
  const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${accessToken}`, apikey: anonKey },
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) return null;
  const data = (await resp.json().catch(() => null)) as { email?: string } | null;
  if (!data?.email) return null;
  return { email: data.email.toLowerCase() };
}

onboardingRouter.post(
  '/oauth/complete',
  authLimiter,
  validate(completeOAuthSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as {
      displayName: string;
      email: string;
      phone?: string | null;
      supabaseAccessToken: string;
    };
    const sbUser = await verifySupabaseToken(body.supabaseAccessToken);
    if (!sbUser || sbUser.email !== body.email.trim().toLowerCase()) {
      return res.status(401).json({
        error: { message: 'Sesi login OTP tidak valid atau sudah kedaluwarsa. Silakan masuk ulang.' },
      });
    }
    const data = await service.completeOAuthRegistration({
      displayName: body.displayName,
      email: body.email,
      phone: body.phone ?? undefined,
    });
    ok(res, data);
  }),
);

onboardingRouter.post(
  '/complete',
  authenticate,
  validate(completeOnboardingSchema),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    ok(
      res,
      await service.completeOnboarding(
        user.id,
        user.tenantId,
        req.validated.body as Parameters<typeof service.completeOnboarding>[2],
      ),
    );
  }),
);

onboardingRouter.post(
  '/cancel',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    ok(res, await service.cancelOnboarding(user.id, user.tenantId));
  }),
);
