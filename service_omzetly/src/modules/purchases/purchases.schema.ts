import { z } from 'zod';
import { decimal, optionalText, positiveDecimal, timestamp, uuid } from '../../common/schema';

export const createPurchaseOrderSchema = z.object({
  branchId: uuid,
  supplierId: uuid.optional(),
  orderNumber: z.string().trim().min(1).max(80),
  status: z.enum(['draft', 'ordered']).default('draft'),
  orderedAt: timestamp.optional(),
  expectedAt: timestamp.optional(),
  notes: optionalText,
  lines: z
    .array(
      z.object({
        ingredientId: uuid,
        orderedQuantity: positiveDecimal,
        unitId: uuid,
        unitCost: decimal,
      }),
    )
    .default([]),
});

export const receiveGoodsSchema = z.object({
  purchaseOrderId: uuid.optional(),
  branchId: uuid,
  locationId: uuid,
  receiptNumber: z.string().trim().min(1).max(80),
  status: z.enum(['draft', 'posted']).default('posted'),
  receivedAt: timestamp.optional(),
  notes: optionalText,
  lines: z
    .array(
      z.object({
        purchaseOrderLineId: uuid.optional(),
        ingredientId: uuid,
        ingredientLotId: uuid.optional(),
        receivedQuantity: positiveDecimal,
        unitId: uuid,
        unitCost: decimal,
      }),
    )
    .min(1, 'A receipt needs at least one line'),
});

const listSchema = z.object({
  branch_id: uuid.optional(),
  supplier_id: uuid.optional(),
  status: z.string().optional(),
});

export const purchaseOrderListSchema = listSchema;
export const goodsReceiptListSchema = z.object({
  branch_id: uuid.optional(),
  purchase_order_id: uuid.optional(),
  status: z.enum(['draft', 'posted', 'voided']).optional(),
});

export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type ReceiveGoodsInput = z.infer<typeof receiveGoodsSchema>;
