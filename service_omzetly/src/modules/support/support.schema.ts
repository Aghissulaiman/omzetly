import { z } from 'zod';

export const createSupportTicketSchema = z.object({
  subject: z.string().trim().min(5).max(160),
  category: z.enum(['bug', 'payment', 'feature_request', 'account', 'other']).default('other'),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  message: z.string().trim().min(5).max(5000),
  attachments: z
    .array(
      z.object({
        filename: z.string().trim().min(1).max(200),
        mimeType: z.string().trim().min(1).max(120).default('image/png'),
        sizeBytes: z.number().int().nonnegative().optional(),
        dataUrl: z.string().min(20).max(5_000_000),
      }),
    )
    .max(5)
    .optional(),
});

export const replySupportTicketSchema = z.object({
  body: z.string().trim().min(1).max(5000),
  attachments: z
    .array(
      z.object({
        filename: z.string().trim().min(1).max(200),
        mimeType: z.string().trim().min(1).max(120).default('image/png'),
        sizeBytes: z.number().int().nonnegative().optional(),
        dataUrl: z.string().min(20).max(5_000_000),
      }),
    )
    .max(5)
    .optional(),
});
