import type { RequestHandler } from 'express';
import { z, type ZodTypeAny } from 'zod';
import { writeAudit } from '../common/audit';
import { asyncHandler, created, ok, paginationMeta } from '../common/http';
import { uuid } from '../common/schema';
import type { Resource } from '../config/constants';
import {
  deleteRecord,
  insertRecord,
  listRecords,
  requireById,
  updateRecord,
} from '../database/repository';

export interface CrudOptions {
  table: string;
  resource: Resource;
  createSchema: z.ZodObject<z.ZodRawShape>;
  updateSchema?: z.ZodObject<z.ZodRawShape>;
  columns?: readonly string[];
  filters?: Record<string, ZodTypeAny>;
  searchColumns?: readonly string[];
  defaultSort?: string;
  softDelete?: { column: string; value: unknown };
  tenantScoped?: boolean;
  onBeforeCreate?: (
    data: Record<string, unknown>,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>;
  onBeforeUpdate?: (
    data: Record<string, unknown>,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>;
  onAfterCreate?: (
    row: Record<string, unknown> & { id: string },
    data: Record<string, unknown>,
  ) => void | Promise<void>;
  onAfterUpdate?: (
    row: Record<string, unknown> & { id: string },
    data: Record<string, unknown>,
  ) => void | Promise<void>;
  enrich?: (
    rows: Record<string, unknown>[],
  ) => Record<string, unknown>[] | Promise<Record<string, unknown>[]>;
}

export interface CrudController {
  parseFilters: RequestHandler;
  list: RequestHandler;
  get: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
}

export const idParamSchema = z.object({ id: uuid });

/** Reusable handlers for simple, tenant-scoped master-data resources. */
export function createCrudController(options: CrudOptions): CrudController {
  const tenantScoped = options.tenantScoped ?? true;

  const parseFilters: RequestHandler = (req, _res, next) => {
    const query = req.validated.query as Record<string, unknown> | undefined;
    const filters: Record<string, unknown> = {};
    for (const key of Object.keys(options.filters ?? {})) {
      filters[key] = query?.[key];
    }
    if (query?.search) filters.search = query.search;
    req.validated.query = { ...query, filters };
    next();
  };

  return {
    parseFilters,

    list: asyncHandler(async (req, res) => {
      const query = req.validated.query as {
        page: number;
        limit: number;
        sort?: string;
        order: 'asc' | 'desc';
        filters: Record<string, unknown>;
      };
      const { rows, total } = await listRecords({
        table: options.table,
        columns: options.columns ?? [],
        pagination: query,
        filters: query.filters,
        searchColumns: options.searchColumns,
        defaultSort: options.defaultSort,
        tenantScoped,
      });
      const enriched = options.enrich ? await options.enrich(rows) : rows;
      ok(res, enriched, paginationMeta(total, query.page, query.limit));
    }),

    get: asyncHandler(async (req, res) => {
      const { id } = req.validated.params as { id: string };
      const base = await requireById(options.table, id, options.columns ?? [], tenantScoped);
      const enriched = options.enrich ? await options.enrich([base]) : [base];
      ok(res, enriched[0] ?? base);
    }),

    create: asyncHandler(async (req, res) => {
      const input = req.validated.body as Record<string, unknown>;
      let data = input;
      if (options.onBeforeCreate) data = await options.onBeforeCreate(data);
      const row = await insertRecord(options.table, data, tenantScoped);
      if (options.onAfterCreate) await options.onAfterCreate(row, input);
      await writeAudit({
        action: 'create',
        entityTable: options.table,
        entityId: String(row.id),
        newValues: row,
      });
      created(res, row);
    }),

    update: asyncHandler(async (req, res) => {
      const { id } = req.validated.params as { id: string };
      const before = await requireById(options.table, id, [], tenantScoped);
      const input = req.validated.body as Record<string, unknown>;
      let data = input;
      if (options.onBeforeUpdate) data = await options.onBeforeUpdate(data);
      const row = await updateRecord(options.table, id, data, tenantScoped);
      if (options.onAfterUpdate) await options.onAfterUpdate(row, input);
      await writeAudit({
        action: 'update',
        entityTable: options.table,
        entityId: id,
        oldValues: before,
        newValues: row,
      });
      ok(res, row);
    }),

    remove: asyncHandler(async (req, res) => {
      const { id } = req.validated.params as { id: string };
      const before = await requireById(options.table, id, [], tenantScoped);
      if (options.softDelete) {
        await updateRecord(
          options.table,
          id,
          { [options.softDelete.column]: options.softDelete.value },
          tenantScoped,
        );
      } else {
        await deleteRecord(options.table, id, tenantScoped);
      }
      await writeAudit({
        action: 'delete',
        entityTable: options.table,
        entityId: id,
        oldValues: before,
      });
      ok(res, { id, deleted: true });
    }),
  };
}
