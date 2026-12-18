import type {
  StockBalanceDto,
  StockIngredientDto,
  StockLocationDto,
} from "./dto";
import type { StockStatus, StockSummary, StockView } from "./types";

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

const statusOrder: Record<StockStatus, number> = {
  out: 0,
  low: 1,
  safe: 2,
};

export function resolveStockStatus(
  quantity: number,
  reorderPoint: number,
): StockStatus {
  if (quantity <= 0) return "out";
  if (reorderPoint > 0 && quantity <= reorderPoint) return "low";
  return "safe";
}

export function mapStockItems(
  ingredients: StockIngredientDto[],
  balances: StockBalanceDto[],
  locations: StockLocationDto[],
): StockView[] {
  const locationNames = new Map(
    locations.map((location) => [location.id, toText(location.name)]),
  );

  const balanceByIngredient = new Map<
    string,
    { quantity: number; locationIds: Set<string> }
  >();

  for (const balance of balances) {
    const ingredientId = toText(balance.ingredient_id);
    if (!ingredientId) continue;

    const entry = balanceByIngredient.get(ingredientId) ?? {
      quantity: 0,
      locationIds: new Set<string>(),
    };
    entry.quantity += toNumber(balance.quantity_on_hand);
    const locationId = toText(balance.location_id);
    if (locationId) entry.locationIds.add(locationId);
    balanceByIngredient.set(ingredientId, entry);
  }

  return ingredients
    .map((ingredient) => {
      const balance = balanceByIngredient.get(ingredient.id);
      const targetStockValue =
        ingredient.target_stock === null ||
        ingredient.target_stock === undefined
          ? null
          : toNumber(ingredient.target_stock);
      // Bahan yang baru dibuat belum punya baris inventory balance.
      // Pakai stok target dari modul Bahan Baku supaya tidak tampil 0.
      const quantity = balance?.quantity ?? targetStockValue ?? 0;
      const reorderPoint = toNumber(ingredient.reorder_point);
      const locationNamesForItem = [...(balance?.locationIds ?? [])]
        .map((locationId) => locationNames.get(locationId))
        .filter((name): name is string => Boolean(name));

      return {
        id: ingredient.id,
        name: ingredient.name,
        sku: toText(ingredient.sku) || null,
        unit:
          toText(ingredient.base_unit_symbol) ||
          toText(ingredient.base_unit_name),
        quantity,
        reorderPoint,
        targetStock: targetStockValue,
        status: resolveStockStatus(quantity, reorderPoint),
        locationLabel:
          locationNamesForItem.length > 1
            ? `${locationNamesForItem.length} lokasi`
            : locationNamesForItem[0] ?? "—",
        locationCount: locationNamesForItem.length,
        isActive: ingredient.is_active !== false,
      } satisfies StockView;
    })
    .sort((a, b) => {
      const statusDifference = statusOrder[a.status] - statusOrder[b.status];
      if (statusDifference !== 0) return statusDifference;
      return a.name.localeCompare(b.name, "id");
    });
}

export function summarizeStock(items: StockView[]): StockSummary {
  return items.reduce<StockSummary>(
    (summary, item) => {
      summary.total += 1;
      summary[item.status] += 1;
      return summary;
    },
    { total: 0, safe: 0, low: 0, out: 0 },
  );
}
