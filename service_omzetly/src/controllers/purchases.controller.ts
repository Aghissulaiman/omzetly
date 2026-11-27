import { writeAudit } from '../common/audit';
import { pickFilters } from '../common/filters';
import { asyncHandler, created, ok, paginationMeta } from '../common/http';
import * as service from '../modules/purchases/purchases.service';

export const listOrders = asyncHandler(async (req, res) => {
  const query = req.validated.query as Parameters<typeof service.listPurchaseOrders>[0];
  const filters = pickFilters(query as unknown as Record<string, unknown>, [
    'branch_id',
    'supplier_id',
    'status',
  ]);
  const { rows, total } = await service.listPurchaseOrders(query, filters);
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const getOrder = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  ok(res, await service.getPurchaseOrder(id));
});

export const createOrder = asyncHandler(async (req, res) => {
  const order = await service.createPurchaseOrder(
    req.validated.body as Parameters<typeof service.createPurchaseOrder>[0],
  );
  await writeAudit({
    action: 'create_purchase_order',
    entityTable: 'purchase_orders',
    entityId: String(order.id),
    newValues: order,
  });
  created(res, order);
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  const { status } = req.validated.body as { status: string };
  ok(res, await service.updatePurchaseOrderStatus(id, status));
});

export const listReceipts = asyncHandler(async (req, res) => {
  const query = req.validated.query as Parameters<typeof service.listGoodsReceipts>[0];
  const filters = pickFilters(query as unknown as Record<string, unknown>, [
    'branch_id',
    'purchase_order_id',
    'status',
  ]);
  const { rows, total } = await service.listGoodsReceipts(query, filters);
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const getReceipt = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  ok(res, await service.getGoodsReceipt(id));
});

export const receiveGoods = asyncHandler(async (req, res) => {
  const receipt = await service.receiveGoods(
    req.validated.body as Parameters<typeof service.receiveGoods>[0],
  );
  await writeAudit({
    action: 'receive_goods',
    entityTable: 'goods_receipts',
    entityId: String(receipt.id),
    newValues: receipt,
  });
  created(res, receipt);
});
