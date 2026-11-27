import { createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { ConflictError } from '../common/errors';
import { requestContext } from '../database/context';
import { table } from '../database/pool';
import { verifyAccessToken } from './authenticate';

const hash = (value: string): string => createHash('sha256').update(value).digest('hex');
const IDEMPOTENT_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Replays a saved response when the same Idempotency-Key is retried. */
export const idempotency: RequestHandler = (req, res, next) => {
  const key = req.header('Idempotency-Key');
  let tenantId = req.tenantId;
  if (!tenantId) {
    const header = req.header('Authorization');
    if (header?.startsWith('Bearer ')) {
      try {
        tenantId = verifyAccessToken(header.slice(7).trim()).tid;
      } catch {
        // Unauthenticated requests are not idempotency-tracked.
      }
    }
  }
  if (!key || !tenantId || !IDEMPOTENT_METHODS.has(req.method)) {
    next();
    return;
  }
  const resolvedTenantId = tenantId;

  void (async () => {
    const db = requestContext.db();
    const requestHash = hash(`${req.method}:${req.originalUrl}:${JSON.stringify(req.body ?? {})}`);
    const expiresAt = new Date(Date.now() + env.IDEMPOTENCY_TTL_MINUTES * 60_000);

    const replay = async (): Promise<boolean> => {
      const result = await db.query<{
        request_hash: string;
        response_status: number | null;
        response_body: unknown;
      }>(
        `SELECT request_hash, response_status, response_body FROM ${table('idempotency_keys')}
         WHERE tenant_id = $1 AND key = $2 AND expires_at > now() LIMIT 1`,
        [resolvedTenantId, key],
      );
      const row = result.rows[0];
      if (!row) return false;
      if (row.request_hash !== requestHash) {
        throw new ConflictError('Idempotency-Key was already used with a different request');
      }
      res.status(row.response_status ?? 200).json(row.response_body ?? null);
      return true;
    };

    if (await replay()) return;

    const inserted = await db.query(
      `INSERT INTO ${table('idempotency_keys')} (tenant_id, key, request_hash, expires_at)
       VALUES ($1, $2, $3, $4) ON CONFLICT (tenant_id, key) DO NOTHING`,
      [resolvedTenantId, key, requestHash, expiresAt],
    );
    if (inserted.rowCount === 0 && (await replay())) return;

    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode < 400) {
        void db
          .query(
            `UPDATE ${table('idempotency_keys')} SET response_status = $1, response_body = $2::jsonb
             WHERE tenant_id = $3 AND key = $4`,
            [res.statusCode, JSON.stringify(body), resolvedTenantId, key],
          )
          .catch(() => undefined);
      }
      return originalJson(body);
    }) as typeof res.json;

    next();
  })().catch(next);
};
