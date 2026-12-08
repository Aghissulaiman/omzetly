import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../common/http';
import { authenticatePlatform } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { platformLogin, platformMe, platformRefresh } from './platform-auth.service';

export const platformAuthRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});

platformAuthRouter.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof loginSchema>;
    const result = await platformLogin(body, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    ok(res, result);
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
