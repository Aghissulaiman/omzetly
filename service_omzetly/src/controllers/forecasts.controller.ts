import { writeAudit } from '../common/audit';
import { pickFilters } from '../common/filters';
import { asyncHandler, created, ok, paginationMeta } from '../common/http';
import * as service from '../modules/forecasts/forecasts.service';

export const listRuns = asyncHandler(async (req, res) => {
  const query = req.validated.query as Parameters<typeof service.listForecastRuns>[0];
  const filters = pickFilters(query as unknown as Record<string, unknown>, ['branch_id', 'status']);
  const { rows, total } = await service.listForecastRuns(query, filters);
  ok(res, rows, paginationMeta(total, query.page, query.limit));
});

export const getRun = asyncHandler(async (req, res) => {
  const { id } = req.validated.params as { id: string };
  ok(res, await service.getForecastRun(id));
});

export const monthly = asyncHandler(async (req, res) => {
  ok(
    res,
    await service.monthlyForecast(
      req.validated.query as Parameters<typeof service.monthlyForecast>[0],
    ),
  );
});

export const generate = asyncHandler(async (req, res) => {
  const run = await service.generateForecast(
    req.validated.body as Parameters<typeof service.generateForecast>[0],
  );
  await writeAudit({
    action: 'generate_forecast',
    entityTable: 'forecast_runs',
    entityId: String(run.id),
    newValues: run,
  });
  created(res, run);
});
