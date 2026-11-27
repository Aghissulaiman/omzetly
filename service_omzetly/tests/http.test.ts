import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { created, ok, paginationMeta } from '../src/common/http';

function responseMock() {
  const res = {
    statusCode: 200,
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockImplementation((code: number) => {
    res.statusCode = code;
    return res;
  });
  return res as unknown as Response & typeof res;
}

describe('HTTP helpers', () => {
  it('wraps successful payloads in the standard envelope', () => {
    const res = responseMock();
    ok(res, { id: '1' });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { id: '1' } });
  });

  it('adds metadata only when provided and uses 201 for created', () => {
    const res = responseMock();
    created(res, { id: '2' });
    expect(res.statusCode).toBe(201);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { id: '2' } });

    const withMeta = responseMock();
    ok(withMeta, [], { page: 1, limit: 20, total: 0 });
    expect(withMeta.json).toHaveBeenCalledWith({
      success: true,
      data: [],
      meta: { page: 1, limit: 20, total: 0 },
    });
  });

  it('computes pagination flags', () => {
    expect(paginationMeta(42, 2, 20)).toEqual({
      page: 2,
      limit: 20,
      total: 42,
      totalPages: 3,
      hasNext: true,
      hasPrevious: true,
    });
    expect(paginationMeta(0, 1, 20)).toMatchObject({
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    });
  });
});
