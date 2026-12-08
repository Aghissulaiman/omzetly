import { Router } from 'express';
import { asyncHandler, ok } from '../../common/http';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';

export const overviewRouter = Router();

overviewRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const db = requestContext.db();

    const totals = await db.query<{
      tenants: number;
      active_tenants: number;
      suspended_tenants: number;
      users: number;
      active_users: number;
      new_users_30d: number;
      dau: number;
      mau: number;
      gmv: number;
      transactions: number;
      paid_revenue: number;
    }>(
      `SELECT
         (SELECT count(*)::int FROM ${table('tenants')}) AS tenants,
         (SELECT count(*)::int FROM ${table('tenants')} WHERE status = 'active') AS active_tenants,
         (SELECT count(*)::int FROM ${table('tenants')} WHERE status = 'suspended') AS suspended_tenants,
         (SELECT count(*)::int FROM ${table('users')}) AS users,
         (SELECT count(*)::int FROM ${table('users')} WHERE status = 'active') AS active_users,
         (SELECT count(*)::int FROM ${table('users')} WHERE created_at >= now() - interval '30 days') AS new_users_30d,
         (SELECT count(DISTINCT user_id)::int FROM ${table('user_login_events')} WHERE occurred_at >= now() - interval '24 hours') AS dau,
         (SELECT count(DISTINCT user_id)::int FROM ${table('user_login_events')} WHERE occurred_at >= now() - interval '30 days') AS mau,
         (SELECT coalesce(sum(total_amount), 0)::float8 FROM ${table('sales')} WHERE status = 'completed') AS gmv,
         (SELECT count(*)::int FROM ${table('sales')} WHERE status = 'completed') AS transactions,
         (SELECT coalesce(sum(amount), 0)::float8 FROM ${table('invoices')} WHERE status = 'paid') AS paid_revenue`,
    );

    const retention = await db.query<{
      cohort_size: number;
      retained: number;
      retention_rate: number;
    }>(
      `WITH cohort AS (
         SELECT DISTINCT user_id
         FROM ${table('user_login_events')}
         WHERE occurred_at >= now() - interval '60 days'
           AND occurred_at < now() - interval '30 days'
       ), returned AS (
         SELECT DISTINCT user_id
         FROM ${table('user_login_events')}
         WHERE occurred_at >= now() - interval '30 days'
       )
       SELECT
         (SELECT count(*)::int FROM cohort) AS cohort_size,
         (SELECT count(*)::int FROM cohort c JOIN returned r USING (user_id)) AS retained,
         CASE
           WHEN (SELECT count(*) FROM cohort) = 0 THEN 0
           ELSE round(
             100.0 * (SELECT count(*) FROM cohort c JOIN returned r USING (user_id))
             / (SELECT count(*) FROM cohort),
             1
           )
         END::float8 AS retention_rate`,
    );

    const growth = await db.query<{ date: string; new_users: number; active_users: number }>(
      `WITH days AS (
         SELECT generate_series(current_date - interval '29 days', current_date, interval '1 day')::date AS day
       )
       SELECT
         to_char(d.day, 'YYYY-MM-DD') AS date,
         (SELECT count(*)::int FROM ${table('users')} u WHERE u.created_at::date = d.day) AS new_users,
         (SELECT count(DISTINCT e.user_id)::int FROM ${table('user_login_events')} e WHERE e.occurred_at::date = d.day) AS active_users
       FROM days d
       ORDER BY d.day`,
    );

    const transactions = await db.query<{
      date: string;
      total: number;
      transactions: number;
    }>(
      `WITH days AS (
         SELECT generate_series(current_date - interval '29 days', current_date, interval '1 day')::date AS day
       )
       SELECT
         to_char(d.day, 'YYYY-MM-DD') AS date,
         coalesce(sum(s.total_amount), 0)::float8 AS total,
         count(s.id)::int AS transactions
       FROM days d
       LEFT JOIN ${table('sales')} s
         ON s.status = 'completed' AND s.sold_at::date = d.day
       GROUP BY d.day
       ORDER BY d.day`,
    );

    const topTenants = await db.query<{
      id: string;
      name: string;
      status: string;
      gmv: number;
      transactions: number;
    }>(
      `SELECT
         t.id, t.name, t.status,
         coalesce(sum(s.total_amount), 0)::float8 AS gmv,
         count(s.id)::int AS transactions
       FROM ${table('tenants')} t
       LEFT JOIN ${table('sales')} s
         ON s.tenant_id = t.id AND s.status = 'completed'
       GROUP BY t.id
       ORDER BY gmv DESC
       LIMIT 6`,
    );

    const plans = await db.query<{
      code: string;
      name: string;
      price: number;
      subscriptions: number;
    }>(
      `SELECT
         p.code, p.name, p.price_monthly::float8 AS price,
         count(s.id)::int AS subscriptions
       FROM ${table('plans')} p
       LEFT JOIN ${table('subscriptions')} s
         ON s.plan_id = p.id AND s.status IN ('active', 'trialing')
       GROUP BY p.id
       ORDER BY p.price_monthly ASC`,
    );

    const totalsRow = totals.rows[0]!;
    const retentionRow = retention.rows[0]!;
    ok(res, {
      totals: {
        ...totalsRow,
        retentionRate: retentionRow.retention_rate,
        cohortSize: retentionRow.cohort_size,
        retainedUsers: retentionRow.retained,
        arpu: totalsRow.active_tenants
          ? Math.round(totalsRow.paid_revenue / totalsRow.active_tenants)
          : 0,
      },
      growth: growth.rows,
      transactions: transactions.rows,
      topTenants: topTenants.rows,
      plans: plans.rows,
    });
  }),
);
