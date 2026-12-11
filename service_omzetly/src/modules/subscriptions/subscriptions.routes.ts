import { Router } from 'express';
import { asyncHandler, ok } from '../../common/http';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import {
  checkoutSchema,
  checkoutStatusSchema,
  midtransWebhookSchema,
} from './subscriptions.schema';
import * as service from './subscriptions.service';

export const subscriptionsRouter = Router();

// Midtrans calls this URL directly, so it must stay outside the auth guard.
subscriptionsRouter.post(
  '/midtrans/webhook',
  validate(midtransWebhookSchema),
  asyncHandler(async (req, res) => {
    const data = await service.handleNotification(
      req.validated.body as Parameters<typeof service.handleNotification>[0],
    );
    ok(res, data);
  }),
);

// Public: dibutuhkan saat alur registrasi (sebelum akun/sesi dibuat)
subscriptionsRouter.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    ok(res, await service.listPlans());
  }),
);

subscriptionsRouter.get(
  '/current',
  authenticate,
  asyncHandler(async (req, res) => {
    ok(res, await service.getCurrent(req.user!.tenantId));
  }),
);

subscriptionsRouter.post(
  '/checkout',
  authenticate,
  validate(checkoutSchema),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const body = req.validated.body as { planId: string };
    ok(
      res,
      await service.startCheckout({
        userId: user.id,
        tenantId: user.tenantId,
        planId: body.planId,
      }),
    );
  }),
);

subscriptionsRouter.post(
  '/checkout/status',
  authenticate,
  validate(checkoutStatusSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as { orderId: string };
    ok(
      res,
      await service.checkStatus({
        tenantId: req.user!.tenantId,
        orderId: body.orderId,
      }),
    );
  }),
);

subscriptionsRouter.post(
  '/cancel',
  authenticate,
  asyncHandler(async (req, res) => {
    ok(res, await service.cancelPending(req.user!.tenantId));
  }),
);
