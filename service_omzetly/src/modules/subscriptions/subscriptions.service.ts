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
  verifyMidtransSignature,
  type SnapTransactionPayload,
  type SnapTransactionResult,
} from '../../common/midtrans';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';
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

function serializePlan(row: PlanRow): SubscriptionPlan {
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
  };
}

function isCurrentlyActive(row: SubscriptionRow): boolean {
  if (row.status !== 'active' && row.status !== 'trialing') return false;
  if (!row.current_period_end) return true;
  return new Date(row.current_period_end).getTime() > Date.now();
}

export async function listPlans(): Promise<SubscriptionPlan[]> {
  const result = await requestContext.db().query<PlanRow>(
    `SELECT * FROM ${table('plans')}
     WHERE is_active = true
     ORDER BY sort_order ASC, price_monthly ASC`,
  );
  return result.rows.map(serializePlan);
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
  return row ? serializeSubscription(row) : emptySubscription();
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

export async function startCheckout(input: { userId: string; tenantId: string; planId: string }) {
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

      if (current && isCurrentlyActive(current)) {
        throw new ConflictError(
          'Langganan Anda masih aktif. Silakan perpanjang saat masa aktif berakhir.',
        );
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
         VALUES ($1, $2, 'pending', now(), $3, 'pending', $4, $5)
         ON CONFLICT (tenant_id) DO UPDATE SET
           plan_id = EXCLUDED.plan_id,
           status = 'pending',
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
        [input.tenantId, plan.id, orderId, amount, periodDays],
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
      finish: midtransFinishUrl(),
      unfinish: midtransFinishUrl(),
      error: midtransFinishUrl(),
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
  await client.query(
    `UPDATE ${table('subscriptions')} s
     SET plan_id = $2,
         status = 'active',
         current_period_end = GREATEST(
           COALESCE(s.current_period_end, $3::timestamptz),
           $3::timestamptz
         ) + make_interval(days => $4::int),
         canceled_at = NULL,
         midtrans_order_id = $5,
         midtrans_transaction_id = $6,
         midtrans_status = $7,
         payment_type = $8,
         snap_token = NULL,
         snap_redirect_url = NULL,
         price_amount = $9,
         period_days = $4,
         updated_at = now()
     WHERE s.id = $1`,
    [
      input.subscriptionId,
      input.planId,
      input.paidAt.toISOString(),
      input.periodDays,
      input.orderId,
      input.transactionId,
      input.midtransStatus,
      input.paymentType,
      input.amount,
    ],
  );

  await client.query(
    `UPDATE ${table('invoices')}
     SET status = 'paid', paid_at = $2, midtrans_transaction_id = $3
     WHERE id = $1`,
    [input.invoiceId, input.paidAt.toISOString(), input.transactionId],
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
      orderId: null,
      transactionId,
      paymentType,
      midtransStatus,
    });
    return 'paid';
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

  if (invoice.status !== 'unpaid') {
    return getCurrent(input.tenantId);
  }

  const status = await loadTransactionStatus(invoice, input.orderId);
  await applyTransactionStatus(db, invoice, status);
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
  const isRefund = ['refund', 'partial_refund', 'chargeback'].includes(transactionStatus);

  // A void invoice belongs to a superseded or expired checkout. Never revive
  // it, and never downgrade a paid invoice on a late cancellation event.
  if (invoice.status === 'void' || invoice.status === 'refunded') {
    return { success: true, ignored: true };
  }
  if (invoice.status === 'paid' && !isRefund) {
    return { success: true, ignored: true };
  }
  if (isRefund && invoice.status !== 'paid') {
    return { success: true, ignored: true };
  }

  const result = await applyTransactionStatus(db, invoice, payload);
  return { success: true, status: result };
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
      await applyTransactionStatus(db, invoice, status);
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
