import { UnprocessableError } from '../../common/errors';
import { requestContext } from '../../database/context';
import { insertRecord, listRecords, requireById, updateRecord } from '../../database/repository';
import { table } from '../../database/pool';
import type { Pagination } from '../../common/schema';
import type {
  GenerateRecommendationsInput,
  UpdateRecommendationInput,
} from './recommendations.schema';

export async function generateRecommendations(input: GenerateRecommendationsInput) {
  const asOfDate = input.asOfDate ?? new Date().toISOString().slice(0, 10);
  const created: Record<string, unknown>[] = [];

  const lowStock = await requestContext.db().query<{
    ingredient_id: string;
    name: string;
    reorder_point: string;
    target_stock: string | null;
    on_hand: string;
    base_unit_id: string;
  }>(
    `SELECT i.id AS ingredient_id, i.name, i.reorder_point, i.target_stock,
            coalesce(sum(b.quantity_on_hand), 0) AS on_hand, i.base_unit_id
     FROM ${table('ingredients')} i
     LEFT JOIN ${table('inventory_balances')} b
       ON b.tenant_id = i.tenant_id AND b.ingredient_id = i.id AND b.branch_id = $2
     WHERE i.tenant_id = $1 AND i.is_active
     GROUP BY i.id, i.name, i.reorder_point, i.target_stock, i.base_unit_id
     HAVING coalesce(sum(b.quantity_on_hand), 0) < i.reorder_point`,
    [requestContext.tenantId(), input.branchId],
  );

  for (const row of lowStock.rows) {
    const alreadyExists = await requestContext.db().query(
      `SELECT 1 FROM ${table('recommendations')}
       WHERE tenant_id = $1 AND branch_id = $2 AND ingredient_id = $3
         AND recommendation_type = 'low_stock' AND as_of_date = $4 AND status = 'new' LIMIT 1`,
      [requestContext.tenantId(), input.branchId, row.ingredient_id, asOfDate],
    );
    if (alreadyExists.rowCount) continue;

    const target = Number(row.target_stock ?? Number(row.reorder_point) * 2);
    const suggested = Math.max(0, target - Number(row.on_hand));
    created.push(
      await insertRecord('recommendations', {
        branch_id: input.branchId,
        forecast_run_id: input.forecastRunId ?? null,
        recommendation_type: 'low_stock',
        ingredient_id: row.ingredient_id,
        as_of_date: asOfDate,
        suggested_quantity: suggested.toFixed(4),
        suggested_unit_id: row.base_unit_id,
        confidence: '1.0000',
        explanation: `${row.name} is below its reorder point (${row.reorder_point} on hand ${row.on_hand}). Restock approximately ${suggested.toFixed(2)}.`,
        evidence: JSON.stringify({
          onHand: row.on_hand,
          reorderPoint: row.reorder_point,
          targetStock: row.target_stock,
        }),
      }),
    );
  }

  if (input.forecastRunId) {
    const points = await requestContext.db().query<{
      product_id: string;
      forecast_date: string;
      predicted_quantity: string;
      product_name: string;
    }>(
      `SELECT fp.product_id, fp.forecast_date, fp.predicted_quantity, p.name AS product_name
       FROM ${table('forecast_points')} fp
       JOIN ${table('products')} p ON p.tenant_id = fp.tenant_id AND p.id = fp.product_id
       WHERE fp.tenant_id = $1 AND fp.forecast_run_id = $2 AND fp.product_id IS NOT NULL
       ORDER BY fp.forecast_date ASC`,
      [requestContext.tenantId(), input.forecastRunId],
    );

    for (const point of points.rows) {
      const recipes = await requestContext.db().query<{
        ingredient_id: string;
        quantity: string;
        expected_yield: string;
      }>(
        `SELECT ingredient_id, quantity, expected_yield FROM ${table('recipes')}
         WHERE tenant_id = $1 AND product_id = $2
           AND valid_from <= $3::date AND (valid_until IS NULL OR valid_until >= $3::date)`,
        [requestContext.tenantId(), point.product_id, point.forecast_date],
      );

      for (const recipe of recipes.rows) {
        const needed =
          (Number(recipe.quantity) / Number(recipe.expected_yield)) *
          Number(point.predicted_quantity);
        const balance = await requestContext.db().query<{ on_hand: string }>(
          `SELECT coalesce(sum(quantity_on_hand), 0) AS on_hand FROM ${table('inventory_balances')}
           WHERE tenant_id = $1 AND branch_id = $2 AND ingredient_id = $3`,
          [requestContext.tenantId(), input.branchId, recipe.ingredient_id],
        );
        const shortfall = needed - Number(balance.rows[0]?.on_hand ?? 0);
        if (shortfall <= 0) continue;

        created.push(
          await insertRecord('recommendations', {
            branch_id: input.branchId,
            forecast_run_id: input.forecastRunId,
            recommendation_type: 'purchase_quantity',
            ingredient_id: recipe.ingredient_id,
            as_of_date: asOfDate,
            target_date: point.forecast_date,
            suggested_quantity: shortfall.toFixed(4),
            confidence: '0.8000',
            explanation: `Forecast for ${point.product_name} on ${point.forecast_date} requires about ${needed.toFixed(2)} base units; available stock may fall short by ${shortfall.toFixed(2)}.`,
            evidence: JSON.stringify({
              productId: point.product_id,
              forecastDate: point.forecast_date,
              predictedQuantity: point.predicted_quantity,
              requiredQuantity: needed.toFixed(4),
            }),
          }),
        );
      }
    }
  }

  return created;
}

export async function listRecommendations(
  pagination: Pagination,
  filters: Record<string, unknown>,
) {
  return listRecords({
    table: 'recommendations',
    pagination,
    filters,
    searchColumns: ['explanation'],
    defaultSort: 'created_at',
  });
}

export async function getRecommendation(id: string) {
  return requireById('recommendations', id);
}

export async function updateRecommendation(id: string, input: UpdateRecommendationInput) {
  const current = await requireById<{ status: string }>('recommendations', id, ['status']);
  if (
    current.status === 'accepted' ||
    current.status === 'dismissed' ||
    current.status === 'completed'
  ) {
    if (input.status && input.status !== current.status) {
      throw new UnprocessableError('A decided recommendation cannot be changed');
    }
  }
  return updateRecord('recommendations', id, {
    status: input.status ?? undefined,
    user_feedback: input.feedback ?? undefined,
    acted_at: input.status && input.status !== 'new' ? new Date() : undefined,
  });
}
