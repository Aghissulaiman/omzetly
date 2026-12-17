import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../common/errors';
import {
  createSnapTransaction,
  expireMidtransTransaction,
  getMidtransTransactionStatus,
  getSnapTransactionStatus,
  isMidtransNotFound,
  midtransFinishUrl,
  safeCashierReturnPath,
  verifyMidtransSignature,
  type SnapTransactionPayload,
  type SnapTransactionResult,
} from '../../common/midtrans';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
import { asStringFeatures, derivePlanTier } from '../../common/plan-features';
import { withTransaction } from '../../database/transaction';
import type { MidtransWebhookInput } from './subscriptions.schema';

type PlanRow = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price_monthly: string | number;
  duration_days: number;
  features: unknown;
  is_active: boolean;
  is_featured: boolean;
  sort_order: number;
  max_purchases_per_tenant: number | null;
};

type SubscriptionRow = {
  id: string;
  tenant_id: string;
  plan_id: string;
  status: string;
  started_at: Date | string;
  current_period_end: Date | string | null;
  canceled_at: Date | string | null;
  midtrans_order_id: string | null;
  midtrans_transaction_id: string | null;
  midtrans_status: string | null;
  payment_type: string | null;
  snap_token: string | null;
  snap_redirect_url: string | null;
  price_amount: string | number | null;
  period_days: number | null;
  updated_at: Date | string;
  plan_code: string;
  plan_name: string;
  plan_description: string | null;
  plan_price_monthly: string | number;
  plan_duration_days: number;
  plan_features: unknown;
  plan_is_active: boolean;
  plan_is_featured: boolean;
  plan_sort_order: number;
};

type InvoiceStatusRow = {
  id: string;
  subscription_id: string | null;
  plan_id: string | null;
  period_days: number | null;
  amount: string | number;
  status: string;
  activated_at: Date | string | null;
  expires_at: Date | string | null;
  subscription_plan_id: string | null;
  subscription_period_days: number | null;
  subscription_order_id: string | null;
  subscription_snap_token: string | null;
};

export type SubscriptionPlan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMonthly: number;
  durationDays: number;
  features: string[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
  maxPurchasesPerTenant: number | null;
  purchasesUsed?: number;
};

export type SubscriptionPeriod = {
  invoiceId: string;
  planId: string;
  planName: string;
  amount: number;
  activatedAt: string;
  expiresAt: string;
  daysRemaining: number;
};

export type CurrentSubscription = {
  active: boolean;
  status: string;
  plan: SubscriptionPlan | null;
  startedAt: string | null;
  currentPeriodEnd: string | null;
  daysRemaining: number | null;
  orderId: string | null;
  redirectUrl: string | null;
  pending: boolean;
  priceAmount: number | null;
  periodDays: number | null;
  periods: SubscriptionPeriod[];
};

const SUBSCRIPTION_SELECT = `
  SELECT s.id, s.tenant_id, s.plan_id, s.status, s.started_at, s.current_period_end,
         s.canceled_at, s.midtrans_order_id, s.midtrans_transaction_id, s.midtrans_status,
         s.payment_type, s.snap_token, s.snap_redirect_url, s.price_amount, s.period_days,
         s.updated_at,
         p.code AS plan_code, p.name AS plan_name, p.description AS plan_description,
         p.price_monthly AS plan_price_monthly, p.duration_days AS plan_duration_days,
         p.features AS plan_features, p.is_active AS plan_is_active,
         p.is_featured AS plan_is_featured, p.sort_order AS plan_sort_order
  FROM ${table('subscriptions')} s
  JOIN ${table('plans')} p ON p.id = s.plan_id
`;

function asFeatures(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function serializePlan(row: PlanRow, purchasesUsed?: number): SubscriptionPlan {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    priceMonthly: Number(row.price_monthly),
    durationDays: row.duration_days,
    features: asFeatures(row.features),
    isActive: row.is_active,
    isFeatured: row.is_featured,
    sortOrder: row.sort_order,
    maxPurchasesPerTenant: row.max_purchases_per_tenant ?? null,
    ...(purchasesUsed !== undefined ? { purchasesUsed } : {}),
  };
}

function planFromSubscription(row: SubscriptionRow): SubscriptionPlan {
  return {
    id: row.plan_id,
    code: row.plan_code,
    name: row.plan_name,
    description: row.plan_description,
    priceMonthly: Number(row.plan_price_monthly),
    durationDays: row.plan_duration_days,
    features: asFeatures(row.plan_features),
    isActive: row.plan_is_active,
    isFeatured: row.plan_is_featured,
    sortOrder: row.plan_sort_order,
    maxPurchasesPerTenant: null,
  };
}

function toIso(value: Date | string | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function serializeSubscription(row: SubscriptionRow): CurrentSubscription {
  const periodEnd = row.current_period_end ? new Date(row.current_period_end) : null;
  const active =
    (row.status === 'active' || row.status === 'trialing') &&
    (!periodEnd || periodEnd.getTime() > Date.now());

  return {
    active,
    status: row.status,
    plan: planFromSubscription(row),
    startedAt: toIso(row.started_at),
    currentPeriodEnd: periodEnd ? periodEnd.toISOString() : null,
    daysRemaining: periodEnd
      ? Math.max(0, Math.ceil((periodEnd.getTime() - Date.now()) / 86_400_000))
      : null,
    orderId: row.midtrans_order_id,
    redirectUrl: row.snap_redirect_url,
    pending: row.status === 'pending',
    priceAmount: row.price_amount === null ? null : Number(row.price_amount),
    periodDays: row.period_days,
    periods: [],
  };
}

function emptySubscription(): CurrentSubscription {
  return {
    active: false,
    status: 'none',
    plan: null,
    startedAt: null,
    currentPeriodEnd: null,
    daysRemaining: null,
    orderId: null,
    redirectUrl: null,
    pending: false,
    priceAmount: null,
    periodDays: null,
    periods: [],
  };
}

function isCurrentlyActive(row: SubscriptionRow): boolean {
  if (row.status !== 'active' && row.status !== 'trialing') return false;
  if (!row.current_period_end) return true;
  return new Date(row.current_period_end).getTime() > Date.now();
}

export async function listPlans(tenantId?: string): Promise<SubscriptionPlan[]> {
  const db = requestContext.db();
  const result = await db.query<PlanRow>(
    `SELECT * FROM ${table('plans')}
     WHERE is_active = true
     ORDER BY sort_order ASC, price_monthly ASC`,
  );

  let usedByPlan = new Map<string, number>();
  if (tenantId) {
    const used = await db.query<{ plan_id: string; count: number }>(
      `SELECT plan_id, count(*)::int AS count
       FROM ${table('invoices')}
       WHERE tenant_id = $1 AND status = 'paid' AND plan_id IS NOT NULL
       GROUP BY plan_id`,
      [tenantId],
    );
    usedByPlan = new Map(used.rows.map((r) => [r.plan_id, Number(r.count)]));
  }

  return result.rows.map((row) => serializePlan(row, tenantId ? (usedByPlan.get(row.id) ?? 0) : undefined));
}

export async function getCurrent(tenantId: string): Promise<CurrentSubscription> {
  const db = requestContext.db();

  // A subscription whose period has passed is no longer usable. Updating the
  // row keeps the platform console accurate without a cron job.
  await db.query(
    `UPDATE ${table('subscriptions')}
     SET status = 'expired'
     WHERE tenant_id = $1
       AND status IN ('active', 'trialing', 'past_due')
       AND current_period_end IS NOT NULL
       AND current_period_end <= now()`,
    [tenantId],
  );

  const result = await db.query<SubscriptionRow>(`${SUBSCRIPTION_SELECT} WHERE s.tenant_id = $1`, [
    tenantId,
  ]);
  const row = result.rows[0];
  const base = row ? serializeSubscription(row) : emptySubscription();

  // Each paid invoice is its own active window. Periods run concurrently, so
  // trial and paid time are shown separately (not summed into one total).
  const periodsResult = await db.query<{
    invoice_id: string;
    plan_id: string | null;
    plan_name: string;
    amount: string | number;
    activated_at: Date | string;
    expires_at: Date | string;
    days_remaining: number;
  }>(
    `SELECT i.id AS invoice_id, i.plan_id, COALESCE(p.name, 'Langganan') AS plan_name, i.amount,
            i.activated_at, i.expires_at,
            GREATEST(0, CEIL(EXTRACT(EPOCH FROM (i.expires_at - now())) / 86400))::int AS days_remaining
     FROM ${table('invoices')} i
     LEFT JOIN ${table('plans')} p ON p.id = i.plan_id
     WHERE i.tenant_id = $1
       AND i.status = 'paid'
       AND i.expires_at IS NOT NULL
       AND i.expires_at > now()
     ORDER BY i.expires_at ASC`,
    [tenantId],
  );

  return {
    ...base,
    periods: periodsResult.rows.map((p) => ({
      invoiceId: p.invoice_id,
      planId: p.plan_id ?? '',
      planName: p.plan_name,
      amount: Number(p.amount),
      activatedAt: toIso(p.activated_at) ?? '',
      expiresAt: toIso(p.expires_at) ?? '',
      daysRemaining: Number(p.days_remaining),
    })),
  };
}

type CheckoutPreparation =
  | { kind: 'existing'; subscription: CurrentSubscription }
  | { kind: 'free'; subscriptionId: string; plan: PlanRow }
  | {
      kind: 'paid';
      orderId: string;
      subscriptionId: string;
      invoiceId: string;
      plan: PlanRow;
      user: { email: string; display_name: string; phone: string | null };
      amount: number;
    };

export async function startCheckout(input: {
  userId: string;
  tenantId: string;
  planId: string;
  returnTo?: string;
}) {
  const preparation = await withTransaction<CheckoutPreparation>(
    async (client) => {
      const planResult = await client.query<PlanRow>(
        `SELECT * FROM ${table('plans')} WHERE id = $1 AND is_active = true`,
        [input.planId],
      );
      const plan = planResult.rows[0];
      if (!plan) {
        throw new NotFoundError('Paket langganan');
      }

      const subscriptionResult = await client.query<SubscriptionRow>(
        `${SUBSCRIPTION_SELECT} WHERE s.tenant_id = $1 FOR UPDATE OF s`,
        [input.tenantId],
      );
      const current = subscriptionResult.rows[0];

      const renewingActive = !!(current && isCurrentlyActive(current));

      if (plan.max_purchases_per_tenant != null) {
        const used = await client.query<{ count: number }>(
          `SELECT count(*)::int AS count
           FROM ${table('invoices')}
           WHERE tenant_id = $1 AND plan_id = $2 AND status = 'paid'`,
          [input.tenantId, plan.id],
        );
        const usedCount = used.rows[0]?.count ?? 0;
        if (usedCount >= plan.max_purchases_per_tenant) {
          throw new ConflictError(
            plan.max_purchases_per_tenant === 1
              ? 'Paket ini hanya bisa dibeli 1 kali per akun.'
              : `Paket ini sudah mencapai batas pembelian (${plan.max_purchases_per_tenant}x) untuk akun ini.`,
          );
        }
      }

      if (
        current &&
        current.status === 'pending' &&
        current.midtrans_order_id &&
        current.snap_redirect_url &&
        new Date(current.updated_at).getTime() > Date.now() - 24 * 60 * 60 * 1000
      ) {
        return {
          kind: 'existing',
          subscription: serializeSubscription(current),
        };
      }

      if (current?.midtrans_order_id) {
        // A new checkout supersedes an old unpaid order. The old invoice stays
        // in payment history but a late settlement must not activate it.
        await client.query(
          `UPDATE ${table('invoices')}
           SET status = 'void'
           WHERE midtrans_order_id = $1 AND status = 'unpaid'`,
          [current.midtrans_order_id],
        );
      }

      const userResult = await client.query<{
        email: string;
        display_name: string;
        phone: string | null;
      }>(`SELECT email, display_name, phone FROM ${table('users')} WHERE id = $1`, [input.userId]);
      const user = userResult.rows[0];
      if (!user) throw new NotFoundError('Akun');

      const amount = Math.round(Number(plan.price_monthly));
      const periodDays = plan.duration_days;
      const orderId = `OMZ-${input.tenantId.slice(0, 8)}-${Date.now()}-${randomUUID()
        .replace(/-/g, '')
        .slice(0, 6)}`;
      const invoiceNumber = `INV-${new Date().toISOString().slice(0, 7).replace('-', '')}-${randomUUID()
        .replace(/-/g, '')
        .slice(0, 8)
        .toUpperCase()}`;

      const subscriptionUpsert = await client.query<{ id: string }>(
        `INSERT INTO ${table('subscriptions')}
           (tenant_id, plan_id, status, started_at, midtrans_order_id, midtrans_status,
            price_amount, period_days)
         VALUES ($1, $2, $3, now(), $4, 'pending', $5, $6)
         ON CONFLICT (tenant_id) DO UPDATE SET
           plan_id = CASE
             WHEN ${table('subscriptions')}.status = 'active'
               AND ${table('subscriptions')}.current_period_end > now()
             THEN ${table('subscriptions')}.plan_id
             ELSE EXCLUDED.plan_id
           END,
           status = CASE
             WHEN ${table('subscriptions')}.status = 'active'
               AND ${table('subscriptions')}.current_period_end > now()
             THEN 'active'
             ELSE 'pending'
           END,
           midtrans_order_id = EXCLUDED.midtrans_order_id,
           midtrans_transaction_id = NULL,
           midtrans_status = 'pending',
           payment_type = NULL,
           snap_token = NULL,
           snap_redirect_url = NULL,
           price_amount = EXCLUDED.price_amount,
           period_days = EXCLUDED.period_days,
           canceled_at = NULL,
           updated_at = now()
         RETURNING id`,
        [input.tenantId, plan.id, renewingActive ? 'active' : 'pending', orderId, amount, periodDays],
      );
      const subscriptionId = subscriptionUpsert.rows[0]!.id;

      const invoiceInsert = await client.query<{ id: string }>(
        `INSERT INTO ${table('invoices')}
           (tenant_id, subscription_id, number, amount, status, due_at, items,
            midtrans_order_id, plan_id, period_days)
         VALUES ($1, $2, $3, $4, 'unpaid', now() + interval '24 hours', $5, $6, $7, $8)
         RETURNING id`,
        [
          input.tenantId,
          subscriptionId,
          invoiceNumber,
          amount,
          JSON.stringify([{ description: `${plan.name} (${periodDays} hari)`, amount }]),
          amount > 0 ? orderId : null,
          plan.id,
          periodDays,
        ],
      );
      const invoiceId = invoiceInsert.rows[0]!.id;

      if (amount <= 0) {
        await activateSubscription(client, {
          subscriptionId,
          invoiceId,
          planId: plan.id,
          periodDays,
          amount,
          paidAt: new Date(),
          orderId: null,
          transactionId: null,
          paymentType: 'free',
          midtransStatus: 'settlement',
        });
        return { kind: 'free', subscriptionId, plan };
      }

      return {
        kind: 'paid',
        orderId,
        subscriptionId,
        invoiceId,
        plan,
        user,
        amount,
      };
    },
    { tenantId: input.tenantId, userId: input.userId },
  );

  if (preparation.kind === 'existing') {
    return {
      active: false,
      free: false,
      orderId: preparation.subscription.orderId,
      redirectUrl: preparation.subscription.redirectUrl,
      amount: preparation.subscription.priceAmount,
      plan: preparation.subscription.plan,
      subscription: preparation.subscription,
    };
  }

  if (preparation.kind === 'free') {
    const current = await getCurrent(input.tenantId);
    return {
      active: current.active,
      free: true,
      orderId: null,
      redirectUrl: null,
      amount: 0,
      plan: current.plan,
      subscription: current,
    };
  }

  const returnPath = safeCashierReturnPath(input.returnTo || "/subscription");
  const [returnPathname, returnQuery = ""] = returnPath.split("?");
  const finishParams = new URLSearchParams(returnQuery);
  finishParams.set("paid", "1");
  const pendingParams = new URLSearchParams(returnQuery);
  pendingParams.set("paid", "0");
  const finishUrl = midtransFinishUrl(`${returnPathname}?${finishParams.toString()}`);
  const pendingUrl = midtransFinishUrl(`${returnPathname}?${pendingParams.toString()}`);

  const payload: SnapTransactionPayload = {
    transaction_details: {
      order_id: preparation.orderId,
      gross_amount: preparation.amount,
    },
    item_details: [
      {
        id: preparation.plan.code,
        price: preparation.amount,
        quantity: 1,
        name: `${preparation.plan.name} (${preparation.plan.duration_days} hari)`.slice(0, 50),
      },
    ],
    customer_details: {
      first_name: preparation.user.display_name.slice(0, 50) || 'Pelanggan Omzetly',
      email: preparation.user.email,
      ...(preparation.user.phone ? { phone: preparation.user.phone } : {}),
    },
    callbacks: {
      finish: finishUrl,
      unfinish: pendingUrl,
      error: pendingUrl,
    },
    expiry: { unit: 'hours', duration: 24 },
  };

  let snap: SnapTransactionResult;
  try {
    snap = await createSnapTransaction(payload);
  } catch (error) {
    await withTransaction(
      async (client) => {
        await client.query(
          `UPDATE ${table('subscriptions')}
           SET status = 'canceled', canceled_at = now(), midtrans_status = 'create_failed'
           WHERE id = $1 AND status = 'pending'`,
          [preparation.subscriptionId],
        );
        await client.query(
          `UPDATE ${table('invoices')}
           SET status = 'void'
           WHERE id = $1 AND status = 'unpaid'`,
          [preparation.invoiceId],
        );
      },
      { tenantId: input.tenantId, userId: input.userId },
    );
    throw error;
  }

  await withTransaction(
    async (client) => {
      await client.query(
        `UPDATE ${table('subscriptions')}
         SET snap_token = $2, snap_redirect_url = $3, midtrans_status = 'pending',
             updated_at = now()
         WHERE id = $1`,
        [preparation.subscriptionId, snap.token, snap.redirect_url],
      );
    },
    { tenantId: input.tenantId, userId: input.userId },
  );

  return {
    active: false,
    free: false,
    orderId: preparation.orderId,
    redirectUrl: snap.redirect_url,
    token: snap.token,
    amount: preparation.amount,
    plan: serializePlan(preparation.plan),
  };
}

async function findInvoiceByOrderId(
  db: PoolClient,
  orderId: string,
  tenantId?: string,
): Promise<InvoiceStatusRow | undefined> {
  const params: unknown[] = [orderId];
  const clauses = ['i.midtrans_order_id = $1'];
  if (tenantId) {
    params.push(tenantId);
    clauses.push(`i.tenant_id = $${params.length}`);
  }

  const result = await db.query<InvoiceStatusRow>(
    `SELECT i.id, i.subscription_id, i.plan_id, i.period_days, i.amount, i.status,
            i.activated_at, i.expires_at,
            s.plan_id AS subscription_plan_id,
            s.period_days AS subscription_period_days,
            s.midtrans_order_id AS subscription_order_id,
            s.snap_token AS subscription_snap_token
     FROM ${table('invoices')} i
     LEFT JOIN ${table('subscriptions')} s ON s.id = i.subscription_id
     WHERE ${clauses.join(' AND ')}
     LIMIT 1`,
    params,
  );
  return result.rows[0];
}

async function activateSubscription(
  client: PoolClient,
  input: {
    subscriptionId: string;
    invoiceId: string;
    planId: string;
    periodDays: number;
    amount: number;
    paidAt: Date;
    orderId: string | null;
    transactionId: string | null;
    paymentType: string | null;
    midtransStatus: string | null;
  },
): Promise<void> {
  // Mark this invoice as paid and give it its own active window.
  await client.query(
    `UPDATE ${table('invoices')}
     SET status = 'paid', paid_at = $2, midtrans_transaction_id = $3,
         activated_at = $2,
         expires_at = $2::timestamptz + make_interval(days => $4::int)
     WHERE id = $1`,
    [input.invoiceId, input.paidAt.toISOString(), input.transactionId, input.periodDays],
  );

  // Periods run concurrently: subscription stays active until the LATEST
  // period ends. Recompute from all paid invoices (do NOT sum periods).
  await client.query(
    `UPDATE ${table('subscriptions')} s
     SET plan_id = $2,
         status = 'active',
         current_period_end = (
           SELECT MAX(i.expires_at)
           FROM ${table('invoices')} i
           WHERE i.subscription_id = s.id
             AND i.status = 'paid'
             AND i.expires_at IS NOT NULL
         ),
         canceled_at = NULL,
         midtrans_order_id = $3,
         midtrans_transaction_id = $4,
         midtrans_status = $5,
         payment_type = $6,
         snap_token = NULL,
         snap_redirect_url = NULL,
         price_amount = $7,
         period_days = $8,
         updated_at = now()
     WHERE s.id = $1`,
    [
      input.subscriptionId,
      input.planId,
      input.orderId,
      input.transactionId,
      input.midtransStatus,
      input.paymentType,
      input.amount,
      input.periodDays,
    ],
  );

  // Access tier follows the purchased plan (feature list drives LITE/ADVANCE).
  // This also keeps reports/forecasts that still read tenants.plan_tier in sync.
  const planResult = await client.query<{ features: unknown }>(
    `SELECT features FROM ${table('plans')} WHERE id = $1`,
    [input.planId],
  );
  const tier = derivePlanTier(asStringFeatures(planResult.rows[0]?.features));
  await client.query(
    `UPDATE ${table('tenants')} t
     SET plan_tier = $2
     FROM ${table('subscriptions')} s
     WHERE s.id = $1 AND t.id = s.tenant_id`,
    [input.subscriptionId, tier],
  );
}

type TransactionStatusInput = {
  transaction_status?: string;
  fraud_status?: string;
  transaction_id?: string;
  payment_type?: string;
  status_code?: string;
  gross_amount?: string;
};

/**
 * Resolve a transaction through the Core API and fall back to the Snap token
 * when Midtrans cannot find it by order_id (DANA/BI SNAP transactions behave
 * this way even after settlement).
 */
async function loadTransactionStatus(
  invoice: InvoiceStatusRow,
  orderId: string,
): Promise<TransactionStatusInput> {
  try {
    return await getMidtransTransactionStatus(orderId);
  } catch (error) {
    const snapToken =
      invoice.subscription_order_id === orderId ? invoice.subscription_snap_token : null;
    if (!snapToken || !isMidtransNotFound(error)) throw error;
    return getSnapTransactionStatus(snapToken);
  }
}

async function applyTransactionStatus(
  db: PoolClient,
  invoice: InvoiceStatusRow,
  status: TransactionStatusInput,
  orderId?: string | null,
): Promise<'paid' | 'pending' | 'canceled' | 'refunded' | 'ignored'> {
  const transactionStatus = (status.transaction_status ?? '').toLowerCase();
  const fraudStatus = (status.fraud_status ?? '').toLowerCase();
  const transactionId = status.transaction_id ?? null;
  const paymentType = status.payment_type ?? null;
  const midtransStatus = fraudStatus ? `${transactionStatus}/${fraudStatus}` : transactionStatus;

  if (!invoice.subscription_id) return 'ignored';

  const settled =
    transactionStatus === 'settlement' ||
    (transactionStatus === 'capture' && fraudStatus !== 'challenge' && fraudStatus !== 'deny');
  const denied =
    fraudStatus === 'deny' || ['deny', 'cancel', 'expire', 'failure'].includes(transactionStatus);
  const refunded = ['refund', 'partial_refund', 'chargeback'].includes(transactionStatus);

  if (settled) {
    // Idempotent: invoice already paid.
    if (invoice.status === 'paid') return 'paid';

    const planId = invoice.plan_id ?? invoice.subscription_plan_id;
    if (!planId) {
      throw new BadRequestError('Paket langganan untuk pembayaran ini tidak ditemukan.');
    }
    await activateSubscription(db, {
      subscriptionId: invoice.subscription_id,
      invoiceId: invoice.id,
      planId,
      periodDays: invoice.period_days ?? invoice.subscription_period_days ?? 30,
      amount: Number(invoice.amount),
      paidAt: new Date(),
      orderId: orderId ?? null,
      transactionId,
      paymentType,
      midtransStatus,
    });
    return 'paid';
  }

  // Don't let late expire/cancel events on a superseded (void) invoice
  // downgrade an active subscription.
  if (invoice.status === 'void') {
    return 'ignored';
  }

  if (denied) {
    await db.query(
      `UPDATE ${table('subscriptions')}
       SET status = $2, canceled_at = now(), midtrans_transaction_id = $3,
           payment_type = $4, midtrans_status = $5, snap_token = NULL,
           snap_redirect_url = NULL, updated_at = now()
       WHERE id = $1`,
      [
        invoice.subscription_id,
        transactionStatus === 'expire' ? 'expired' : 'canceled',
        transactionId,
        paymentType,
        midtransStatus,
      ],
    );
    await db.query(`UPDATE ${table('invoices')} SET status = 'void' WHERE id = $1`, [invoice.id]);
    return 'canceled';
  }

  if (refunded) {
    await db.query(
      `UPDATE ${table('subscriptions')}
       SET status = 'canceled', canceled_at = now(), midtrans_transaction_id = $2,
           payment_type = $3, midtrans_status = $4, snap_token = NULL,
           snap_redirect_url = NULL, updated_at = now()
       WHERE id = $1`,
      [invoice.subscription_id, transactionId, paymentType, midtransStatus],
    );
    await db.query(`UPDATE ${table('invoices')} SET status = 'refunded' WHERE id = $1`, [
      invoice.id,
    ]);
    return 'refunded';
  }

  if (
    transactionStatus === 'pending' ||
    transactionStatus === 'authorize' ||
    (transactionStatus === 'capture' && fraudStatus === 'challenge')
  ) {
    await db.query(
      `UPDATE ${table('subscriptions')}
       SET midtrans_transaction_id = $2, payment_type = $3, midtrans_status = $4,
           updated_at = now()
       WHERE id = $1`,
      [invoice.subscription_id, transactionId, paymentType, midtransStatus],
    );
    return 'pending';
  }

  return 'ignored';
}

export async function checkStatus(input: { tenantId: string; orderId: string }) {
  const db = requestContext.db();
  const invoice = await findInvoiceByOrderId(db, input.orderId, input.tenantId);
  if (!invoice) {
    throw new NotFoundError('Transaksi pembayaran');
  }

  // Allow re-checking void invoices too: a superseded checkout may have been
  // paid by the user on the old link (common when checkout was recreated).
  if (invoice.status === 'unpaid' || invoice.status === 'void') {
    try {
      const status = await loadTransactionStatus(invoice, input.orderId);
      await applyTransactionStatus(db, invoice, status, input.orderId);
    } catch (error) {
      // If the current order can't be resolved (e.g. not found on Midtrans),
      // fall through to self-heal scan below instead of failing hard.
      if (invoice.status !== 'void') throw error;
    }
  }

  // Self-heal: if this tenant has other recent voided invoices (superseded
  // checkouts) that were actually paid on the old Midtrans link, confirm them.
  // This fixes "paid but subscription not updated" when the user paid an old
  // checkout link after a newer checkout replaced it.
  const voided = await db.query<InvoiceStatusRow & { midtrans_order_id: string }>(
    `SELECT i.id, i.subscription_id, i.plan_id, i.period_days, i.amount, i.status,
            i.midtrans_order_id,
            s.plan_id AS subscription_plan_id,
            s.period_days AS subscription_period_days,
            s.midtrans_order_id AS subscription_order_id,
            s.snap_token AS subscription_snap_token
     FROM ${table('invoices')} i
     LEFT JOIN ${table('subscriptions')} s ON s.id = i.subscription_id
     WHERE i.tenant_id = $1
       AND i.status = 'void'
       AND i.midtrans_order_id IS NOT NULL
       AND i.subscription_id IS NOT NULL
       AND i.created_at > now() - interval '30 days'
     ORDER BY i.created_at DESC
     LIMIT 5`,
    [input.tenantId],
  );
  for (const row of voided.rows) {
    if (!row.midtrans_order_id) continue;
    try {
      const st = await loadTransactionStatus(row, row.midtrans_order_id);
      const txStatus = (st.transaction_status ?? '').toLowerCase();
      const fraud = (st.fraud_status ?? '').toLowerCase();
      const settled =
        txStatus === 'settlement' || (txStatus === 'capture' && fraud !== 'challenge' && fraud !== 'deny');
      if (settled) {
        await applyTransactionStatus(db, row, st, row.midtrans_order_id);
      }
    } catch {
      // Ignore individual lookup failures; best-effort self-heal.
    }
  }

  return getCurrent(input.tenantId);
}

export async function handleNotification(payload: MidtransWebhookInput) {
  if (
    !verifyMidtransSignature({
      orderId: payload.order_id,
      statusCode: payload.status_code,
      grossAmount: payload.gross_amount,
      signatureKey: payload.signature_key,
    })
  ) {
    throw new UnauthorizedError('Signature Midtrans tidak valid.');
  }

  const db = requestContext.db();
  const invoice = await findInvoiceByOrderId(db, payload.order_id);
  if (!invoice) {
    return { success: true, ignored: true };
  }

  if (Math.round(Number(payload.gross_amount)) !== Math.round(Number(invoice.amount))) {
    throw new BadRequestError('Jumlah pembayaran tidak sesuai.');
  }

  const transactionStatus = payload.transaction_status.toLowerCase();
  const fraudStatus = (payload.fraud_status ?? '').toLowerCase();
  const isRefund = ['refund', 'partial_refund', 'chargeback'].includes(transactionStatus);
  const isSettled =
    transactionStatus === 'settlement' ||
    (transactionStatus === 'capture' && fraudStatus !== 'challenge' && fraudStatus !== 'deny');

  // A refunded invoice is final.
  if (invoice.status === 'refunded') {
    return { success: true, ignored: true };
  }
  // A void invoice belongs to a superseded checkout. Normally ignore late
  // events, BUT if the user actually paid the old checkout link, honor the
  // settlement so the subscription still gets activated (self-heal).
  if (invoice.status === 'void' && !isSettled) {
    return { success: true, ignored: true };
  }
  if (invoice.status === 'paid' && !isRefund) {
    return { success: true, ignored: true };
  }
  if (isRefund && invoice.status !== 'paid') {
    return { success: true, ignored: true };
  }

  const result = await applyTransactionStatus(db, invoice, payload, payload.order_id);
  return { success: true, status: result };
}

export type PaymentHistoryItem = {
  id: string;
  orderId: string | null;
  invoiceNumber: string;
  amount: number;
  status: string;
  planName: string | null;
  periodDays: number | null;
  paidAt: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  paymentType: string | null;
  midtransStatus: string | null;
};

export async function listPaymentHistory(tenantId: string): Promise<PaymentHistoryItem[]> {
  const db = requestContext.db();
  const result = await db.query<{
    id: string;
    number: string;
    amount: string | number;
    status: string;
    midtrans_order_id: string | null;
    midtrans_transaction_id: string | null;
    paid_at: Date | string | null;
    activated_at: Date | string | null;
    expires_at: Date | string | null;
    created_at: Date | string;
    period_days: number | null;
    plan_name: string | null;
    payment_type: string | null;
    midtrans_status: string | null;
  }>(
    `SELECT i.id, i.number, i.amount, i.status, i.midtrans_order_id, i.midtrans_transaction_id,
            i.paid_at, i.activated_at, i.expires_at, i.created_at, i.period_days,
            p.name AS plan_name,
            s.payment_type, s.midtrans_status
     FROM ${table('invoices')} i
     LEFT JOIN ${table('plans')} p ON p.id = i.plan_id
     LEFT JOIN ${table('subscriptions')} s ON s.id = i.subscription_id
     WHERE i.tenant_id = $1
     ORDER BY i.created_at DESC
     LIMIT 50`,
    [tenantId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    orderId: row.midtrans_order_id,
    invoiceNumber: row.number,
    amount: Number(row.amount),
    status: row.status,
    planName: row.plan_name,
    periodDays: row.period_days,
    paidAt: toIso(row.paid_at),
    activatedAt: toIso(row.activated_at),
    expiresAt: toIso(row.expires_at),
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
    paymentType: row.payment_type,
    midtransStatus: row.midtrans_status,
  }));
}

export async function cancelPending(tenantId: string) {
  const db = requestContext.db();
  const result = await db.query<{
    id: string;
    status: string;
    midtrans_order_id: string | null;
  }>(
    `SELECT id, status, midtrans_order_id
     FROM ${table('subscriptions')}
     WHERE tenant_id = $1
     FOR UPDATE`,
    [tenantId],
  );
  const subscription = result.rows[0];
  if (!subscription || subscription.status !== 'pending' || !subscription.midtrans_order_id) {
    return { success: true, cancelled: false, active: false };
  }

  const orderId = subscription.midtrans_order_id;
  const invoice = await findInvoiceByOrderId(db, orderId, tenantId);
  let transactionStatus: string | undefined;

  try {
    const status = invoice
      ? await loadTransactionStatus(invoice, orderId)
      : await getMidtransTransactionStatus(orderId);
    transactionStatus = status.transaction_status?.toLowerCase();
    if ((transactionStatus === 'settlement' || transactionStatus === 'capture') && invoice) {
      await applyTransactionStatus(db, invoice, status, orderId);
      return {
        success: true,
        cancelled: false,
        active: true,
        message: 'Pembayaran sudah diterima. Langganan Anda sedang diaktifkan.',
      };
    }
  } catch {
    // The order may not exist yet or the status call may be unavailable. The
    // expire call below is still safe for an unpaid order.
  }

  if (
    transactionStatus === 'pending' ||
    transactionStatus === 'authorize' ||
    transactionStatus === undefined
  ) {
    try {
      await expireMidtransTransaction(orderId);
    } catch {
      // A channel that cannot be looked up by order_id (e.g. DANA) may also
      // reject the expire call. The local invoice is voided below so a late
      // settlement cannot activate it.
    }
  }

  await db.query(
    `UPDATE ${table('subscriptions')}
     SET status = 'canceled', canceled_at = now(), midtrans_status = 'cancel',
         snap_token = NULL, snap_redirect_url = NULL, updated_at = now()
     WHERE id = $1`,
    [subscription.id],
  );
  if (invoice) {
    await db.query(
      `UPDATE ${table('invoices')}
       SET status = 'void'
       WHERE id = $1 AND status = 'unpaid'`,
      [invoice.id],
    );
  }

  return { success: true, cancelled: true, active: false };
}
