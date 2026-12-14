import { asStringFeatures, derivePlanTier } from '../../common/plan-features';
import { requestContext } from '../../database/context';
import { table } from '../../database/pool';

interface ReportFilters {
  branchId?: string;
  fromDate?: Date;
  toDate?: Date;
}

function buildDateFilter(filters: ReportFilters): { clause: string; params: unknown[] } {
  const params: unknown[] = [requestContext.tenantId()];
  const clauses = ['tenant_id = $1'];
  if (filters.branchId) {
    params.push(filters.branchId);
    clauses.push(`branch_id = $${params.length}`);
  }
  if (filters.fromDate) {
    params.push(filters.fromDate);
    clauses.push(`business_date >= $${params.length}`);
  }
  if (filters.toDate) {
    params.push(filters.toDate);
    clauses.push(`business_date <= $${params.length}`);
  }
  return { clause: clauses.join(' AND '), params };
}

export async function dailySummary(filters: ReportFilters) {
  const { clause, params } = buildDateFilter(filters);
  const result = await requestContext
    .db()
    .query(
      `SELECT * FROM ${table('daily_business_summary')} WHERE ${clause} ORDER BY business_date DESC, branch_id`,
      params,
    );
  return result.rows;
}

export async function productMargin(filters: ReportFilters) {
  const { clause, params } = buildDateFilter(filters);
  const result = await requestContext.db().query(
    `SELECT * FROM ${table('daily_product_margin_summary')} WHERE ${clause}
     ORDER BY business_date DESC, gross_profit DESC`,
    params,
  );
  return result.rows;
}

export async function topProducts(filters: ReportFilters & { limit?: number }) {
  const { clause, params } = buildDateFilter(filters);
  params.push(filters.limit ?? 10);
  const result = await requestContext.db().query(
    `SELECT product_id, product_name_snapshot,
            sum(units_sold)::numeric(18,4) AS units_sold,
            sum(net_sales)::numeric(16,2) AS net_sales,
            sum(gross_profit)::numeric(16,2) AS gross_profit
     FROM ${table('daily_product_margin_summary')}
     WHERE ${clause}
     GROUP BY product_id, product_name_snapshot
     ORDER BY net_sales DESC
     LIMIT $${params.length}`,
    params,
  );
  return result.rows;
}

export async function inventoryValuation() {
  const result = await requestContext.db().query(
    `SELECT ib.branch_id, ib.ingredient_id, i.name AS ingredient_name, u.symbol AS base_unit,
            ib.quantity_on_hand, i.average_unit_cost,
            (ib.quantity_on_hand * i.average_unit_cost)::numeric(16,2) AS estimated_value
     FROM ${table('inventory_balances')} ib
     JOIN ${table('ingredients')} i ON i.tenant_id = ib.tenant_id AND i.id = ib.ingredient_id
     JOIN ${table('units')} u ON u.tenant_id = ib.tenant_id AND u.id = i.base_unit_id
     WHERE ib.tenant_id = $1
     ORDER BY estimated_value DESC`,
    [requestContext.tenantId()],
  );
  return result.rows;
}

export async function lowStock() {
  const result = await requestContext.db().query(
    `SELECT i.id AS ingredient_id, i.name, i.sku, i.reorder_point, i.target_stock,
            coalesce(sum(ib.quantity_on_hand), 0)::numeric(18,4) AS quantity_on_hand,
            u.symbol AS base_unit
     FROM ${table('ingredients')} i
     LEFT JOIN ${table('inventory_balances')} ib
       ON ib.tenant_id = i.tenant_id AND ib.ingredient_id = i.id
     JOIN ${table('units')} u ON u.tenant_id = i.tenant_id AND u.id = i.base_unit_id
     WHERE i.tenant_id = $1 AND i.is_active
     GROUP BY i.id, i.name, i.sku, i.reorder_point, i.target_stock, u.symbol
     HAVING coalesce(sum(ib.quantity_on_hand), 0) < i.reorder_point
     ORDER BY (i.reorder_point - coalesce(sum(ib.quantity_on_hand), 0)) DESC`,
    [requestContext.tenantId()],
  );
  return result.rows;
}

interface CashFlowEntry {
  direction: 'in' | 'out';
  kind: 'sale' | 'expense' | 'purchase_order';
  reference: string;
  description: string;
  amount: string;
  occurred_at: string;
}

export async function cashFlow(filters: ReportFilters) {
  const tenantId = requestContext.tenantId();
  const tenant = await requestContext
    .db()
    .query<{ timezone: string | null; plan_tier: string | null; features: unknown }>(
      `SELECT t.timezone, t.plan_tier, p.features
       FROM ${table('tenants')} t
       LEFT JOIN ${table('subscriptions')} s
         ON s.tenant_id = t.id
        AND s.status IN ('active', 'trialing')
        AND (s.current_period_end IS NULL OR s.current_period_end > now())
       LEFT JOIN ${table('plans')} p ON p.id = s.plan_id
       WHERE t.id = $1`,
      [tenantId],
    );
  const timezone = tenant.rows[0]?.timezone ?? 'Asia/Jakarta';
  const storedTier = tenant.rows[0]?.plan_tier === 'advance' ? 'advance' : 'lite';
  const features = asStringFeatures(tenant.rows[0]?.features);
  const planTier = features.length > 0 ? derivePlanTier(features, storedTier) : storedTier;
  const includePurchaseOrders = planTier === 'advance';

  const from = filters.fromDate ? filters.fromDate.toISOString().slice(0, 10) : null;
  const to = filters.toDate ? filters.toDate.toISOString().slice(0, 10) : null;

  // Shared placeholders. Only push parameters that a clause actually references:
  // Postgres rejects a bind list that contains unused (or skipped) placeholders.
  const params: unknown[] = [tenantId];
  let nextParam = 2;

  const branchParam = filters.branchId ? nextParam++ : null;
  if (branchParam) params.push(filters.branchId);

  let timezoneParam: number | null = null;
  if (from || to) {
    timezoneParam = nextParam++;
    params.push(timezone);
  }
  const fromParam = from ? nextParam++ : null;
  if (fromParam) params.push(from);
  const toParam = to ? nextParam++ : null;
  if (toParam) params.push(to);

  const branch = (alias: string) =>
    branchParam ? ` AND ${alias}.branch_id = $${branchParam}` : '';
  const dateFilter = (expression: string) => {
    const parts: string[] = [];
    if (fromParam && timezoneParam) {
      parts.push(
        `AND (${expression} AT TIME ZONE $${timezoneParam})::date >= $${fromParam}`,
      );
    }
    if (toParam && timezoneParam) {
      parts.push(
        `AND (${expression} AT TIME ZONE $${timezoneParam})::date <= $${toParam}`,
      );
    }
    return parts.length ? ` ${parts.join(' ')}` : '';
  };

  const sales = await requestContext.db().query<{
    cash_in: string;
    sales_count: string;
  }>(
    `SELECT coalesce(sum(s.total_amount), 0)::numeric(16,2) AS cash_in,
            count(*)::bigint AS sales_count
     FROM ${table('sales')} s
     WHERE s.tenant_id = $1 AND s.status = 'completed'${branch('s')}${dateFilter('s.sold_at')}`,
    params,
  );

  const expenses = await requestContext.db().query<{ expense_out: string }>(
    `SELECT coalesce(sum(e.amount), 0)::numeric(16,2) AS expense_out
     FROM ${table('expenses')} e
     WHERE e.tenant_id = $1 AND e.status = 'posted'${branch('e')}${dateFilter('e.spent_at')}`,
    params,
  );

  let purchaseOrderOut = 0;
  if (includePurchaseOrders) {
    const purchaseOrders = await requestContext.db().query<{ po_out: string }>(
      `SELECT coalesce(sum(pol.ordered_quantity * pol.unit_cost), 0)::numeric(16,2) AS po_out
       FROM ${table('purchase_order_lines')} pol
       JOIN ${table('purchase_orders')} po
         ON po.tenant_id = pol.tenant_id AND po.id = pol.purchase_order_id
       WHERE po.tenant_id = $1
         AND po.status IN ('ordered', 'partially_received', 'received')${branch('po')}${dateFilter(
           'coalesce(po.ordered_at, po.created_at)',
         )}`,
      params,
    );
    purchaseOrderOut = Number(purchaseOrders.rows[0]?.po_out ?? 0);
  }

  const salesEntries = `
    SELECT 'in'::text AS direction, 'sale'::text AS kind,
           s.receipt_number AS reference,
           'Penjualan ' || s.receipt_number AS description,
           s.total_amount::numeric(16,2) AS amount,
           s.sold_at AS occurred_at
    FROM ${table('sales')} s
    WHERE s.tenant_id = $1 AND s.status = 'completed'${branch('s')}${dateFilter('s.sold_at')}`;

  const expenseEntries = `
    SELECT 'out'::text AS direction, 'expense'::text AS kind,
           e.expense_number AS reference,
           e.description AS description,
           e.amount::numeric(16,2) AS amount,
           e.spent_at AS occurred_at
    FROM ${table('expenses')} e
    WHERE e.tenant_id = $1 AND e.status = 'posted'${branch('e')}${dateFilter('e.spent_at')}`;

  const purchaseEntries = includePurchaseOrders
    ? `UNION ALL
       SELECT 'out'::text AS direction, 'purchase_order'::text AS kind,
              po.order_number AS reference,
              'Pembelian ' || po.order_number AS description,
              sum(pol.ordered_quantity * pol.unit_cost)::numeric(16,2) AS amount,
              coalesce(po.ordered_at, po.created_at) AS occurred_at
       FROM ${table('purchase_order_lines')} pol
       JOIN ${table('purchase_orders')} po
         ON po.tenant_id = pol.tenant_id AND po.id = pol.purchase_order_id
       WHERE po.tenant_id = $1
         AND po.status IN ('ordered', 'partially_received', 'received')${branch('po')}${dateFilter(
           'coalesce(po.ordered_at, po.created_at)',
         )}
       GROUP BY po.id, po.order_number, po.ordered_at, po.created_at`
    : '';

  const entries = await requestContext.db().query<CashFlowEntry>(
    `SELECT * FROM (${salesEntries} UNION ALL ${expenseEntries} ${purchaseEntries}) ledger
     ORDER BY occurred_at DESC
     LIMIT 300`,
    params,
  );

  const cashIn = Number(sales.rows[0]?.cash_in ?? 0);
  const expenseOut = Number(expenses.rows[0]?.expense_out ?? 0);
  const cashOut = expenseOut + purchaseOrderOut;

  return {
    planTier,
    period: { from, to },
    branchId: filters.branchId ?? null,
    totals: {
      cashIn,
      expenseOut,
      purchaseOrderOut,
      cashOut,
      balance: cashIn - cashOut,
      salesCount: Number(sales.rows[0]?.sales_count ?? 0),
    },
    entries: entries.rows.map((row) => ({
      ...row,
      amount: String(row.amount),
      occurred_at: new Date(row.occurred_at).toISOString(),
    })),
  };
}
