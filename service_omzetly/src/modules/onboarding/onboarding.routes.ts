import { Router } from 'express';
import { asyncHandler, ok } from '../../common/http';
import { authenticate } from '../../middleware/authenticate';
import { authLimiter } from '../../middleware/rate-limit';
import { validate } from '../../middleware/validate';
import {
  cancelRegistrationSchema,
  completeOnboardingSchema,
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
