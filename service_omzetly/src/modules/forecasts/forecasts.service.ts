import { UnprocessableError } from '../../common/errors';
import { requestContext } from '../../database/context';
import { insertRecord, listRecords, requireById } from '../../database/repository';
import { table } from '../../database/pool';
import type { Pagination } from '../../common/schema';
import type { GenerateForecastInput } from './forecasts.schema';

export async function generateForecast(input: GenerateForecastInput) {
  if (input.productIds.length === 0) {
    throw new UnprocessableError('At least one product is required');
  }

  const trainingUntil = new Date(input.endDate ?? Date.now());
  const trainingFrom = new Date(trainingUntil.getTime() - input.windowDays * 86_400_000);
  const trainingFromDate = trainingFrom.toISOString().slice(0, 10);
  const trainingUntilDate = trainingUntil.toISOString().slice(0, 10);

  const sales = await requestContext.db().query<{ product_id: string; total_quantity: string }>(
    `SELECT sl.product_id, coalesce(sum(sl.quantity), 0) AS total_quantity
     FROM ${table('sale_lines')} sl
     JOIN ${table('sales')} s ON s.tenant_id = sl.tenant_id AND s.id = sl.sale_id
     WHERE sl.tenant_id = $1 AND s.branch_id = $2 AND s.status = 'completed'
       AND (s.sold_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN $3::date AND $4::date
       AND sl.product_id = ANY($5::uuid[])
     GROUP BY sl.product_id`,
    [
      requestContext.tenantId(),
      input.branchId,
      trainingFromDate,
      trainingUntilDate,
      input.productIds,
    ],
  );
  const totals = new Map(sales.rows.map((row) => [row.product_id, Number(row.total_quantity)]));

  const run = await insertRecord('forecast_runs', {
    branch_id: input.branchId,
    model_name: input.modelName ?? 'omzetly-moving-average',
    model_version: '1.0.0',
    method: input.method ?? 'moving_average',
    training_from: trainingFromDate,
    training_until: trainingUntilDate,
    status: 'completed',
    parameters: JSON.stringify({
      windowDays: input.windowDays,
      horizonDays: input.horizonDays,
      productIds: input.productIds,
    }),
    created_by: requestContext.user()?.id ?? null,
  });

  const points: Record<string, unknown>[] = [];
  for (const productId of input.productIds) {
    await requireById('products', productId, ['id']);
    const dailyAverage = (totals.get(productId) ?? 0) / input.windowDays;
    for (let day = 1; day <= input.horizonDays; day += 1) {
      const forecastDate = new Date(trainingUntil.getTime() + day * 86_400_000)
        .toISOString()
        .slice(0, 10);
      points.push(
        await insertRecord('forecast_points', {
          forecast_run_id: run.id,
          product_id: productId,
          forecast_date: forecastDate,
          predicted_quantity: dailyAverage.toFixed(4),
          lower_bound: (dailyAverage * 0.8).toFixed(4),
          upper_bound: (dailyAverage * 1.2).toFixed(4),
          confidence: '0.8000',
        }),
      );
    }
  }

  return { ...run, points };
}

export async function getForecastRun(id: string) {
  const run = await requireById('forecast_runs', id);
  const points = await requestContext
    .db()
    .query(
      `SELECT * FROM ${table('forecast_points')} WHERE tenant_id = $1 AND forecast_run_id = $2 ORDER BY forecast_date, product_id`,
      [requestContext.tenantId(), id],
    );
  return { ...run, points: points.rows };
}

export async function listForecastRuns(pagination: Pagination, filters: Record<string, unknown>) {
  return listRecords({
    table: 'forecast_runs',
    pagination,
    filters,
    searchColumns: ['model_name'],
    defaultSort: 'generated_at',
  });
}
