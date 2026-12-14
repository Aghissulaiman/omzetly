import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../common/http';
import { authenticatePlatform } from '../../middleware/authenticate';
import { authLimiter } from '../../middleware/rate-limit';
import { validate } from '../../middleware/validate';
import {
  platformCheckCredentials,
  platformCheckEmail,
  platformMe,
  platformRefresh,
  platformSupabaseLogin,
} from './platform-auth.service';

export const platformAuthRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});

// Login console admin sengaja tidak menerbitkan token dari password saja.
// Alur wajib: /check (validasi kredensial) -> OTP/Google -> /supabase (tukar
// sesi Supabase yang sudah terverifikasi menjadi token platform).
platformAuthRouter.post('/login', (_req, res) => {
  res.status(410).json({
    success: false,
    error: {
      code: 'GONE',
      message:
        'Login dengan password saja sudah dinonaktifkan. Gunakan alur OTP/Google pada console admin.',
    },
  });
});

/**
 * Langkah pertama login console admin: validasi kredensial saja, tanpa token.
 * Token hanya diterbitkan setelah OTP/Google terverifikasi.
 */
platformAuthRouter.post(
  '/check',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof loginSchema>;
    ok(res, await platformCheckCredentials(body));
  }),
);

const emailSchema = z.object({ email: z.string().email() });

platformAuthRouter.post(
  '/check-email',
  authLimiter,
  validate(emailSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof emailSchema>;
    ok(res, await platformCheckEmail(body.email));
  }),
);

const supabaseSchema = z.object({
  supabaseAccessToken: z.string().min(10),
});

platformAuthRouter.post(
  '/supabase',
  authLimiter,
  validate(supabaseSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof supabaseSchema>;
    ok(
      res,
      await platformSupabaseLogin(body.supabaseAccessToken, {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      }),
    );
  }),
);

const refreshSchema = z.object({ refreshToken: z.string().min(10) });

platformAuthRouter.post(
  '/refresh',
  validate(refreshSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof refreshSchema>;
    ok(res, await platformRefresh(body.refreshToken));
  }),
);

platformAuthRouter.get(
  '/me',
  authenticatePlatform,
  asyncHandler(async (req, res) => {
    ok(res, await platformMe(req.user!.id));
  }),
);
