import { UnprocessableError } from '../../common/errors';
import { requestContext } from '../../database/context';
import { insertRecord, listRecords, requireById, updateRecord } from '../../database/repository';
import { table } from '../../database/pool';
import type { Pagination } from '../../common/schema';
import type { CreatePurchaseOrderInput, ReceiveGoodsInput } from './purchases.schema';

async function toBaseQuantity(
  ingredientId: string,
  unitId: string,
  value: number,
): Promise<{ quantity: number; factor: number }> {
  const ingredient = await requireById<{ base_unit_id: string }>('ingredients', ingredientId, [
    'base_unit_id',
  ]);
  if (ingredient.base_unit_id === unitId) return { quantity: value, factor: 1 };

  const conversion = await requestContext.db().query<{ factor: string }>(
    `SELECT factor FROM ${table('unit_conversions')}
     WHERE tenant_id = $1 AND from_unit_id = $2 AND to_unit_id = $3 LIMIT 1`,
    [requestContext.tenantId(), unitId, ingredient.base_unit_id],
  );
  const factor = conversion.rows[0]?.factor;
  if (!factor) throw new UnprocessableError('No unit conversion to the ingredient base unit');
  return { quantity: value * Number(factor), factor: Number(factor) };
}

export async function createPurchaseOrder(input: CreatePurchaseOrderInput) {
  const order = await insertRecord('purchase_orders', {
    branch_id: input.branchId,
    supplier_id: input.supplierId ?? null,
    order_number: input.orderNumber,
    status: input.status ?? 'draft',
    ordered_at: input.orderedAt ?? null,
    expected_at: input.expectedAt ?? null,
    notes: input.notes ?? null,
    created_by: requestContext.user()?.id ?? null,
  });

  const lines: Record<string, unknown>[] = [];
  for (const line of input.lines) {
    lines.push(
      await insertRecord('purchase_order_lines', {
        purchase_order_id: order.id,
        ingredient_id: line.ingredientId,
        ordered_quantity: line.orderedQuantity,
        unit_id: line.unitId,
        unit_cost: line.unitCost,
      }),
    );
  }
  return { ...order, lines };
}

export async function getPurchaseOrder(id: string) {
  const order = await requireById('purchase_orders', id);
  const lines = await requestContext
    .db()
    .query(
      `SELECT * FROM ${table('purchase_order_lines')} WHERE tenant_id = $1 AND purchase_order_id = $2 ORDER BY created_at`,
      [requestContext.tenantId(), id],
    );
  return { ...order, lines: lines.rows };
}

export async function listPurchaseOrders(pagination: Pagination, filters: Record<string, unknown>) {
  let index = 1;
  const where: { sql: string; params: unknown[] }[] = [];
  for (const [column, value] of Object.entries(filters)) {
    if (value === undefined || column === 'search') continue;
    index += 1;
    where.push({ sql: `po.${column} = $${index}`, params: [value] });
  }
  if (pagination.search) {
    index += 1;
    where.push({ sql: `po.order_number ILIKE $${index}`, params: [`%${pagination.search}%`] });
  }
  return listRecords({
    table: 'purchase_orders po',
    columns: ['po.*'],
    pagination,
    where,
    defaultSort: 'created_at',
  });
}

export async function updatePurchaseOrderStatus(id: string, status: string) {
  return updateRecord('purchase_orders', id, { status });
}

export async function receiveGoods(input: ReceiveGoodsInput) {
  const purchaseOrder = input.purchaseOrderId
    ? await requireById<{ id: string; branch_id: string }>('purchase_orders', input.purchaseOrderId)
    : null;

  const receipt = await insertRecord('goods_receipts', {
    purchase_order_id: input.purchaseOrderId ?? null,
    branch_id: input.branchId,
    location_id: input.locationId,
    receipt_number: input.receiptNumber,
    received_at: input.receivedAt ?? new Date(),
    status: input.status ?? 'posted',
    notes: input.notes ?? null,
    received_by: requestContext.user()?.id ?? null,
  });

  const lines: Record<string, unknown>[] = [];
  for (const line of input.lines) {
    const converted = await toBaseQuantity(
      line.ingredientId,
      line.unitId,
      Number(line.receivedQuantity),
    );
    const saved = await insertRecord('goods_receipt_lines', {
      goods_receipt_id: receipt.id,
      purchase_order_line_id: line.purchaseOrderLineId ?? null,
      ingredient_id: line.ingredientId,
      ingredient_lot_id: line.ingredientLotId ?? null,
      received_quantity: line.receivedQuantity,
      unit_id: line.unitId,
      unit_cost: line.unitCost,
    });

    if (receipt.status === 'posted') {
      await insertRecord('stock_movements', {
        branch_id: input.branchId,
        location_id: input.locationId,
        ingredient_id: line.ingredientId,
        movement_type: 'purchase_receipt',
        quantity_delta: converted.quantity.toFixed(4),
        unit_cost: (Number(line.unitCost) / converted.factor).toFixed(4),
        occurred_at: input.receivedAt ?? new Date(),
        source_type: 'goods_receipt',
        source_id: receipt.id,
        created_by: requestContext.user()?.id ?? null,
      });

      const ingredient = await requireById<{ average_unit_cost: string }>(
        'ingredients',
        line.ingredientId,
        ['average_unit_cost'],
      );
      const balance = await requestContext.db().query<{ quantity_on_hand: string }>(
        `SELECT quantity_on_hand FROM ${table('inventory_balances')}
         WHERE tenant_id = $1 AND location_id = $2 AND ingredient_id = $3`,
        [requestContext.tenantId(), input.locationId, line.ingredientId],
      );
      const previousQuantity = Math.max(
        0,
        Number(balance.rows[0]?.quantity_on_hand ?? 0) - converted.quantity,
      );
      const previousCost = Number(ingredient.average_unit_cost);
      const newCost =
        (previousCost * previousQuantity +
          (Number(line.unitCost) / converted.factor) * converted.quantity) /
        (previousQuantity + converted.quantity);
      await updateRecord('ingredients', line.ingredientId, {
        average_unit_cost: newCost.toFixed(4),
      });
    }

    lines.push(saved);
  }

  if (purchaseOrder && input.status !== 'draft') {
    const poLines = await requestContext.db().query<{
      purchase_order_line_id: string | null;
      received: string;
      ordered: string;
    }>(
      `SELECT grl.purchase_order_line_id,
              coalesce(sum(grl.received_quantity), 0) AS received,
              pol.ordered_quantity AS ordered
       FROM ${table('goods_receipt_lines')} grl
       JOIN ${table('goods_receipts')} gr ON gr.tenant_id = grl.tenant_id AND gr.id = grl.goods_receipt_id
       JOIN ${table('purchase_order_lines')} pol ON pol.tenant_id = grl.tenant_id AND pol.id = grl.purchase_order_line_id
       WHERE grl.tenant_id = $1 AND gr.purchase_order_id = $2 AND gr.status = 'posted'
       GROUP BY grl.purchase_order_line_id, pol.ordered_quantity`,
      [requestContext.tenantId(), purchaseOrder.id],
    );
    const allReceived =
      poLines.rows.length > 0 &&
      poLines.rows.every((row) => Number(row.received) >= Number(row.ordered));
    await updateRecord('purchase_orders', purchaseOrder.id, {
      status: allReceived ? 'received' : 'partially_received',
    });
  }

  return { ...receipt, lines };
}

export async function listGoodsReceipts(pagination: Pagination, filters: Record<string, unknown>) {
  let index = 1;
  const where: { sql: string; params: unknown[] }[] = [];
  for (const [column, value] of Object.entries(filters)) {
    if (value === undefined || column === 'search') continue;
    index += 1;
    where.push({ sql: `gr.${column} = $${index}`, params: [value] });
  }
  if (pagination.search) {
    index += 1;
    where.push({ sql: `gr.receipt_number ILIKE $${index}`, params: [`%${pagination.search}%`] });
  }
  return listRecords({
    table: 'goods_receipts gr',
    columns: ['gr.*'],
    pagination,
    where,
    defaultSort: 'received_at',
  });
}

export async function getGoodsReceipt(id: string) {
  const receipt = await requireById('goods_receipts', id);
  const lines = await requestContext
    .db()
    .query(
      `SELECT * FROM ${table('goods_receipt_lines')} WHERE tenant_id = $1 AND goods_receipt_id = $2 ORDER BY created_at`,
      [requestContext.tenantId(), id],
    );
  return { ...receipt, lines: lines.rows };
}
