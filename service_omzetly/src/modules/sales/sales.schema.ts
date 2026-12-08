import { z } from 'zod';
import { decimal, optionalText, positiveDecimal, timestamp, uuid } from '../../common/schema';
import { PAYMENT_METHODS, SALE_CHANNELS } from '../../config/constants';

const saleLineSchema = z.object({
  productId: uuid,
  locationId: uuid.optional(),
  quantity: positiveDecimal,
  unitPrice: decimal,
  discountAmount: decimal.optional(),
  taxAmount: decimal.optional(),
  costAmount: decimal.optional(),
});

const paymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
  amount: positiveDecimal,
  status: z.enum(['pending', 'settled', 'failed', 'refunded']).default('settled'),
  reference: z.string().trim().max(120).optional(),
  paidAt: timestamp.optional(),
});

export const createSaleSchema = z.object({
  branchId: uuid,
  receiptNumber: z.string().trim().min(1).max(80),
  status: z.enum(['draft', 'completed']).default('completed'),
  channel: z.enum(SALE_CHANNELS).default('in_store'),
  soldAt: timestamp.optional(),
  discountAmount: decimal.default('0'),
  taxAmount: decimal.default('0'),
  notes: optionalText,
  lines: z.array(saleLineSchema).min(1, 'A sale needs at least one line'),
  payments: z.array(paymentSchema).default([]),
});

export const completeSaleSchema = z.object({
  soldAt: timestamp.optional(),
  payments: z.array(paymentSchema).default([]),
});

export const listSalesSchema = z.object({
  branch_id: uuid.optional(),
  status: z.enum(['draft', 'completed', 'voided', 'refunded']).optional(),
  channel: z.enum(SALE_CHANNELS).optional(),
  fromDate: timestamp.optional(),
  toDate: timestamp.optional(),
});

export type SaleInput = z.infer<typeof createSaleSchema>;
