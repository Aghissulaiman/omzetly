import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, created, ok, paginationMeta } from '../../common/http';
import { paginationQuery, uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import {
  insertRecord,
  listRecords,
  requireById,
  updateRecord,
} from '../../database/repository';
import { table } from '../../database/pool';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';

const THREAD_STATUSES = ['open', 'pending', 'resolved'] as const;
const CHANNELS = ['whatsapp', 'web', 'instagram', 'other'] as const;
const SENDERS = ['customer', 'store', 'system'] as const;

const listSchema = paginationQuery.extend({
  status: z.enum(THREAD_STATUSES).optional(),
  branch_id: uuid.optional(),
});

const createThreadSchema = z.object({
  branchId: uuid.optional().nullable(),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().max(40).optional().nullable(),
  channel: z.enum(CHANNELS).default('whatsapp'),
  status: z.enum(THREAD_STATUSES).default('open'),
});

const updateThreadSchema = z.object({
  customerName: z.string().trim().min(2).max(120).optional(),
  customerPhone: z.string().trim().max(40).optional().nullable(),
  channel: z.enum(CHANNELS).optional(),
  status: z.enum(THREAD_STATUSES).optional(),
});

const messageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  sender: z.enum(SENDERS).default('store'),
});

export const chatRouter = Router();

chatRouter.use(authenticate, requirePermission('chat', 'read'));

chatRouter.get(
  '/threads',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as {
      page: number;
      limit: number;
      sort?: string;
      order: 'asc' | 'desc';
      search?: string;
      status?: string;
      branch_id?: string;
    };
    const { rows, total } = await listRecords({
      table: 'chat_threads',
      pagination: query,
      filters: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.branch_id ? { branch_id: query.branch_id } : {}),
        ...(query.search ? { search: query.search } : {}),
      },
      searchColumns: ['customer_name', 'customer_phone'],
      defaultSort: 'last_message_at',
    });
    ok(res, rows, paginationMeta(total, query.page, query.limit));
  }),
);

chatRouter.get(
  '/threads/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const thread = await requireById('chat_threads', id);
    const messages = await requestContext.db().query(
      `SELECT * FROM ${table('chat_messages')}
       WHERE tenant_id = $1 AND thread_id = $2
       ORDER BY created_at ASC`,
      [requestContext.tenantId(), id],
    );
    ok(res, { ...thread, messages: messages.rows });
  }),
);

chatRouter.post(
  '/threads',
  requirePermission('chat', 'write'),
  validate(createThreadSchema),
  asyncHandler(async (req, res) => {
    const input = req.validated.body as {
      branchId?: string | null;
      customerName: string;
      customerPhone?: string | null;
      channel: string;
      status: string;
    };
    const now = new Date();
    const thread = await insertRecord('chat_threads', {
      branch_id: input.branchId ?? null,
      customer_name: input.customerName,
      customer_phone: input.customerPhone ?? null,
      channel: input.channel,
      status: input.status,
      last_message: null,
      last_message_at: now,
      unread_count: 0,
    });
    created(res, { ...thread, messages: [] });
  }),
);

chatRouter.patch(
  '/threads/:id',
  requirePermission('chat', 'write'),
  validate(z.object({ id: uuid }), 'params'),
  validate(updateThreadSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const input = req.validated.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (input.customerName !== undefined) data.customer_name = input.customerName;
    if (input.customerPhone !== undefined) data.customer_phone = input.customerPhone;
    if (input.channel !== undefined) data.channel = input.channel;
    if (input.status !== undefined) data.status = input.status;
    if (input.status === 'resolved') data.unread_count = 0;
    ok(res, await updateRecord('chat_threads', id, data));
  }),
);

chatRouter.post(
  '/threads/:id/messages',
  requirePermission('chat', 'write'),
  validate(z.object({ id: uuid }), 'params'),
  validate(messageSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const input = req.validated.body as { body: string; sender: 'customer' | 'store' | 'system' };
    await requireById('chat_threads', id);

    const message = await insertRecord('chat_messages', {
      thread_id: id,
      sender: input.sender,
      body: input.body,
    });
    await updateRecord('chat_threads', id, {
      last_message: input.body,
      last_message_at: new Date(),
      ...(input.sender === 'customer' ? {} : { unread_count: 0 }),
    });
    created(res, message);
  }),
);

chatRouter.delete(
  '/threads/:id',
  requirePermission('chat', 'write'),
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    await requireById('chat_threads', id);
    await requestContext.db().query(
      `DELETE FROM ${table('chat_threads')} WHERE tenant_id = $1 AND id = $2`,
      [requestContext.tenantId(), id],
    );
    ok(res, { id, deleted: true });
  }),
);
