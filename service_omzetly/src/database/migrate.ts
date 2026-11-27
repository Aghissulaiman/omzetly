import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env';
import { logger } from '../common/logger';
import { pool, quoteIdentifier } from './pool';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'database/migrations');
const SCHEMA = quoteIdentifier(env.DB_SCHEMA);

interface MigrationFile {
  name: string;
  sql: string;
  checksum: string;
}

async function loadMigrations(): Promise<MigrationFile[]> {
  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort();
  return Promise.all(
    files.map(async (name) => {
      const sql = await readFile(path.join(MIGRATIONS_DIR, name), 'utf8');
      return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
    }),
  );
}

async function ensureMigrationTable(): Promise<void> {
  await pool.query(`
    CREATE SCHEMA IF NOT EXISTS ${SCHEMA};
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.schema_migrations (
      name text PRIMARY KEY,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

async function status(): Promise<void> {
  await ensureMigrationTable();
  const migrations = await loadMigrations();
  const applied = await pool.query<{ name: string; applied_at: Date }>(
    `SELECT name, applied_at FROM ${SCHEMA}.schema_migrations ORDER BY name`,
  );
  const appliedMap = new Map(applied.rows.map((row) => [row.name, row.applied_at]));

  for (const migration of migrations) {
    const appliedAt = appliedMap.get(migration.name);
    logger.info(
      { migration: migration.name, appliedAt: appliedAt?.toISOString() ?? 'pending' },
      'Migration status',
    );
  }
}

async function migrate(): Promise<void> {
  await ensureMigrationTable();
  const migrations = await loadMigrations();

  for (const migration of migrations) {
    const existing = await pool.query<{ checksum: string }>(
      `SELECT checksum FROM ${SCHEMA}.schema_migrations WHERE name = $1`,
      [migration.name],
    );
    if (existing.rows[0]) {
      if (existing.rows[0].checksum !== migration.checksum) {
        throw new Error(`Migration ${migration.name} was modified after being applied`);
      }
      logger.info({ migration: migration.name }, 'Skipping already applied migration');
      continue;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SET search_path TO ${SCHEMA}, public`);
      await client.query(migration.sql);
      await client.query(
        `INSERT INTO ${SCHEMA}.schema_migrations (name, checksum) VALUES ($1, $2)`,
        [migration.name, migration.checksum],
      );
      await client.query('COMMIT');
      logger.info({ migration: migration.name }, 'Applied migration');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

async function main(): Promise<void> {
  if (process.argv.includes('--status')) {
    await status();
  } else {
    await migrate();
  }
}

main()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (error) => {
    logger.error({ err: error }, 'Migration failed');
    await pool.end();
    process.exit(1);
  });
