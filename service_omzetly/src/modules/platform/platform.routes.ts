import { Router } from 'express';
import { asyncHandler, ok } from '../../common/http';
import { authenticatePlatform } from '../../middleware/authenticate';
import { accountsRouter } from './accounts.routes';
import { announcementsRouter } from './announcements.routes';
import { auditRouter } from './audit.routes';
import { billingRouter } from './billing.routes';
import { overviewRouter } from './overview.routes';
import { rolesRouter } from './roles.routes';
import { settingsRouter } from './settings.routes';
import { ticketsRouter } from './tickets.routes';
import { platformTestimonialsRouter } from './testimonials.routes';
import { platformNotificationsRouter } from '../notifications/notifications.routes';

export const platformRouter = Router();

platformRouter.use(authenticatePlatform);

platformRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    ok(res, {
      admin: req.user,
      sections: ['overview', 'tickets', 'accounts', 'billing', 'announcements', 'audit'],
    });
  }),
);

platformRouter.use('/overview', overviewRouter);
platformRouter.use('/tickets', ticketsRouter);
platformRouter.use('/testimonials', platformTestimonialsRouter);
platformRouter.use('/accounts', accountsRouter);
platformRouter.use('/billing', billingRouter);
platformRouter.use('/announcements', announcementsRouter);
platformRouter.use('/audit', auditRouter);
platformRouter.use('/settings', settingsRouter);
platformRouter.use('/roles', rolesRouter);
platformRouter.use('/notifications', platformNotificationsRouter);
