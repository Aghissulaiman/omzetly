import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, created, ok, paginationMeta } from '../../common/http';
import { paginationQuery, uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { createSupportTicketSchema, replySupportTicketSchema } from './support.schema';

export const supportRouter = Router();

supportRouter.use(authenticate);

const listSchema = paginationQuery.extend({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
});

supportRouter.get(
  '/tickets',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as z.infer<typeof listSchema>;
    const db = requestContext.db();
    const tenantId = requestContext.tenantId();
    const userId = requestContext.user()!.id;
    const params: unknown[] = [tenantId, userId];
    const clauses = ['t.tenant_id = $1', 't.user_id = $2'];

    if (query.status) {
      params.push(query.status);
      clauses.push(`t.status = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      clauses.push(`(t.subject ILIKE $${params.length} OR EXISTS (SELECT 1 FROM ${table('support_messages')} sm WHERE sm.ticket_id = t.id AND sm.body ILIKE $${params.length}))`);
    }

    const where = `WHERE ${clauses.join(' AND ')}`;
    const offset = (query.page - 1) * query.limit;

    const total = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM ${table('support_tickets')} t ${where}`,
      params,
    );

    const rows = await db.query(
      `SELECT
         t.id, t.subject, t.category, t.status, t.priority, t.created_at, t.updated_at,
         (SELECT count(*)::int FROM ${table('support_messages')} m WHERE m.ticket_id = t.id) AS message_count,
         (SELECT max(m.created_at) FROM ${table('support_messages')} m WHERE m.ticket_id = t.id) AS last_message_at
       FROM ${table('support_tickets')} t
       ${where}
       ORDER BY t.updated_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );

    ok(res, rows.rows, paginationMeta(total.rows[0]?.count ?? 0, query.page, query.limit));
  }),
);

supportRouter.get(
  '/tickets/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const db = requestContext.db();
    const tenantId = requestContext.tenantId();
    const userId = requestContext.user()!.id;

    const ticket = await db.query(
      `SELECT t.id, t.subject, t.category, t.status, t.priority, t.created_at, t.updated_at
       FROM ${table('support_tickets')} t
       WHERE t.id = $1 AND t.tenant_id = $2 AND t.user_id = $3
       LIMIT 1`,
      [id, tenantId, userId],
    );
    if (!ticket.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Laporan tidak ditemukan.' } });
      return;
    }

    const messages = await db.query(
      `SELECT m.id, m.author_type, m.body, m.created_at,
              u.display_name AS author_name
       FROM ${table('support_messages')} m
       LEFT JOIN ${table('users')} u ON u.id = m.author_id
       WHERE m.ticket_id = $1
       ORDER BY m.created_at ASC`,
      [id],
    );

    const attachments = await db.query(
      `SELECT id, message_id, filename, mime_type, size_bytes, data_url, created_at
       FROM ${table('support_attachments')}
       WHERE ticket_id = $1
       ORDER BY created_at ASC`,
      [id],
    );

    ok(res, { ...ticket.rows[0], messages: messages.rows, attachments: attachments.rows });
  }),
);

supportRouter.post(
  '/tickets',
  validate(createSupportTicketSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof createSupportTicketSchema>;
    const db = requestContext.db();
    const tenantId = requestContext.tenantId();
    const userId = requestContext.user()!.id;

    const inserted = await db.query<{ id: string }>(
      `INSERT INTO ${table('support_tickets')} (tenant_id, user_id, subject, category, status, priority)
       VALUES ($1, $2, $3, $4, 'open', $5)
       RETURNING id`,
      [tenantId, userId, body.subject, body.category, body.priority],
    );
    const ticketId = inserted.rows[0]!.id;

    const message = await db.query<{ id: string }>(
      `INSERT INTO ${table('support_messages')} (ticket_id, author_type, author_id, body)
       VALUES ($1, 'user', $2, $3)
       RETURNING id`,
      [ticketId, userId, body.message],
    );
    const messageId = message.rows[0]!.id;

    for (const attachment of body.attachments ?? []) {
      await db.query(
        `INSERT INTO ${table('support_attachments')}
           (ticket_id, message_id, filename, mime_type, size_bytes, data_url)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [ticketId, messageId, attachment.filename, attachment.mimeType, attachment.sizeBytes ?? null, attachment.dataUrl],
      );
    }

    created(res, { id: ticketId });
  }),
);

supportRouter.post(
  '/tickets/:id/replies',
  validate(z.object({ id: uuid }), 'params'),
  validate(replySupportTicketSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const body = req.validated.body as z.infer<typeof replySupportTicketSchema>;
    const db = requestContext.db();
    const tenantId = requestContext.tenantId();
    const userId = requestContext.user()!.id;

    const exists = await db.query<{ id: string; status: string }>(
      `SELECT id, status FROM ${table('support_tickets')} WHERE id = $1 AND tenant_id = $2 AND user_id = $3 LIMIT 1`,
      [id, tenantId, userId],
    );
    if (!exists.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Laporan tidak ditemukan.' } });
      return;
    }

    const message = await db.query<{ id: string }>(
      `INSERT INTO ${table('support_messages')} (ticket_id, author_type, author_id, body)
       VALUES ($1, 'user', $2, $3)
       RETURNING id`,
      [id, userId, body.body],
    );
    const messageId = message.rows[0]!.id;

    for (const attachment of body.attachments ?? []) {
      await db.query(
        `INSERT INTO ${table('support_attachments')}
           (ticket_id, message_id, filename, mime_type, size_bytes, data_url)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, messageId, attachment.filename, attachment.mimeType, attachment.sizeBytes ?? null, attachment.dataUrl],
      );
    }

    await db.query(
      `UPDATE ${table('support_tickets')}
       SET status = CASE WHEN status IN ('resolved', 'closed') THEN 'open' ELSE status END,
           updated_at = now()
       WHERE id = $1`,
      [id],
    );

    ok(res, { messageId }, undefined, 201);
  }),
);
