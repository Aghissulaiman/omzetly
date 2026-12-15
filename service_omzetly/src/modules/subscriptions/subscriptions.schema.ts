import { z } from 'zod';
import { uuid } from '../../common/schema';

export const checkoutSchema = z.object({
  planId: uuid,
  returnTo: z.string().trim().min(1).max(300).optional(),
});

export const checkoutStatusSchema = z.object({
  orderId: z.string().trim().min(1).max(80),
});

export const midtransWebhookSchema = z.object({
  order_id: z.string().trim().min(1).max(80),
  status_code: z.string().trim().min(1).max(16),
  gross_amount: z.string().trim().min(1).max(40),
  signature_key: z.string().trim().min(1).max(256),
  transaction_status: z.string().trim().min(1).max(40),
  fraud_status: z.string().trim().max(40).optional(),
  payment_type: z.string().trim().max(40).optional(),
  transaction_id: z.string().trim().max(80).optional(),
  status_message: z.string().trim().max(240).optional(),
  settlement_time: z.string().trim().max(80).optional(),
  transaction_time: z.string().trim().max(80).optional(),
  expiry_time: z.string().trim().max(80).optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type CheckoutStatusInput = z.infer<typeof checkoutStatusSchema>;
export type MidtransWebhookInput = z.infer<typeof midtransWebhookSchema>;
