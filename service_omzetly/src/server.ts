import { createServer } from 'node:http';
import { app } from './app';
import { env } from './config/env';
import { logger } from './common/logger';
import { checkDatabase, closeDatabase } from './database/pool';

async function start(): Promise<void> {
  try {
    await checkDatabase();
  } catch (error) {
    logger.fatal({ err: error }, 'Cannot connect to PostgreSQL');
    process.exit(1);
  }

  const server = createServer(app);
  server.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, prefix: env.API_PREFIX, docs: '/api-docs' },
      'Omzetly service is listening',
    );
  });

  const shutdown = (signal: string): void => {
    logger.info({ signal }, 'Shutting down gracefully');
    server.close(async () => {
      await closeDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void start();
