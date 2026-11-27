import type { PoolClient } from 'pg';
import { env } from '../config/env';
import { pool, quoteIdentifier } from './pool';
import { requestContext } from './context';

interface TransactionOptions {
  tenantId?: string;
  userId?: string;
  requestId?: string;
}

/**
 * Runs a callback in one transaction with the tenant RLS context applied.
 * Used by CLI scripts and by services that need an explicit atomic unit.
 */
export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  const client = await pool.connect();
  try {
    await begin(client, options);
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await safeRollback(client);
    throw error;
  } finally {
    client.release();
  }
}

export async function begin(client: PoolClient, options: TransactionOptions = {}): Promise<void> {
  await client.query('BEGIN');
  await client.query(`SET LOCAL search_path TO ${quoteIdentifier(env.DB_SCHEMA)}, public`);
  if (options.tenantId) {
    await client.query('SELECT set_config($1, $2, true)', ['app.tenant_id', options.tenantId]);
  } else {
    await client.query("SELECT set_config('app.tenant_id', '', true)");
  }
  if (options.userId) {
    await client.query('SELECT set_config($1, $2, true)', ['app.user_id', options.userId]);
  } else {
    await client.query("SELECT set_config('app.user_id', '', true)");
  }
  if (options.requestId) {
    await client.query('SELECT set_config($1, $2, true)', ['app.request_id', options.requestId]);
  }
}

export async function safeRollback(client: PoolClient): Promise<void> {
  try {
    await client.query('ROLLBACK');
  } catch {
    // Connection may already be broken; the pool will discard it.
  }
}

/** Transaction bound to an HTTP request; exposes the same client through AsyncLocalStorage. */
export async function runInRequestContext<T>(
  context: Parameters<typeof requestContext.run>[0],
  callback: () => Promise<T>,
): Promise<T> {
  return requestContext.run(context, callback);
}
