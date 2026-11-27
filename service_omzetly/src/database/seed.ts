import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { logger } from '../common/logger';
import { pool } from './pool';

const SEEDS_DIR = path.resolve(process.cwd(), 'database/seeds');

async function main(): Promise<void> {
  const files = (await readdir(SEEDS_DIR)).filter((file) => file.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = await readFile(path.join(SEEDS_DIR, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('COMMIT');
      logger.info({ seed: file }, 'Applied seed');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

main()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (error) => {
    logger.error({ err: error }, 'Seed failed');
    await pool.end();
    process.exit(1);
  });
