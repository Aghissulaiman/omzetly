import { pickFilters } from '../common/filters';
import { asyncHandler, created, ok, paginationMeta } from '../common/http';
import * as service from '../modules/recommendations/recommendations.service';

export const list = asyncHandler(async (req, res) => {
  const query = req.validated.query as Parameters<typeof service.listRecommendations>[0];
  const filters = pickFilters(query as unknown as Record<string, unknown>, [
    'branch_id',
    'recommendation_type',
    'status',
    'product_id',
    'ingredient_id',
  ]);
  const { rows, total } = await service.listRecommendations(query, filters);
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const getById = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  ok(res, await service.getRecommendation(id));
});

export const generate = asyncHandler(async (req, res) => {
  created(
    res,
    await service.generateRecommendations(
      req.validated.body as Parameters<typeof service.generateRecommendations>[0],
    ),
  );
});

export const update = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  const input = req.validated.body as Parameters<typeof service.updateRecommendation>[1];
  ok(res, await service.updateRecommendation(id, input));
});
