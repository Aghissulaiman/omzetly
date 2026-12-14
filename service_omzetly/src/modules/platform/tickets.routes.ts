import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, paginationMeta } from '../../common/http';
import { paginationQuery, uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { validate } from '../../middleware/validate';
import { logPlatformAudit } from './platform-audit';

export const ticketsRouter = Router();

const listSchema = paginationQuery.extend({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  category: z.enum(['bug', 'payment', 'feature_request', 'account', 'other']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
});

ticketsRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const db = requestContext.db();
    const status = await db.query<{ status: string; count: number }>(
      `SELECT status, count(*)::int AS count FROM ${table('support_tickets')} GROUP BY status`,
    );
    const category = await db.query<{ category: string; count: number }>(
      `SELECT category, count(*)::int AS count FROM ${table('support_tickets')} GROUP BY category`,
    );
    ok(res, {
      status: Object.fromEntries(status.rows.map((row) => [row.status, row.count])),
      category: Object.fromEntries(category.rows.map((row) => [row.category, row.count])),
      total: status.rows.reduce((sum, row) => sum + row.count, 0),
    });
  }),
);

ticketsRouter.get(
  '/',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as z.infer<typeof listSchema>;
    const params: unknown[] = [];
    const clauses: string[] = [];

    if (query.status) {
      params.push(query.status);
      clauses.push(`t.status = $${params.length}`);
    }
    if (query.category) {
      params.push(query.category);
      clauses.push(`t.category = $${params.length}`);
    }
    if (query.priority) {
      params.push(query.priority);
      clauses.push(`t.priority = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      clauses.push(
        `(t.subject ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.display_name ILIKE $${params.length} OR tn.name ILIKE $${params.length})`,
      );
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const db = requestContext.db();
    const total = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count
       FROM ${table('support_tickets')} t
       LEFT JOIN ${table('users')} u ON u.id = t.user_id
       LEFT JOIN ${table('tenants')} tn ON tn.id = t.tenant_id
       ${where}`,
      params,
    );

    const rows = await db.query(
      `SELECT
         t.id, t.subject, t.category, t.status, t.priority, t.created_at, t.updated_at,
         t.tenant_id, t.user_id, t.assigned_admin_id,
         tn.name AS tenant_name,
         u.email AS user_email, u.display_name AS user_name,
         a.email AS assigned_email, a.display_name AS assigned_name,
         (SELECT count(*)::int FROM ${table('support_messages')} m WHERE m.ticket_id = t.id) AS message_count,
         (SELECT max(m.created_at) FROM ${table('support_messages')} m WHERE m.ticket_id = t.id) AS last_message_at,
         (SELECT count(*)::int FROM ${table('support_attachments')} att WHERE att.ticket_id = t.id) AS attachment_count
       FROM ${table('support_tickets')} t
       LEFT JOIN ${table('users')} u ON u.id = t.user_id
       LEFT JOIN ${table('tenants')} tn ON tn.id = t.tenant_id
       LEFT JOIN ${table('users')} a ON a.id = t.assigned_admin_id
       ${where}
       ORDER BY t.updated_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );

    ok(res, rows.rows, paginationMeta(total.rows[0]!.count, query.page, query.limit));
  }),
);

ticketsRouter.get(
  '/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const db = requestContext.db();
    const ticket = await db.query(
      `SELECT
         t.*, tn.name AS tenant_name,
         u.email AS user_email, u.display_name AS user_name,
         a.email AS assigned_email, a.display_name AS assigned_name
       FROM ${table('support_tickets')} t
       LEFT JOIN ${table('tenants')} tn ON tn.id = t.tenant_id
       LEFT JOIN ${table('users')} u ON u.id = t.user_id
       LEFT JOIN ${table('users')} a ON a.id = t.assigned_admin_id
       WHERE t.id = $1`,
      [id],
    );
    if (!ticket.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } });
      return;
    }

    const messages = await db.query(
      `SELECT m.*, u.display_name AS author_name, u.email AS author_email
       FROM ${table('support_messages')} m
       LEFT JOIN ${table('users')} u ON u.id = m.author_id
       WHERE m.ticket_id = $1
       ORDER BY m.created_at ASC`,
      [id],
    );
    const attachments = await db.query(
      `SELECT id, ticket_id, message_id, filename, mime_type, size_bytes, data_url, created_at
       FROM ${table('support_attachments')}
       WHERE ticket_id = $1
       ORDER BY created_at ASC`,
      [id],
    );

    ok(res, {
      ...ticket.rows[0],
      messages: messages.rows,
      attachments: attachments.rows,
    });
  }),
);

const replySchema = z.object({
  body: z.string().trim().min(1).max(5000),
  attachments: z
    .array(
      z.object({
        filename: z.string().trim().min(1).max(200),
        mimeType: z.string().trim().min(1).max(120).default('image/png'),
        sizeBytes: z.number().int().nonnegative().optional(),
        dataUrl: z.string().min(20).max(5_000_000),
      }),
    )
    .max(5)
    .optional(),
});

ticketsRouter.post(
  '/:id/replies',
  validate(z.object({ id: uuid }), 'params'),
  validate(replySchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const body = req.validated.body as z.infer<typeof replySchema>;
    const db = requestContext.db();

    const exists = await db.query<{ id: string }>(
      `SELECT id FROM ${table('support_tickets')} WHERE id = $1`,
      [id],
    );
    if (!exists.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } });
      return;
    }

    const message = await db.query<{ id: string }>(
      `INSERT INTO ${table('support_messages')} (ticket_id, author_type, author_id, body)
       VALUES ($1, 'admin', $2, $3)
       RETURNING id`,
      [id, req.user!.id, body.body],
    );
    const messageId = message.rows[0]!.id;

    for (const attachment of body.attachments ?? []) {
      await db.query(
        `INSERT INTO ${table('support_attachments')}
           (ticket_id, message_id, filename, mime_type, size_bytes, data_url)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          id,
          messageId,
          attachment.filename,
          attachment.mimeType,
          attachment.sizeBytes ?? null,
          attachment.dataUrl,
        ],
      );
    }

    await db.query(
      `UPDATE ${table('support_tickets')}
       SET status = CASE WHEN status IN ('open', 'resolved') THEN 'in_progress' ELSE status END,
           assigned_admin_id = coalesce(assigned_admin_id, $2)
       WHERE id = $1`,
      [id, req.user!.id],
    );

    await logPlatformAudit(req, 'ticket.reply', 'support_ticket', id, {
      attachments: body.attachments?.length ?? 0,
    });

    ok(res, { messageId, attachments: body.attachments?.length ?? 0 }, undefined, 201);
  }),
);

const updateSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  assignedAdminId: uuid.nullable().optional(),
});

ticketsRouter.patch(
  '/:id',
  validate(z.object({ id: uuid }), 'params'),
  validate(updateSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const body = req.validated.body as z.infer<typeof updateSchema>;
    const db = requestContext.db();
    const sets: string[] = [];
    const params: unknown[] = [id];

    if (body.status !== undefined) {
      params.push(body.status);
      sets.push(`status = $${params.length}`);
    }
    if (body.priority !== undefined) {
      params.push(body.priority);
      sets.push(`priority = $${params.length}`);
    }
    if (body.assignedAdminId !== undefined) {
      params.push(body.assignedAdminId);
      sets.push(`assigned_admin_id = $${params.length}`);
    }
    if (!sets.length) {
      res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'No changes supplied' } });
      return;
    }

    const result = await db.query(
      `UPDATE ${table('support_tickets')} SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
      params,
    );
    if (!result.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } });
      return;
    }

    await logPlatformAudit(req, 'ticket.update', 'support_ticket', id, body);
    ok(res, result.rows[0]);
  }),
);
