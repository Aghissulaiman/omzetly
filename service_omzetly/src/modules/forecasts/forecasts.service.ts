import { UnprocessableError } from '../../common/errors';
import { asStringFeatures, derivePlanTier } from '../../common/plan-features';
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

interface MonthlyForecastInput {
  branchId?: string;
  days?: number;
  from?: string;
  to?: string;
}

const DAY_MS = 86_400_000;

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

export async function monthlyForecast(input: MonthlyForecastInput) {
  const db = requestContext.db();
  const tenantId = requestContext.tenantId();

  const tenant = await db.query<{
    timezone: string | null;
    plan_tier: string | null;
    features: unknown;
  }>(
    `SELECT t.timezone, t.plan_tier, p.features
     FROM ${table('tenants')} t
     LEFT JOIN ${table('subscriptions')} s
       ON s.tenant_id = t.id
      AND s.status IN ('active', 'trialing')
      AND (s.current_period_end IS NULL OR s.current_period_end > now())
     LEFT JOIN ${table('plans')} p ON p.id = s.plan_id
     WHERE t.id = $1`,
    [tenantId],
  );
  const timezone = tenant.rows[0]?.timezone ?? 'Asia/Jakarta';
  const storedTier = tenant.rows[0]?.plan_tier === 'advance' ? 'advance' : 'lite';
  const features = asStringFeatures(tenant.rows[0]?.features);
  const planTier = features.length > 0 ? derivePlanTier(features, storedTier) : storedTier;

  // Custom date range (from/to) when provided; otherwise fall back to days.
  let fromDate: string;
  let toDate: string;
  if (input.from && input.to) {
    fromDate = input.from;
    toDate = input.to;
  } else {
    const until = new Date();
    const since = new Date(until.getTime() - (input.days ?? 30) * DAY_MS);
    fromDate = since.toISOString().slice(0, 10);
    toDate = until.toISOString().slice(0, 10);
  }
  const days = Math.max(
    1,
    Math.round((new Date(`${toDate}T00:00:00Z`).getTime() - new Date(`${fromDate}T00:00:00Z`).getTime()) / DAY_MS) + 1,
  );

  const products = await db.query<{
    id: string;
    name: string;
    sku: string | null;
    barcode: string | null;
  }>(
    `SELECT id, name, sku, barcode
     FROM ${table('products')}
     WHERE tenant_id = $1 AND is_active
     ORDER BY name`,
    [tenantId],
  );

  // Sales totals over the training window.
  const params: unknown[] = [tenantId, timezone, fromDate, toDate];
  let branchParam: number | null = null;
  if (input.branchId) {
    params.push(input.branchId);
    branchParam = params.length;
  }
  const branchClause = branchParam ? ` AND s.branch_id = $${branchParam}` : '';

  const sales = await db.query<{ product_id: string; total_quantity: string }>(
    `SELECT sl.product_id, sum(sl.quantity)::numeric AS total_quantity
     FROM ${table('sale_lines')} sl
     JOIN ${table('sales')} s ON s.tenant_id = sl.tenant_id AND s.id = sl.sale_id
     WHERE sl.tenant_id = $1 AND s.status = 'completed'
       AND (s.sold_at AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date${branchClause}
     GROUP BY sl.product_id`,
    params,
  );
  const soldByProduct = new Map(
    sales.rows.map((row) => [row.product_id, Number(row.total_quantity)]),
  );

  // Active recipes joined with current on-hand balances. DISTINCT ON keeps the
  // most recent recipe version per product/ingredient pair.
  const stockParams: unknown[] = [tenantId];
  let stockBranchParam: number | null = null;
  if (input.branchId) {
    stockParams.push(input.branchId);
    stockBranchParam = stockParams.length;
  }
  const balanceBranchClause = stockBranchParam
    ? ` AND ib.branch_id = $${stockBranchParam}`
    : '';

  const recipes = await db.query<{
    product_id: string;
    ingredient_id: string;
    ingredient_name: string;
    unit_symbol: string;
    quantity: string;
    expected_yield: string;
    on_hand: string;
  }>(
    `SELECT DISTINCT ON (r.product_id, r.ingredient_id)
            r.product_id, r.ingredient_id, i.name AS ingredient_name,
            u.symbol AS unit_symbol, r.quantity, r.expected_yield,
            coalesce(sum(ib.quantity_on_hand), 0)::numeric(18,4) AS on_hand
     FROM ${table('recipes')} r
     JOIN ${table('ingredients')} i
       ON i.tenant_id = r.tenant_id AND i.id = r.ingredient_id
     JOIN ${table('units')} u
       ON u.tenant_id = i.tenant_id AND u.id = i.base_unit_id
     LEFT JOIN ${table('inventory_balances')} ib
       ON ib.tenant_id = r.tenant_id AND ib.ingredient_id = r.ingredient_id${balanceBranchClause}
     WHERE r.tenant_id = $1
       AND r.valid_from <= current_date
       AND (r.valid_until IS NULL OR r.valid_until >= current_date)
     GROUP BY r.product_id, r.ingredient_id, i.name, u.symbol,
              r.quantity, r.expected_yield, r.valid_from
     ORDER BY r.product_id, r.ingredient_id, r.valid_from DESC`,
    stockParams,
  );

  interface RecipeRow {
    productId: string;
    ingredientId: string;
    ingredientName: string;
    unitSymbol: string;
    quantity: number;
    expectedYield: number;
    onHand: number;
  }

  const recipesByProduct = new Map<string, RecipeRow[]>();
  const ingredientMeta = new Map<
    string,
    { name: string; unit: string; onHand: number }
  >();
  for (const row of recipes.rows) {
    const quantity = Number(row.quantity);
    const expectedYield = Number(row.expected_yield) || 1;
    const onHand = Number(row.on_hand);
    if (quantity <= 0) continue;

    const entry: RecipeRow = {
      productId: row.product_id,
      ingredientId: row.ingredient_id,
      ingredientName: row.ingredient_name,
      unitSymbol: row.unit_symbol,
      quantity,
      expectedYield,
      onHand,
    };
    const list = recipesByProduct.get(row.product_id) ?? [];
    list.push(entry);
    recipesByProduct.set(row.product_id, list);

    const meta = ingredientMeta.get(row.ingredient_id);
    if (meta) {
      meta.onHand = Math.max(meta.onHand, onHand);
    } else {
      ingredientMeta.set(row.ingredient_id, {
        name: row.ingredient_name,
        unit: row.unit_symbol,
        onHand,
      });
    }
  }

  const productRows = products.rows.map((product) => {
    const totalSold = soldByProduct.get(product.id) ?? 0;
    const avgSoldPerDay = totalSold / days;
    const monthlyNeed = avgSoldPerDay * 30;
    const monthlyTarget = monthlyNeed * 1.1;

    const recipesForProduct = recipesByProduct.get(product.id) ?? [];
    let currentStock: number | null = null;
    if (recipesForProduct.length > 0) {
      currentStock = Number.POSITIVE_INFINITY;
      for (const recipe of recipesForProduct) {
        const portions =
          (recipe.onHand * recipe.expectedYield) / recipe.quantity;
        currentStock = Math.min(currentStock, portions);
      }
      currentStock = round4(Math.max(0, currentStock));
    }

    const recommendedRestock = Math.max(
      0,
      Math.ceil(monthlyTarget - (currentStock ?? 0)),
    );

    return {
      productId: product.id,
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      currentStock,
      avgSoldPerDay: round4(avgSoldPerDay),
      totalSold: round4(totalSold),
      monthlyNeed: round4(monthlyNeed),
      recommendedRestock,
      recipes: recipesForProduct,
    };
  });

  productRows.sort(
    (a, b) =>
      b.recommendedRestock - a.recommendedRestock || a.name.localeCompare(b.name, 'id'),
  );

  const response: Record<string, unknown> = {
    planTier,
    period: { from: fromDate, to: toDate, days },
    branchId: input.branchId ?? null,
    products: productRows.map(({ recipes: _recipes, ...row }) => row),
  };

  if (planTier === 'advance') {
    const branchSales = await db.query<{
      branch_id: string;
      branch_name: string;
      product_id: string;
      total_quantity: string;
    }>(
      `SELECT s.branch_id, b.name AS branch_name, sl.product_id,
              sum(sl.quantity)::numeric AS total_quantity
       FROM ${table('sale_lines')} sl
       JOIN ${table('sales')} s ON s.tenant_id = sl.tenant_id AND s.id = sl.sale_id
       JOIN ${table('branches')} b
         ON b.tenant_id = s.tenant_id AND b.id = s.branch_id
       WHERE sl.tenant_id = $1 AND s.status = 'completed'
         AND (s.sold_at AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date${branchClause}
       GROUP BY s.branch_id, b.name, sl.product_id`,
      params,
    );

    interface BranchBucket {
      branchId: string;
      branchName: string;
      totalSold: number;
      products: Map<string, number>;
    }
    const branchBuckets = new Map<string, BranchBucket>();
    for (const row of branchSales.rows) {
      const bucket =
        branchBuckets.get(row.branch_id) ??
        ({
          branchId: row.branch_id,
          branchName: row.branch_name,
          totalSold: 0,
          products: new Map<string, number>(),
        } satisfies BranchBucket);
      const quantity = Number(row.total_quantity);
      bucket.totalSold += quantity;
      bucket.products.set(
        row.product_id,
        (bucket.products.get(row.product_id) ?? 0) + quantity,
      );
      branchBuckets.set(row.branch_id, bucket);
    }

    const nameById = new Map(products.rows.map((row) => [row.id, row.name]));
    response.branches = [...branchBuckets.values()]
      .map((bucket) => {
        const avgSoldPerDay = bucket.totalSold / days;
        const topProducts = [...bucket.products.entries()]
          .map(([productId, quantity]) => ({
            productId,
            name: nameById.get(productId) ?? 'Produk',
            avgSoldPerDay: round4(quantity / days),
          }))
          .sort((a, b) => b.avgSoldPerDay - a.avgSoldPerDay)
          .slice(0, 5);
        return {
          branchId: bucket.branchId,
          branchName: bucket.branchName,
          avgSoldPerDay: round4(avgSoldPerDay),
          recommendedRestock: Math.ceil(avgSoldPerDay * 30 * 1.1),
          topProducts,
        };
      })
      .sort((a, b) => b.recommendedRestock - a.recommendedRestock);

    // Convert recommended monthly portions into ingredient quantities.
    const needByIngredient = new Map<
      string,
      { required: number; name: string; unit: string }
    >();
    for (const product of productRows) {
      const portions = product.monthlyNeed;
      if (portions <= 0) continue;
      for (const recipe of product.recipes) {
        const required = (portions * recipe.quantity) / recipe.expectedYield;
        const current = needByIngredient.get(recipe.ingredientId);
        if (current) {
          current.required += required;
        } else {
          needByIngredient.set(recipe.ingredientId, {
            required,
            name: recipe.ingredientName,
            unit: recipe.unitSymbol,
          });
        }
      }
    }

    response.ingredientNeeds = [...needByIngredient.entries()]
      .map(([ingredientId, need]) => {
        const meta = ingredientMeta.get(ingredientId);
        const onHand = meta?.onHand ?? 0;
        return {
          ingredientId,
          name: need.name,
          unit: need.unit,
          requiredQuantity: round4(need.required),
          onHand: round4(onHand),
          shortfall: round4(Math.max(0, need.required - onHand)),
        };
      })
      .filter((row) => row.requiredQuantity > 0)
      .sort((a, b) => b.shortfall - a.shortfall || a.name.localeCompare(b.name, 'id'));
  }

  return response;
}
