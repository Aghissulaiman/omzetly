import { pickFilters } from '../common/filters';
import { asyncHandler, created, ok, paginationMeta } from '../common/http';
import * as service from '../modules/traceability/traceability.service';

export const listQrTokens = asyncHandler(async (req, res) => {
  const query = req.validated.query as Parameters<typeof service.listQrTokens>[0];
  const filters = pickFilters(query as unknown as Record<string, unknown>, ['batch_id']);
  const { rows, total } = await service.listQrTokens(query, filters);
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const issueQrToken = asyncHandler(async (req, res) => {
  const { batchId } = req.validated.body as { batchId: string };
  created(res, await service.issueQrToken(batchId));
});

export const revokeQrToken = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  ok(res, await service.revokeQrToken(id));
});

export const verifyQrToken = asyncHandler(async (req, res) => {
  const { token } = req.validated.params as { token: string };
  ok(res, await service.verifyQrToken(token));
});
