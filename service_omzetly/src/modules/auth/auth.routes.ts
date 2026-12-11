import { Router } from 'express';
import { authController } from '../../controllers';
import { authenticate } from '../../middleware/authenticate';
import { authLimiter } from '../../middleware/rate-limit';
import { validate } from '../../middleware/validate';
import { loginSchema, refreshSchema, registerSchema, resetPasswordSchema, switchTenantSchema } from './auth.schema';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validate(registerSchema), authController.register);
authRouter.post('/login', authLimiter, validate(loginSchema), authController.login);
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
