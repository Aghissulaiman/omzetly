import { asyncHandler, ok } from '../common/http';
import * as service from '../modules/reports/reports.service';

export const daily = asyncHandler(async (req, res) => {
  ok(
    res,
    await service.dailySummary(req.validated.query as Parameters<typeof service.dailySummary>[0]),
  );
});

export const productMargin = asyncHandler(async (req, res) => {
  ok(
    res,
    await service.productMargin(req.validated.query as Parameters<typeof service.productMargin>[0]),
  );
});

export const topProducts = asyncHandler(async (req, res) => {
  ok(
    res,
    await service.topProducts(req.validated.query as Parameters<typeof service.topProducts>[0]),
  );
});

export const inventoryValuation = asyncHandler(async (_req, res) => {
  ok(res, await service.inventoryValuation());
});

export const lowStock = asyncHandler(async (_req, res) => {
  ok(res, await service.lowStock());
});

export const cashFlow = asyncHandler(async (req, res) => {
  ok(
    res,
    await service.cashFlow(req.validated.query as Parameters<typeof service.cashFlow>[0]),
  );
});
