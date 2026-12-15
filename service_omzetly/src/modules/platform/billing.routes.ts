import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, paginationMeta } from '../../common/http';
import { paginationQuery, uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { validate } from '../../middleware/validate';
import { asStringFeatures, derivePlanTier } from '../../common/plan-features';
import { logPlatformAudit } from './platform-audit';

export const billingRouter = Router();

billingRouter.get(
  '/summary',
  asyncHandler(async (_req, res) => {
    const db = requestContext.db();
    const totals = await db.query<{
      mrr: number;
      active_subscriptions: number;
      trialing_subscriptions: number;
      past_due_subscriptions: number;
      canceled_subscriptions: number;
      pending_subscriptions: number;
      expired_subscriptions: number;
      paid_revenue: number;
      outstanding: number;
      unpaid_invoices: number;
      paid_invoices: number;
    }>(
      `SELECT
         (SELECT coalesce(sum(p.price_monthly * 30.0 / p.duration_days), 0)::float8
          FROM ${table('subscriptions')} s JOIN ${table('plans')} p ON p.id = s.plan_id
          WHERE s.status = 'active') AS mrr,
         (SELECT count(*)::int FROM ${table('subscriptions')} WHERE status = 'active') AS active_subscriptions,
         (SELECT count(*)::int FROM ${table('subscriptions')} WHERE status = 'trialing') AS trialing_subscriptions,
         (SELECT count(*)::int FROM ${table('subscriptions')} WHERE status = 'past_due') AS past_due_subscriptions,
         (SELECT count(*)::int FROM ${table('subscriptions')} WHERE status = 'canceled') AS canceled_subscriptions,
         (SELECT count(*)::int FROM ${table('subscriptions')} WHERE status = 'pending') AS pending_subscriptions,
         (SELECT count(*)::int FROM ${table('subscriptions')} WHERE status = 'expired') AS expired_subscriptions,
         (SELECT coalesce(sum(amount), 0)::float8 FROM ${table('invoices')} WHERE status = 'paid') AS paid_revenue,
         (SELECT coalesce(sum(amount), 0)::float8 FROM ${table('invoices')} WHERE status IN ('unpaid', 'draft')) AS outstanding,
         (SELECT count(*)::int FROM ${table('invoices')} WHERE status = 'unpaid') AS unpaid_invoices,
         (SELECT count(*)::int FROM ${table('invoices')} WHERE status = 'paid') AS paid_invoices`,
    );

    const revenue = await db.query<{ month: string; revenue: number; invoices: number }>(
      `WITH months AS (
         SELECT generate_series(
           date_trunc('month', current_date) - interval '11 months',
           date_trunc('month', current_date),
           interval '1 month'
         ) AS month
       )
       SELECT
         to_char(m.month, 'YYYY-MM') AS month,
         coalesce(sum(i.amount), 0)::float8 AS revenue,
         count(i.id)::int AS invoices
       FROM months m
       LEFT JOIN ${table('invoices')} i
         ON i.status = 'paid' AND date_trunc('month', i.paid_at) = m.month
       GROUP BY m.month
       ORDER BY m.month`,
    );

    const plans = await db.query<{
      code: string;
      name: string;
      price: number;
      subscriptions: number;
      mrr: number;
    }>(
      `SELECT p.code, p.name, p.price_monthly::float8 AS price,
         count(s.id)::int AS subscriptions,
         (count(s.id) * p.price_monthly * 30.0 / p.duration_days)::float8 AS mrr
       FROM ${table('plans')} p
       LEFT JOIN ${table('subscriptions')} s ON s.plan_id = p.id AND s.status = 'active'
       GROUP BY p.id
       ORDER BY p.sort_order ASC, p.price_monthly ASC`,
    );

    const invoiceStatus = await db.query<{ status: string; count: number; amount: number }>(
      `SELECT status, count(*)::int AS count, coalesce(sum(amount), 0)::float8 AS amount
       FROM ${table('invoices')} GROUP BY status`,
    );

    const row = totals.rows[0]!;
    ok(res, {
      mrr: row.mrr,
      arr: row.mrr * 12,
      activeSubscriptions: row.active_subscriptions,
      trialingSubscriptions: row.trialing_subscriptions,
      pastDueSubscriptions: row.past_due_subscriptions,
      canceledSubscriptions: row.canceled_subscriptions,
      pendingSubscriptions: row.pending_subscriptions,
      expiredSubscriptions: row.expired_subscriptions,
      paidRevenue: row.paid_revenue,
      outstanding: row.outstanding,
      unpaidInvoices: row.unpaid_invoices,
      paidInvoices: row.paid_invoices,
      revenue: revenue.rows,
      plans: plans.rows,
      invoiceStatus: Object.fromEntries(
        invoiceStatus.rows.map((item) => [item.status, { count: item.count, amount: item.amount }]),
      ),
    });
  }),
);

billingRouter.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    const db = requestContext.db();
    const plans = await db.query(
      `SELECT p.*, p.price_monthly::float8 AS price_monthly,
         (SELECT count(*)::int FROM ${table('subscriptions')} s
          WHERE s.plan_id = p.id AND s.status IN ('active', 'trialing')) AS subscriber_count
       FROM ${table('plans')} p
       ORDER BY p.sort_order ASC, p.price_monthly ASC`,
    );
    ok(res, plans.rows);
  }),
);

const planCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(240).nullable().optional(),
  priceMonthly: z.coerce.number().min(0),
  durationDays: z.coerce.number().int().positive().max(3660).default(30),
  features: z.array(z.string().trim().min(1).max(160)).max(200).default([]),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  maxPurchasesPerTenant: z.coerce.number().int().positive().max(9999).nullable().optional(),
});

const planUpdateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/)
    .optional(),
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(240).nullable().optional(),
  priceMonthly: z.coerce.number().min(0).optional(),
  durationDays: z.coerce.number().int().positive().max(3660).optional(),
  features: z.array(z.string().trim().min(1).max(160)).max(200).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  maxPurchasesPerTenant: z.coerce.number().int().positive().max(9999).nullable().optional(),
});

billingRouter.post(
  '/plans',
  validate(planCreateSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof planCreateSchema>;
    const db = requestContext.db();
    const result = await db.query(
      `INSERT INTO ${table('plans')}
         (code, name, description, price_monthly, duration_days, features,
          is_active, is_featured, sort_order, max_purchases_per_tenant)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [
        body.code,
        body.name,
        body.description ?? null,
        body.priceMonthly,
        body.durationDays,
        JSON.stringify(body.features),
        body.isActive,
        body.isFeatured,
        body.sortOrder,
        body.maxPurchasesPerTenant ?? null,
      ],
    );
    await logPlatformAudit(req, 'plan.create', 'plan', result.rows[0].id, {
      code: body.code,
    });
    ok(res, result.rows[0], undefined, 201);
  }),
);

billingRouter.patch(
  '/plans/:id',
  validate(z.object({ id: uuid }), 'params'),
  validate(planUpdateSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const body = req.validated.body as z.infer<typeof planUpdateSchema>;
    const params: unknown[] = [id];
    const sets: string[] = [];
    const mapping: Record<string, string> = {
      code: 'code',
      name: 'name',
      description: 'description',
      priceMonthly: 'price_monthly',
      durationDays: 'duration_days',
      isActive: 'is_active',
      isFeatured: 'is_featured',
      sortOrder: 'sort_order',
      maxPurchasesPerTenant: 'max_purchases_per_tenant',
    };
    for (const [key, column] of Object.entries(mapping)) {
      const value = (body as Record<string, unknown>)[key];
      if (value !== undefined) {
        params.push(value);
        sets.push(`${column} = $${params.length}`);
      }
    }
    if (body.features !== undefined) {
      params.push(JSON.stringify(body.features));
      sets.push(`features = $${params.length}`);
    }
    if (!sets.length) {
      res.status(400).json({
        success: false,
        error: { code: 'BAD_REQUEST', message: 'No changes supplied' },
      });
      return;
    }
    const result = await requestContext
      .db()
      .query(`UPDATE ${table('plans')} SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
    if (!result.rows[0]) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Plan not found' },
      });
      return;
    }

    // Editing a plan's features should immediately affect existing subscribers:
    // keep tenants.plan_tier (used by reports/forecasts) aligned with the plan.
    const updatedPlan = result.rows[0];
    const tier = derivePlanTier(asStringFeatures(updatedPlan.features));
    await requestContext.db().query(
      `UPDATE ${table('tenants')} t
       SET plan_tier = $2
       FROM ${table('subscriptions')} s
       WHERE s.tenant_id = t.id
         AND s.plan_id = $1
         AND s.status IN ('active', 'trialing')
         AND (s.current_period_end IS NULL OR s.current_period_end > now())`,
      [id, tier],
    );

    await logPlatformAudit(req, 'plan.update', 'plan', id, body);
    ok(res, result.rows[0]);
  }),
);

const subscriptionListSchema = paginationQuery.extend({
  status: z.enum(['trialing', 'active', 'past_due', 'canceled', 'pending', 'expired']).optional(),
  planId: uuid.optional(),
  tenantId: uuid.optional(),
});

billingRouter.get(
  '/subscriptions',
  validate(subscriptionListSchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as z.infer<typeof subscriptionListSchema>;
    const params: unknown[] = [];
    const clauses: string[] = [];
    if (query.status) {
      params.push(query.status);
      clauses.push(`s.status = $${params.length}`);
    }
    if (query.planId) {
      params.push(query.planId);
      clauses.push(`s.plan_id = $${params.length}`);
    }
    if (query.tenantId) {
      params.push(query.tenantId);
      clauses.push(`s.tenant_id = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      clauses.push(`(t.name ILIKE $${params.length} OR p.name ILIKE $${params.length})`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;
    const db = requestContext.db();

    const total = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count
       FROM ${table('subscriptions')} s
       JOIN ${table('tenants')} t ON t.id = s.tenant_id
       JOIN ${table('plans')} p ON p.id = s.plan_id
       ${where}`,
      params,
    );
    const rows = await db.query(
      `SELECT s.id, s.tenant_id, t.name AS tenant_name, s.plan_id, p.code AS plan_code,
         p.name AS plan_name, p.price_monthly::float8 AS price_monthly,
         s.status, s.started_at, s.current_period_end, s.canceled_at,
         s.price_amount::float8 AS price_amount, s.period_days,
         s.midtrans_order_id, s.midtrans_status
       FROM ${table('subscriptions')} s
       JOIN ${table('tenants')} t ON t.id = s.tenant_id
       JOIN ${table('plans')} p ON p.id = s.plan_id
       ${where}
       ORDER BY s.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );
    ok(res, rows.rows, paginationMeta(total.rows[0]!.count, query.page, query.limit));
  }),
);

billingRouter.get(
  '/subscriptions/:id',
  validate(z.object({ id: uuid }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const db = requestContext.db();
    const result = await db.query(
      `SELECT s.id, s.tenant_id, t.name AS tenant_name, s.plan_id, p.code AS plan_code,
         p.name AS plan_name, p.price_monthly::float8 AS price_monthly,
         s.status, s.started_at, s.current_period_end, s.canceled_at,
         s.price_amount::float8 AS price_amount, s.period_days,
         s.midtrans_order_id, s.midtrans_status
       FROM ${table('subscriptions')} s
       JOIN ${table('tenants')} t ON t.id = s.tenant_id
       JOIN ${table('plans')} p ON p.id = s.plan_id
       WHERE s.id = $1`,
      [id],
    );
    if (!result.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Subscription not found' } });
      return;
    }
    ok(res, result.rows[0]);
  }),
);

const subscriptionUpdateSchema = z.object({
  planId: uuid.optional(),
  status: z.enum(['trialing', 'active', 'past_due', 'canceled', 'pending', 'expired']).optional(),
  currentPeriodEnd: z.coerce.date().nullable().optional(),
  periodDays: z.coerce.number().int().positive().max(3660).optional(),
  reason: z.string().trim().min(3).max(500).optional(),
});

billingRouter.patch(
  '/subscriptions/:id',
  validate(z.object({ id: uuid }), 'params'),
  validate(subscriptionUpdateSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const body = req.validated.body as z.infer<typeof subscriptionUpdateSchema>;
    if ((body.status === 'canceled' || body.status === 'active' || body.status === 'trialing') && !body.reason) {
      res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Alasan wajib diisi saat mengubah status langganan' } });
      return;
    }
    const params: unknown[] = [id];
    const sets: string[] = [];
    if (body.planId !== undefined) {
      params.push(body.planId);
      sets.push(`plan_id = $${params.length}`);
    }
    if (body.status !== undefined) {
      params.push(body.status);
      sets.push(`status = $${params.length}`);
      if (body.status === 'canceled') {
        sets.push('canceled_at = now()');
      } else if (body.status === 'active' || body.status === 'trialing') {
        sets.push('canceled_at = null');
      }
    }
    if (body.periodDays !== undefined) {
      params.push(body.periodDays);
      sets.push(`period_days = $${params.length}::int`);
      sets.push(`started_at = now()`);
      sets.push(`current_period_end = now() + ($${params.length}::int * interval '1 day')`);
    } else if (body.currentPeriodEnd !== undefined) {
      params.push(body.currentPeriodEnd);
      sets.push(`current_period_end = $${params.length}`);
    }
    if (!sets.length) {
      res
        .status(400)
        .json({ success: false, error: { code: 'BAD_REQUEST', message: 'No changes supplied' } });
      return;
    }
    const result = await requestContext
      .db()
      .query(
        `UPDATE ${table('subscriptions')} SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
        params,
      );
    if (!result.rows[0]) {
      res
        .status(404)
        .json({ success: false, error: { code: 'NOT_FOUND', message: 'Subscription not found' } });
      return;
    }

    // Switching a subscription's plan must also switch the tenant's feature
    // tier so the cashier shell, reports, and forecasts follow the new plan.
    if (body.planId !== undefined) {
      const planRow = await requestContext
        .db()
        .query<{ features: unknown }>(`SELECT features FROM ${table('plans')} WHERE id = $1`, [
          body.planId,
        ]);
      const tier = derivePlanTier(asStringFeatures(planRow.rows[0]?.features));
      await requestContext.db().query(
        `UPDATE ${table('tenants')} t
         SET plan_tier = $2
         FROM ${table('subscriptions')} s
         WHERE s.id = $1 AND t.id = s.tenant_id`,
        [id, tier],
      );
    }

    await logPlatformAudit(req, 'subscription.update', 'subscription', id, body);
    ok(res, result.rows[0]);
  }),
);

const subscriptionCreateSchema = z.object({
  tenantId: uuid,
  planId: uuid,
  periodDays: z.coerce.number().int().positive().max(3660).optional(),
  reason: z.string().trim().min(3).max(500),
  status: z.enum(['active', 'trialing', 'pending']).default('active'),
});

billingRouter.post(
  '/subscriptions',
  validate(subscriptionCreateSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof subscriptionCreateSchema>;
    const db = requestContext.db();
    const plan = await db.query<{ id: string; price_monthly: number; duration_days: number; features: unknown }>(
      `SELECT id, price_monthly::float8 AS price_monthly, duration_days, features FROM ${table('plans')} WHERE id = $1`,
      [body.planId],
    );
    if (!plan.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Plan not found' } });
      return;
    }
    const tenant = await db.query<{ id: string }>(`SELECT id FROM ${table('tenants')} WHERE id = $1`, [body.tenantId]);
    if (!tenant.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tenant not found' } });
      return;
    }
    const periodDays = body.periodDays ?? Number(plan.rows[0].duration_days ?? 30);
    const result = await db.query(
      `INSERT INTO ${table('subscriptions')}
         (tenant_id, plan_id, status, started_at, current_period_end, price_amount, period_days, canceled_at, midtrans_order_id, midtrans_status)
       VALUES ($1, $2, $3, now(), now() + ($4::int * interval '1 day'), $5, $4::int, null, null, null)
       ON CONFLICT (tenant_id) DO UPDATE SET
         plan_id = EXCLUDED.plan_id,
         status = EXCLUDED.status,
         started_at = now(),
         current_period_end = now() + ($4::int * interval '1 day'),
         price_amount = EXCLUDED.price_amount,
         period_days = EXCLUDED.period_days,
         canceled_at = null,
         updated_at = now()
       RETURNING *`,
      [body.tenantId, body.planId, body.status, periodDays, plan.rows[0].price_monthly],
    );
    const row = result.rows[0];
    // align tenant tier for active/trialing
    if (body.status === 'active' || body.status === 'trialing') {
      const tier = derivePlanTier(asStringFeatures(plan.rows[0].features));
      await db.query(`UPDATE ${table('tenants')} SET plan_tier = $2 WHERE id = $1`, [body.tenantId, tier]);
    }
    await logPlatformAudit(req, 'subscription.create', 'subscription', row.id, {
      tenantId: body.tenantId, planId: body.planId, periodDays, reason: body.reason, status: body.status,
    });
    ok(res, row, undefined, 201);
  }),
);

billingRouter.delete(
  '/subscriptions/:id',
  validate(z.object({ id: uuid }), 'params'),
  validate(z.object({ reason: z.string().trim().min(3).max(500) })),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const { reason } = req.validated.body as { reason: string };
    const db = requestContext.db();
    const existing = await db.query<{ id: string; tenant_id: string }>(`SELECT id, tenant_id FROM ${table('subscriptions')} WHERE id = $1`, [id]);
    if (!existing.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Subscription not found' } });
      return;
    }
    await db.query(`DELETE FROM ${table('subscriptions')} WHERE id = $1`, [id]);
    await logPlatformAudit(req, 'subscription.delete', 'subscription', id, { reason, tenantId: existing.rows[0].tenant_id });
    ok(res, { id, deleted: true });
  }),
);

const invoiceListSchema = paginationQuery.extend({
  status: z.enum(['draft', 'unpaid', 'paid', 'void', 'refunded']).optional(),
});

billingRouter.get(
  '/invoices',
  validate(invoiceListSchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as z.infer<typeof invoiceListSchema>;
    const params: unknown[] = [];
    const clauses: string[] = [];
    if (query.status) {
      params.push(query.status);
      clauses.push(`i.status = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      clauses.push(`(i.number ILIKE $${params.length} OR t.name ILIKE $${params.length})`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;
    const db = requestContext.db();
    const total = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM ${table('invoices')} i
       JOIN ${table('tenants')} t ON t.id = i.tenant_id ${where}`,
      params,
    );
    const rows = await db.query(
      `SELECT i.id, i.number, i.tenant_id, t.name AS tenant_name,
         i.amount::float8 AS amount, i.status, i.issued_at, i.due_at, i.paid_at,
         i.plan_id, p.name AS plan_name, i.midtrans_order_id, i.period_days
       FROM ${table('invoices')} i
       JOIN ${table('tenants')} t ON t.id = i.tenant_id
       LEFT JOIN ${table('plans')} p ON p.id = i.plan_id
       ${where}
       ORDER BY i.issued_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );
    ok(res, rows.rows, paginationMeta(total.rows[0]!.count, query.page, query.limit));
  }),
);

const invoiceUpdateSchema = z.object({
  status: z.enum(['draft', 'unpaid', 'paid', 'void', 'refunded']),
});

billingRouter.patch(
  '/invoices/:id',
  validate(z.object({ id: uuid }), 'params'),
  validate(invoiceUpdateSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const { status } = req.validated.body as z.infer<typeof invoiceUpdateSchema>;
    const result = await requestContext.db().query(
      `UPDATE ${table('invoices')}
       SET status = $2, paid_at = CASE WHEN $2 = 'paid' THEN coalesce(paid_at, now()) ELSE NULL END
       WHERE id = $1 RETURNING *`,
      [id, status],
    );
    if (!result.rows[0]) {
      res
        .status(404)
        .json({ success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found' } });
      return;
    }
    await logPlatformAudit(req, 'invoice.update', 'invoice', id, { status });
    ok(res, result.rows[0]);
  }),
);

billingRouter.get(
  '/tenant-omzet',
  validate(paginationQuery, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.validated.query as z.infer<typeof paginationQuery>;
    const params: unknown[] = [];
    const clauses: string[] = [];
    if (query.search) {
      params.push(`%${query.search}%`);
      clauses.push(
        `(t.name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.display_name ILIKE $${params.length})`,
      );
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;
    const db = requestContext.db();

    const total = await db.query<{ count: number }>(
      `SELECT count(DISTINCT t.id)::int AS count
       FROM ${table('tenants')} t
       LEFT JOIN ${table('tenant_memberships')} m ON m.tenant_id = t.id AND m.role = 'owner'
       LEFT JOIN ${table('users')} u ON u.id = m.user_id
       ${where}`,
      params,
    );

    const rows = await db.query(
      `SELECT
         t.id AS tenant_id,
         t.name AS tenant_name,
         t.status AS tenant_status,
         u.id AS owner_user_id,
         u.display_name AS owner_name,
         u.email AS owner_email,
         (SELECT count(*)::int FROM ${table('sales')} s WHERE s.tenant_id = t.id AND s.status = 'completed') AS sales_count,
         (SELECT coalesce(sum(s.total_amount), 0)::float8 FROM ${table('sales')} s WHERE s.tenant_id = t.id AND s.status = 'completed') AS total_omzet,
         (SELECT coalesce(sum(s.total_amount), 0)::float8 FROM ${table('sales')} s WHERE s.tenant_id = t.id AND s.status = 'completed' AND s.sold_at >= date_trunc('month', now())) AS omzet_month,
         (SELECT coalesce(sum(s.total_amount), 0)::float8 FROM ${table('sales')} s WHERE s.tenant_id = t.id AND s.status = 'completed' AND s.sold_at::date = current_date) AS omzet_today,
         (SELECT max(s.sold_at) FROM ${table('sales')} s WHERE s.tenant_id = t.id AND s.status = 'completed') AS last_sale_at
       FROM ${table('tenants')} t
       LEFT JOIN ${table('tenant_memberships')} m ON m.tenant_id = t.id AND m.role = 'owner'
       LEFT JOIN ${table('users')} u ON u.id = m.user_id
       ${where}
       ORDER BY total_omzet DESC, t.name ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, offset],
    );

    ok(res, rows.rows, paginationMeta(total.rows[0]!.count, query.page, query.limit));
  }),
);

billingRouter.get(
  '/promo-codes',
  asyncHandler(async (_req, res) => {
    const rows = await requestContext.db().query(
      `SELECT *, discount_value::float8 AS discount_value
       FROM ${table('promo_codes')}
       ORDER BY created_at DESC`,
    );
    ok(res, rows.rows);
  }),
);

const promoSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_-]+$/),
  description: z.string().trim().max(240).nullable().optional(),
  discountType: z.enum(['percent', 'fixed']),
  discountValue: z.coerce.number().positive(),
  maxUses: z.coerce.number().int().positive().nullable().optional(),
  validUntil: z.coerce.date().nullable().optional(),
  isActive: z.boolean().default(true),
});

billingRouter.post(
  '/promo-codes',
  validate(promoSchema),
  asyncHandler(async (req, res) => {
    const body = req.validated.body as z.infer<typeof promoSchema>;
    const result = await requestContext.db().query(
      `INSERT INTO ${table('promo_codes')}
         (code, description, discount_type, discount_value, max_uses, valid_until, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        body.code,
        body.description ?? null,
        body.discountType,
        body.discountValue,
        body.maxUses ?? null,
        body.validUntil ?? null,
        body.isActive,
      ],
    );
    await logPlatformAudit(req, 'promo.create', 'promo_code', result.rows[0].id, {
      code: body.code,
    });
    ok(res, result.rows[0], undefined, 201);
  }),
);

const promoUpdateSchema = promoSchema.partial();

billingRouter.patch(
  '/promo-codes/:id',
  validate(z.object({ id: uuid }), 'params'),
  validate(promoUpdateSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.validated.params as { id: string };
    const body = req.validated.body as z.infer<typeof promoUpdateSchema>;
    const params: unknown[] = [id];
    const sets: string[] = [];
    const mapping: Record<string, string> = {
      code: 'code',
      description: 'description',
      discountType: 'discount_type',
      discountValue: 'discount_value',
      maxUses: 'max_uses',
      validUntil: 'valid_until',
      isActive: 'is_active',
    };
    for (const [key, column] of Object.entries(mapping)) {
      const value = (body as Record<string, unknown>)[key];
      if (value !== undefined) {
        params.push(value);
        sets.push(`${column} = $${params.length}`);
      }
    }
    if (!sets.length) {
      res
        .status(400)
        .json({ success: false, error: { code: 'BAD_REQUEST', message: 'No changes supplied' } });
      return;
    }
    const result = await requestContext
      .db()
      .query(
        `UPDATE ${table('promo_codes')} SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
        params,
      );
    if (!result.rows[0]) {
      res
        .status(404)
        .json({ success: false, error: { code: 'NOT_FOUND', message: 'Promo code not found' } });
      return;
    }
    await logPlatformAudit(req, 'promo.update', 'promo_code', id, body);
    ok(res, result.rows[0]);
  }),
);
