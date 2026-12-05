import { z } from 'zod';

// PostgreSQL accepts any 128-bit hex UUID, including deterministic demo IDs.
// Keep the API compatible with those IDs instead of requiring RFC 4122 version bits.
export const uuid = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    'Must be a valid UUID',
  );

/** Money/quantity values travel as strings to preserve NUMERIC precision. */
export const decimal = z
  .union([z.string(), z.number()])
  .transform((value) => String(value))
  .refine((value) => /^\d+(\.\d+)?$/.test(value), 'Must be a non-negative decimal')
  .refine(
    (value) => !value.includes('.') || value.split('.')[1]!.length <= 8,
    'Too many decimal places',
  );

export const positiveDecimal = decimal.refine(
  (value) => Number(value) > 0,
  'Must be greater than zero',
);

export const signedDecimal = z
  .union([z.string(), z.number()])
  .transform((value) => String(value))
  .refine((value) => /^-?\d+(\.\d+)?$/.test(value), 'Must be a decimal')
  .refine((value) => Number(value) !== 0, 'Must not be zero');

export const optionalText = z.string().trim().max(2000).nullish();
export const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD');
export const timestamp = z.coerce.date();

export const booleanQuery = z.enum(['true', 'false']).transform((value) => value === 'true');

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z
    .string()
    .regex(/^[a-z_][a-z0-9_]*$/)
    .optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().trim().max(100).optional(),
});

export type Pagination = z.infer<typeof paginationQuery>;

export function nullIfEmpty<T extends string | undefined | null>(value: T): string | null {
  return value && value.trim() !== '' ? value.trim() : null;
}
