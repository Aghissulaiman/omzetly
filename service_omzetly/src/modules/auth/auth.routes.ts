import { Router } from 'express';
import { authController } from '../../controllers';
import { authenticate } from '../../middleware/authenticate';
import { authLimiter } from '../../middleware/rate-limit';
import { validate } from '../../middleware/validate';
import { refreshSchema, resetPasswordSchema, switchTenantSchema } from './auth.schema';

export const authRouter = Router();

authRouter.post('/register', authLimiter, (_req, res) => {
  res.status(410).json({
    success: false,
    error: {
      code: 'GONE',
      message:
        'Registrasi langsung sudah dinonaktifkan. Gunakan alur onboarding aplikasi kasir yang menyimpan profil dan paket tanpa menerbitkan sesi.',
    },
  });
});
authRouter.post('/login', authLimiter, (_req, res) => {
  res.status(410).json({
    success: false,
    error: {
      code: 'GONE',
      message:
        'Login dengan password saja sudah dinonaktifkan. Gunakan alur OTP aplikasi kasir.',
    },
  });
});
authRouter.post('/refresh', authLimiter, validate(refreshSchema), authController.refresh);
authRouter.post('/reset-password', authLimiter, validate(resetPasswordSchema), authController.resetPassword);
authRouter.get('/me', authenticate, authController.me);
authRouter.post(
  '/switch-tenant',
  authenticate,
  validate(switchTenantSchema),
  authController.switchTenant,
);
authRouter.post('/logout', authenticate, authController.logout);
