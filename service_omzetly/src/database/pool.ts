import pg from 'pg';
import { env } from '../config/env';
import { logger } from '../common/logger';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: env.DB_IDLE_TIMEOUT_MS,
  connectionTimeoutMillis: env.DB_CONNECTION_TIMEOUT_MS,
});

pool.on('error', (error) => logger.error({ err: error }, 'Idle PostgreSQL client error'));

export function quoteIdentifier(identifier: string): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(identifier)) {
    throw new Error(`Unsafe SQL identifier: ${identifier}`);
  }
  return `"${identifier}"`;
}

/** Returns a safely quoted `schema.table` reference for a whitelisted table name. */
export function table(name: string): string {
  return `${quoteIdentifier(env.DB_SCHEMA)}.${quoteIdentifier(name)}`;
}

export async function checkDatabase(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
  } finally {
    client.release();
  }
}

export async function closeDatabase(): Promise<void> {
  await pool.end();
}
