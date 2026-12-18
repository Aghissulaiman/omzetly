import { UnprocessableError } from '../../common/errors';
import { requestContext } from '../../database/context';
import { insertRecord, listRecords, requireById, updateRecord } from '../../database/repository';
import { table } from '../../database/pool';
import type { Pagination } from '../../common/schema';
import type { SaleInput } from './sales.schema';

const money = (value: number): string => value.toFixed(2);
const quantity = (value: number): string => value.toFixed(4);

async function defaultLocationId(branchId: string): Promise<string> {
  const tenantId = requestContext.tenantId();
  // Prefer the active location that actually holds stock for this branch.
  const result = await requestContext.db().query<{ id: string }>(
    `SELECT l.id
     FROM ${table('inventory_locations')} l
     LEFT JOIN ${table('inventory_balances')} b
       ON b.tenant_id = l.tenant_id AND b.location_id = l.id
     WHERE l.tenant_id = $1 AND l.branch_id = $2 AND l.is_active
     GROUP BY l.id
     ORDER BY coalesce(sum(b.quantity_on_hand), 0) DESC, l.created_at ASC
     LIMIT 1`,
    [tenantId, branchId],
  );
  const location = result.rows[0];
  if (location) return location.id;

  // Auto-create a default location so checkout doesn't fail for branches
  // that were created without an inventory location.
  const created = await requestContext.db().query<{ id: string }>(
    `INSERT INTO ${table('inventory_locations')} (tenant_id, branch_id, name, is_active)
     VALUES ($1, $2, $3, true)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [tenantId, branchId, 'Gudang Utama'],
  );
  if (created.rows[0]?.id) return created.rows[0].id;

  // If insert conflicted/raced, read again.
  const retry = await requestContext.db().query<{ id: string }>(
    `SELECT id FROM ${table('inventory_locations')}
     WHERE tenant_id = $1 AND branch_id = $2 AND is_active
     ORDER BY created_at ASC LIMIT 1`,
    [tenantId, branchId],
  );
  if (retry.rows[0]?.id) return retry.rows[0].id;
  throw new UnprocessableError('Cabang belum punya lokasi inventori aktif. Buat lokasi inventori dulu untuk cabang ini.');
}

async function computeCostAmount(
  productId: string,
  soldQuantity: number,
  soldAt: Date,
  fallbackUnitCost: string,
): Promise<number> {
  const result = await requestContext.db().query<{
    quantity: string;
    expected_yield: string;
    average_unit_cost: string;
  }>(
    `SELECT r.quantity, r.expected_yield, i.average_unit_cost
     FROM ${table('recipes')} r
     JOIN ${table('ingredients')} i ON i.tenant_id = r.tenant_id AND i.id = r.ingredient_id
     WHERE r.tenant_id = $1 AND r.product_id = $2
       AND r.valid_from <= $3 AND (r.valid_until IS NULL OR r.valid_until >= $3)
     ORDER BY r.valid_from DESC`,
    [requestContext.tenantId(), productId, soldAt.toISOString().slice(0, 10)],
  );
  if (result.rows.length === 0) {
    return Number(fallbackUnitCost) * soldQuantity;
  }

  return (
    result.rows.reduce((sum, row) => {
      const usage = Number(row.quantity) / Number(row.expected_yield);
      return sum + usage * Number(row.average_unit_cost);
    }, 0) * soldQuantity
  );
}

async function consumeStock(
  saleId: string,
  branchId: string,
  locationId: string,
  productId: string,
  soldQuantity: number,
  soldAt: Date,
  reversal = false,
): Promise<void> {
  const recipes = await requestContext.db().query<{
    ingredient_id: string;
    quantity: string;
    expected_yield: string;
  }>(
    `SELECT ingredient_id, quantity, expected_yield
     FROM ${table('recipes')}
     WHERE tenant_id = $1 AND product_id = $2
       AND valid_from <= $3 AND (valid_until IS NULL OR valid_until >= $3)`,
    [requestContext.tenantId(), productId, soldAt.toISOString().slice(0, 10)],
  );

  // Products without a recipe use the simple per-product stock counter instead
  // of ingredient balances. Clamp at zero so a sale can still complete when the
  // counter was never filled in (legacy products).
  if (recipes.rows.length === 0) {
    const delta = quantity(reversal ? soldQuantity : -soldQuantity);
    await requestContext.db().query(
      `UPDATE ${table('products')}
       SET stock_quantity = GREATEST(0, stock_quantity + $3::numeric),
           updated_at = now()
       WHERE tenant_id = $1 AND id = $2`,
      [requestContext.tenantId(), productId, delta],
    );
    return;
  }

  for (const recipe of recipes.rows) {
    // Ingredients created directly through the module have no inventory balance
    // row yet. Seed it from the target stock so checkout does not fail with
    // "Insufficient stock" before the first stock movement is recorded.
    await requestContext.db().query(
      `INSERT INTO ${table('inventory_balances')} (tenant_id, branch_id, location_id, ingredient_id, quantity_on_hand)
       SELECT $1, $2, $3, i.id, COALESCE(i.target_stock, 0)
       FROM ${table('ingredients')} i
       WHERE i.tenant_id = $1 AND i.id = $4
       ON CONFLICT (tenant_id, location_id, ingredient_id) DO NOTHING`,
      [requestContext.tenantId(), branchId, locationId, recipe.ingredient_id],
    );

    const consumed = (Number(recipe.quantity) / Number(recipe.expected_yield)) * soldQuantity;
    let applied = consumed;

    if (!reversal) {
      // Clamp consumption to the available balance so checkout never fails
      // just because an ingredient ran out. The balance never goes negative.
      const balance = await requestContext.db().query<{ quantity_on_hand: string }>(
        `SELECT quantity_on_hand FROM ${table('inventory_balances')}
         WHERE tenant_id = $1 AND location_id = $2 AND ingredient_id = $3`,
        [requestContext.tenantId(), locationId, recipe.ingredient_id],
      );
      applied = Math.min(
        consumed,
        Math.max(0, Number(balance.rows[0]?.quantity_on_hand ?? 0)),
      );
      if (applied <= 0) continue;
    }

    await insertRecord('stock_movements', {
      branch_id: branchId,
      location_id: locationId,
      ingredient_id: recipe.ingredient_id,
      movement_type: reversal ? 'return_in' : 'sale_consumption',
      quantity_delta: quantity(reversal ? applied : -applied),
      occurred_at: soldAt,
      source_type: 'sale',
      source_id: saleId,
      created_by: requestContext.user()?.id ?? null,
    });
  }
}

export async function createSale(input: SaleInput) {
  const soldAt = input.soldAt ?? new Date();
  const computedLines = await Promise.all(
    input.lines.map(async (line) => {
      const product = await requireById<{
        name: string;
        track_inventory: boolean;
        cost_price: string;
      }>('products', line.productId, ['name', 'track_inventory', 'cost_price']);
      const gross = Number(line.unitPrice) * Number(line.quantity);
      const lineDiscount = Number(line.discountAmount ?? '0');
      const lineTax = Number(line.taxAmount ?? '0');
      if (lineDiscount > gross) {
        throw new UnprocessableError('Line discount cannot exceed gross amount');
      }
      const costAmount =
        line.costAmount ??
        money(
          await computeCostAmount(
            line.productId,
            Number(line.quantity),
            soldAt,
            product.cost_price,
          ),
        );
      return {
        ...line,
        productName: product.name,
        trackInventory: product.track_inventory,
        gross: money(gross),
        lineTotal: money(gross - lineDiscount + lineTax),
        costAmount,
      };
    }),
  );

  const subtotal = computedLines.reduce((sum, line) => sum + Number(line.gross), 0);
  const total = subtotal - Number(input.discountAmount ?? '0') + Number(input.taxAmount ?? '0');
  if (Number(input.discountAmount ?? '0') > subtotal) {
    throw new UnprocessableError('Sale discount cannot exceed subtotal');
  }

  const sale = await insertRecord('sales', {
    branch_id: input.branchId,
    receipt_number: input.receiptNumber,
    status: input.status ?? 'completed',
    channel: input.channel ?? 'in_store',
    sold_at: soldAt,
    subtotal: money(subtotal),
    discount_amount: input.discountAmount ?? '0',
    tax_amount: input.taxAmount ?? '0',
    total_amount: money(total),
    notes: input.notes ?? null,
    created_by: requestContext.user()?.id ?? null,
  });

  const lines: Record<string, unknown>[] = [];
  for (const line of computedLines) {
    const saved = await insertRecord('sale_lines', {
      sale_id: sale.id,
      product_id: line.productId,
      product_name_snapshot: line.productName,
      quantity: line.quantity,
      unit_price: line.unitPrice,
      discount_amount: line.discountAmount ?? '0',
      tax_amount: line.taxAmount ?? '0',
      cost_amount: line.costAmount,
      line_total: line.lineTotal,
    });
    lines.push(saved);

    if (line.trackInventory && sale.status === 'completed') {
      const locationId = line.locationId ?? (await defaultLocationId(input.branchId));
      await consumeStock(
        String(sale.id),
        input.branchId,
        locationId,
        line.productId,
        Number(line.quantity),
        soldAt,
      );
    }
  }

  const payments: Record<string, unknown>[] = [];
  for (const payment of input.payments ?? []) {
    payments.push(
      await insertRecord('payments', {
        sale_id: sale.id,
        method: payment.method,
        amount: payment.amount,
        status: payment.status ?? 'settled',
        reference: payment.reference ?? null,
        paid_at: payment.paidAt ?? soldAt,
      }),
    );
  }

  return { ...sale, lines, payments };
}

export async function getSale(id: string) {
  const sale = await requireById('sales', id);
  const lines = await requestContext
    .db()
    .query(
      `SELECT * FROM ${table('sale_lines')} WHERE tenant_id = $1 AND sale_id = $2 ORDER BY created_at ASC`,
      [requestContext.tenantId(), id],
    );
  const payments = await requestContext
    .db()
    .query(
      `SELECT * FROM ${table('payments')} WHERE tenant_id = $1 AND sale_id = $2 ORDER BY created_at ASC`,
      [requestContext.tenantId(), id],
    );
  return { ...sale, lines: lines.rows, payments: payments.rows };
}

const paymentLabels: Record<string, string> = {
  cash: 'Tunai',
  bank_transfer: 'Transfer bank',
  card: 'Kartu',
  e_wallet: 'E-wallet',
  other: 'Lainnya',
};

function quantityLabel(value: unknown): string {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return String(value ?? '');
  return String(parsed).replace('.', ',');
}

export async function listSales(pagination: Pagination, filters: Record<string, unknown>) {
  const where: { sql: string; params: unknown[] }[] = [];
  // $1 is reserved by the repository for the tenant RLS predicate.
  let index = 1;
  const addWhere = (sql: string, value: unknown): void => {
    index += 1;
    where.push({ sql: sql.replace('?', `$${index}`), params: [value] });
  };
  for (const [column, value] of Object.entries(filters)) {
    if (value === undefined || column === 'search' || column === 'fromDate' || column === 'toDate')
      continue;
    addWhere(`s.${column} = ?`, value);
  }
  if (pagination.search) addWhere('s.receipt_number ILIKE ?', `%${pagination.search}%`);
  if (filters.fromDate) addWhere('s.sold_at >= ?', filters.fromDate);
  if (filters.toDate) addWhere('s.sold_at <= ?', filters.toDate);

  const result = await listRecords<Record<string, unknown>>({
    table: 'sales s',
    columns: ['s.*'],
    pagination,
    where,
    defaultSort: 'sold_at',
  });

  const rows = result.rows;
  if (rows.length === 0) return result;

  const ids = rows.map((row) => String(row.id));
  const [lineResult, paymentResult] = await Promise.all([
    requestContext.db().query<{
      sale_id: string;
      product_name_snapshot: string;
      quantity: string;
    }>(
      `SELECT sale_id, product_name_snapshot, quantity
       FROM ${table('sale_lines')}
       WHERE tenant_id = $1 AND sale_id = ANY($2::uuid[])
       ORDER BY created_at ASC`,
      [requestContext.tenantId(), ids],
    ),
    requestContext.db().query<{ sale_id: string; method: string }>(
      `SELECT sale_id, method
       FROM ${table('payments')}
       WHERE tenant_id = $1 AND sale_id = ANY($2::uuid[])
       ORDER BY created_at ASC`,
      [requestContext.tenantId(), ids],
    ),
  ]);

  const linesBySale = new Map<string, { name: string; quantity: string }[]>();
  for (const line of lineResult.rows) {
    const list = linesBySale.get(line.sale_id) ?? [];
    list.push({
      name: line.product_name_snapshot || 'Produk',
      quantity: quantityLabel(line.quantity),
    });
    linesBySale.set(line.sale_id, list);
  }

  const paymentsBySale = new Map<string, string[]>();
  for (const payment of paymentResult.rows) {
    const list = paymentsBySale.get(payment.sale_id) ?? [];
    list.push(paymentLabels[payment.method] ?? payment.method);
    paymentsBySale.set(payment.sale_id, list);
  }

  return {
    total: result.total,
    rows: rows.map((row) => {
      const lines = linesBySale.get(String(row.id)) ?? [];
      const methods = paymentsBySale.get(String(row.id)) ?? [];
      return {
        ...row,
        items_summary: lines.length
          ? lines.map((line) => `${line.name} ×${line.quantity}`).join(', ')
          : '—',
        item_count: lines.length,
        payment_methods: methods.length ? methods.join(', ') : '—',
      };
    }),
  };
}

export async function completeSale(
  id: string,
  input: { soldAt?: Date; payments?: { method: string; amount: string; status?: string; reference?: string; paidAt?: Date }[] },
) {
  const sale = await requireById<{
    id: string;
    status: string;
    branch_id: string;
  }>('sales', id);
  if (sale.status !== 'draft') {
    throw new UnprocessableError('Only draft orders can be completed');
  }

  const soldAt = input.soldAt ?? new Date();
  const updated = await updateRecord('sales', id, {
    status: 'completed',
    sold_at: soldAt,
  });

  for (const payment of input.payments ?? []) {
    await insertRecord('payments', {
      sale_id: id,
      method: payment.method,
      amount: payment.amount,
      status: payment.status ?? 'settled',
      reference: payment.reference ?? null,
      paid_at: payment.paidAt ?? soldAt,
    });
  }

  const lines = await requestContext.db().query<{
    product_id: string;
    quantity: string;
    track_inventory: boolean;
  }>(
    `SELECT sl.product_id, sl.quantity, p.track_inventory
     FROM ${table('sale_lines')} sl
     JOIN ${table('products')} p ON p.tenant_id = sl.tenant_id AND p.id = sl.product_id
     WHERE sl.tenant_id = $1 AND sl.sale_id = $2`,
    [requestContext.tenantId(), id],
  );

  const locationId = await defaultLocationId(sale.branch_id);
  for (const line of lines.rows) {
    if (!line.track_inventory) continue;
    await consumeStock(
      id,
      sale.branch_id,
      locationId,
      line.product_id,
      Number(line.quantity),
      soldAt,
    );
  }

  return getSale(id as string).then((detail) => ({ ...updated, ...detail }));
}

export async function cancelDraftSale(id: string) {
  const sale = await requireById<{ id: string; status: string }>('sales', id);
  if (sale.status !== 'draft') {
    throw new UnprocessableError('Only draft orders can be cancelled');
  }
  return updateRecord('sales', id, { status: 'voided' });
}

export async function voidSale(id: string) {
  const sale = await requireById<{ id: string; status: string; branch_id: string }>('sales', id);
  if (sale.status !== 'completed')
    throw new UnprocessableError('Only completed sales can be voided');

  const lines = await requestContext.db().query<{
    product_id: string;
    quantity: string;
  }>(`SELECT product_id, quantity FROM ${table('sale_lines')} WHERE tenant_id = $1 AND sale_id = $2`, [requestContext.tenantId(), id]);
  const location = await defaultLocationId(sale.branch_id);

  for (const line of lines.rows) {
    await consumeStock(
      id,
      sale.branch_id,
      location,
      line.product_id,
      Number(line.quantity),
      new Date(),
      true,
    );
  }

  const updated = await updateRecord('sales', id, { status: 'voided' });
  return updated;
}
