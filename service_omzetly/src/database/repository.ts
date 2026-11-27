import { NotFoundError } from '../common/errors';
import type { Pagination } from '../common/schema';
import { requestContext } from './context';
import { quoteIdentifier, table } from './pool';

type SqlValue = unknown;

export interface ListOptions {
  table: string;
  columns?: readonly string[];
  pagination: Pagination;
  filters?: Record<string, SqlValue>;
  searchColumns?: readonly string[];
  defaultSort?: string;
  where?: readonly { sql: string; params?: unknown[] }[];
  tenantScoped?: boolean;
}

function db() {
  return requestContext.db();
}

function columnList(columns: readonly string[] | undefined): string {
  if (!columns || columns.length === 0) return '*';
  return columns
    .map((column) => (/^[a-z_][a-z0-9_]*\.\*$/.test(column) ? column : quoteIdentifier(column)))
    .join(', ');
}

function buildWhere(
  options: Pick<ListOptions, 'filters' | 'searchColumns' | 'where' | 'tenantScoped'>,
): {
  sql: string;
  params: unknown[];
} {
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (options.tenantScoped !== false) {
    params.push(requestContext.tenantId());
    clauses.push(`tenant_id = $${params.length}`);
  }

  for (const [column, value] of Object.entries(options.filters ?? {})) {
    if (column === 'search' || value === undefined) continue;
    quoteIdentifier(column); // reject unsafe names before interpolating
    if (value === null) {
      clauses.push(`${quoteIdentifier(column)} IS NULL`);
    } else {
      params.push(value);
      clauses.push(`${quoteIdentifier(column)} = $${params.length}`);
    }
  }

  const search = (options.filters as Record<string, SqlValue> | undefined)?.search;
  if (typeof search === 'string' && search.length > 0 && options.searchColumns?.length) {
    params.push(`%${search}%`);
    const pattern = `$${params.length}`;
    const searchClauses = options.searchColumns.map(
      (column) => `${quoteIdentifier(column)}::text ILIKE ${pattern}`,
    );
    clauses.push(`(${searchClauses.join(' OR ')})`);
  }

  for (const extra of options.where ?? []) {
    params.push(...(extra.params ?? []));
    clauses.push(extra.sql);
  }

  return { sql: clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '', params };
}

export async function listRecords<T extends Record<string, unknown>>(
  options: ListOptions,
): Promise<{ rows: T[]; total: number }> {
  const { pagination } = options;
  const where = buildWhere(options);
  const [tableName, alias] = options.table.split(/\s+/);
  const sql = `${table(tableName!)}${alias ? ` ${quoteIdentifier(alias)}` : ''}`;
  const sortColumn = pagination.sort ?? options.defaultSort ?? 'created_at';
  quoteIdentifier(sortColumn);
  const direction = pagination.order === 'asc' ? 'ASC' : 'DESC';
  const offset = (pagination.page - 1) * pagination.limit;

  const countResult = await db().query<{ total: string }>(
    `SELECT count(*)::bigint AS total FROM ${sql}${where.sql}`,
    where.params,
  );

  const params = [...where.params, pagination.limit, offset];
  const result = await db().query<T>(
    `SELECT ${columnList(options.columns)} FROM ${sql}${where.sql}
     ORDER BY ${quoteIdentifier(sortColumn)} ${direction} NULLS LAST
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  return { rows: result.rows, total: Number(countResult.rows[0]?.total ?? 0) };
}

export async function findById<T extends Record<string, unknown>>(
  tableName: string,
  id: string,
  columns: readonly string[] = [],
  tenantScoped = true,
): Promise<T | null> {
  const params: unknown[] = [id];
  let where = `id = $1`;
  if (tenantScoped) {
    params.push(requestContext.tenantId());
    where += ` AND tenant_id = $${params.length}`;
  }
  const result = await db().query<T>(
    `SELECT ${columnList(columns)} FROM ${table(tableName)} WHERE ${where} LIMIT 1`,
    params,
  );
  return result.rows[0] ?? null;
}

export async function requireById<T extends Record<string, unknown>>(
  tableName: string,
  id: string,
  columns: readonly string[] = [],
  tenantScoped = true,
): Promise<T & { id: string }> {
  const row = await findById<T>(tableName, id, columns, tenantScoped);
  if (!row) throw new NotFoundError(tableName);
  return row as T & { id: string };
}

export async function insertRecord<T extends Record<string, unknown>>(
  tableName: string,
  data: Record<string, unknown>,
  tenantScoped = true,
): Promise<T & { id: string; created_at: Date }> {
  const payload = tenantScoped ? { ...data, tenant_id: requestContext.tenantId() } : { ...data };
  const entries = Object.entries(payload).filter(([, value]) => value !== undefined);
  const columns = entries.map(([key]) => quoteIdentifier(key));
  const params = entries.map(([, value]) => value);
  const placeholders = columns.map((_, index) => `$${index + 1}`);

  const result = await db().query<T>(
    `INSERT INTO ${table(tableName)} (${columns.join(', ')})
     VALUES (${placeholders.join(', ')}) RETURNING *`,
    params,
  );
  return result.rows[0]! as T & { id: string; created_at: Date };
}

export async function updateRecord<T extends Record<string, unknown>>(
  tableName: string,
  id: string,
  data: Record<string, unknown>,
  tenantScoped = true,
): Promise<T & { id: string }> {
  const entries = Object.entries(data).filter(
    ([key, value]) =>
      value !== undefined && key !== 'id' && key !== 'tenant_id' && key !== 'created_at',
  );
  if (entries.length === 0) return requireById<T>(tableName, id, [], tenantScoped);

  const params: unknown[] = [];
  const assignments = entries.map(([key, value]) => {
    params.push(value);
    return `${quoteIdentifier(key)} = $${params.length}`;
  });
  params.push(id);
  let where = `id = $${params.length}`;
  if (tenantScoped) {
    params.push(requestContext.tenantId());
    where += ` AND tenant_id = $${params.length}`;
  }

  const result = await db().query<T>(
    `UPDATE ${table(tableName)} SET ${assignments.join(', ')} WHERE ${where} RETURNING *`,
    params,
  );
  if (!result.rows[0]) throw new NotFoundError(tableName);
  return result.rows[0] as T & { id: string };
}

export async function deleteRecord(
  tableName: string,
  id: string,
  tenantScoped = true,
): Promise<void> {
  const params: unknown[] = [id];
  let where = `id = $1`;
  if (tenantScoped) {
    params.push(requestContext.tenantId());
    where += ` AND tenant_id = $${params.length}`;
  }
  const result = await db().query(`DELETE FROM ${table(tableName)} WHERE ${where}`, params);
  if (result.rowCount === 0) throw new NotFoundError(tableName);
}
