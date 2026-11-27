import { describe, expect, it } from 'vitest';
import {
  booleanQuery,
  dateString,
  decimal,
  paginationQuery,
  positiveDecimal,
  signedDecimal,
} from '../src/common/schema';

describe('shared zod schemas', () => {
  it('keeps decimal input as an exact string', () => {
    expect(decimal.parse('18000.00')).toBe('18000.00');
    expect(decimal.parse('0.00000001')).toBe('0.00000001');
    expect(decimal.parse(12)).toBe('12');
  });

  it('rejects negative, malformed, and overly precise decimals', () => {
    expect(decimal.safeParse('-1').success).toBe(false);
    expect(decimal.safeParse('1e3').success).toBe(false);
    expect(decimal.safeParse('1.123456789').success).toBe(false);
    expect(positiveDecimal.safeParse('0').success).toBe(false);
    expect(positiveDecimal.safeParse('0.01').success).toBe(true);
  });

  it('allows signed non-zero values for stock adjustments', () => {
    expect(signedDecimal.parse('-5.5')).toBe('-5.5');
    expect(signedDecimal.parse('5')).toBe('5');
    expect(signedDecimal.safeParse('0').success).toBe(false);
    expect(signedDecimal.safeParse('abc').success).toBe(false);
  });

  it('applies pagination defaults and guards the limit ceiling', () => {
    expect(paginationQuery.parse({})).toEqual({ page: 1, limit: 20, order: 'desc' });
    expect(paginationQuery.parse({ page: '3', limit: '50', order: 'asc' })).toMatchObject({
      page: 3,
      limit: 50,
      order: 'asc',
    });
    expect(paginationQuery.safeParse({ page: 0 }).success).toBe(false);
    expect(paginationQuery.safeParse({ limit: 101 }).success).toBe(false);
    expect(paginationQuery.safeParse({ sort: 'created_at' }).success).toBe(true);
    expect(paginationQuery.safeParse({ sort: 'created_at;DROP' }).success).toBe(false);
  });

  it('validates dates and boolean query strings', () => {
    expect(dateString.parse('2026-11-27')).toBe('2026-11-27');
    expect(dateString.safeParse('27-11-2026').success).toBe(false);
    expect(booleanQuery.parse('true')).toBe(true);
    expect(booleanQuery.parse('false')).toBe(false);
    expect(booleanQuery.safeParse('yes').success).toBe(false);
  });
});
