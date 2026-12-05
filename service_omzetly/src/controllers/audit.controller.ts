import { NotFoundError } from '../common/errors';
import { asyncHandler, ok, paginationMeta } from '../common/http';
import { requestContext } from '../database/context';
import { listRecords } from '../database/repository';

interface AuditQuery {
  page: number;
  limit: number;
  sort?: string;
  order: 'asc' | 'desc';
  action?: string;
  entity_table?: string;
  actor_user_id?: string;
  fromDate?: Date;
  toDate?: Date;
  search?: string;
}

export const list = asyncHandler(async (req, res) => {
  const query = req.validated.query as AuditQuery;
  let nextIndex = Object.entries(query).filter(
    ([key, value]) =>
      ['action', 'entity_table', 'actor_user_id'].includes(key) && value !== undefined,
  ).length;
  nextIndex += 1 + (query.search ? 1 : 0);
  const nextParam = (): string => `$${nextIndex++}`;
  const where: { sql: string; params: unknown[] }[] = [];
  if (query.fromDate)
    where.push({ sql: `occurred_at >= ${nextParam()}`, params: [query.fromDate] });
  if (query.toDate) where.push({ sql: `occurred_at <= ${nextParam()}`, params: [query.toDate] });

  const { rows, total } = await listRecords({
    table: 'audit_log',
    pagination: query,
    filters: {
      action: query.action,
      entity_table: query.entity_table,
      actor_user_id: query.actor_user_id,
      search: query.search,
    },
    searchColumns: ['action', 'entity_table'],
    where,
    defaultSort: 'occurred_at',
  });
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const getById = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  const result = await requestContext.db().query('SELECT * FROM audit_log WHERE tenant_id = $1 AND id = $2', [
    req.user!.tenantId,
    id,
  ]);
  if (!result.rows[0]) throw new NotFoundError('Audit entry');
  ok(res, result.rows[0]);
});
