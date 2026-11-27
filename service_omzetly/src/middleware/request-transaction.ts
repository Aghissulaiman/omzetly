import type { RequestHandler } from 'express';
import type { PoolClient } from 'pg';
import { logger } from '../common/logger';
import { requestContext } from '../database/context';
import { pool } from '../database/pool';
import { begin, safeRollback } from '../database/transaction';

/**
 * One PostgreSQL transaction per HTTP request.
 * RLS context is established here so every query in the request sees only its tenant.
 */
export const requestTransaction: RequestHandler = (req, res, next) => {
  const requestId = String(req.id ?? 'unknown');
  void (async () => {
    let client: PoolClient;
    try {
      client = await pool.connect();
      await begin(client, { requestId });
    } catch (error) {
      next(error);
      return;
    }

    req.txClient = client;
    req.txState = 'open';

    let finalized = false;
    const finalize = async (): Promise<void> => {
      if (finalized) return;
      finalized = true;
      try {
        await client.query(req.txState === 'rollback' ? 'ROLLBACK' : 'COMMIT');
      } catch (error) {
        logger.error({ err: error, requestId }, 'Failed to finalize transaction');
        await safeRollback(client);
      } finally {
        client.release();
      }
    };

    res.once('finish', () => void finalize());
    res.once('close', () => void finalize());

    const context = {
      requestId,
      db: client,
      tenantId: req.tenantId,
      user: req.user,
    };

    requestContext.run(context, () => next());
  })();
};
