import { createServer, type Server } from 'node:http';
import { app } from './app';
import { env } from './config/env';
import { logger } from './common/logger';
import { checkDatabase, closeDatabase } from './database/pool';
import { attachRealtime } from './realtime/hub';

const MAX_PORT_ATTEMPTS = 20;

function listen(server: Server, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = (error: NodeJS.ErrnoException): void => {
      server.off('listening', onListening);
      reject(error);
    };
    const onListening = (): void => {
      server.off('error', onError);
      resolve();
    };

    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port);
  });
}

async function listenOnAvailablePort(server: Server, startPort: number): Promise<number> {
  // Di production tetap fail fast agar port tidak berpindah tanpa sepengetahuan
  // load balancer / process manager.
  const attempts = env.isProduction ? 1 : MAX_PORT_ATTEMPTS;

  for (let offset = 0; offset < attempts; offset += 1) {
    const port = startPort + offset;

    try {
      await listen(server, port);
      return port;
    } catch (error) {
      const isPortInUse = (error as NodeJS.ErrnoException).code === 'EADDRINUSE';

      if (!isPortInUse || offset === attempts - 1) {
        throw error;
      }

      logger.warn({ port }, 'Port is already in use, trying the next free port');
    }
  }

  throw new Error(`No free port found between ${startPort} and ${startPort + attempts - 1}`);
}

async function start(): Promise<void> {
  try {
    await checkDatabase();
  } catch (error) {
    logger.fatal({ err: error }, 'Cannot connect to PostgreSQL');
    process.exit(1);
  }

  const server = createServer(app);
  attachRealtime(server);
  const port = await listenOnAvailablePort(server, env.PORT);

  logger.info(
    { port, prefix: env.API_PREFIX, docs: '/api-docs' },
    'Omzetly service is listening',
  );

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

void start().catch((error) => {
  logger.fatal({ err: error }, 'Failed to start server');
  process.exit(1);
});
