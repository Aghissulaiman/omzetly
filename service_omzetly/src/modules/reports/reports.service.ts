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
