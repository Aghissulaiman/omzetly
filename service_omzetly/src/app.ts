import { readFileSync } from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { checkDatabase } from './database/pool';
import { errorHandler } from './common/errors';
import { httpLogger, logger } from './common/logger';
import { notFoundHandler } from './middleware/not-found';
import { apiRouter, publicRouter } from './routes';

const openApiPath = path.resolve(process.cwd(), 'docs/openapi.json');
const openApiDocument = JSON.parse(readFileSync(openApiPath, 'utf8')) as object;

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(cors({ origin: env.corsOrigins, credentials: true }));
  // 8mb to allow base64 image uploads (product images up to 5MB).
  app.use(express.json({ limit: '8mb' }));
  app.use(httpLogger);

  // Every route receives an isolated object for zod-validated input.
  app.use((req, _res, next) => {
    req.validated = {};
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/ready', async (_req, res, next) => {
    try {
      await checkDatabase();
      res.json({ success: true, status: 'ready' });
    } catch (error) {
      next(error);
    }
  });

  // Buka root langsung masuk ke dokumentasi interaktif.
  app.get('/', (_req, res) => {
    res.redirect('/api-docs/');
  });

  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, { customSiteTitle: 'Omzetly API' }),
  );

  app.use('/public', publicRouter);
  app.use(env.API_PREFIX, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
logger.info({ prefix: env.API_PREFIX }, 'Express app initialized');
