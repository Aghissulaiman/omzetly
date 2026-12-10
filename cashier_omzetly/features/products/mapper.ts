import type {
  ProductBalanceDto,
  ProductCategoryDto,
  ProductDto,
  ProductIngredientDto,
} from "./dto";
import type {
  ProductAvailability,
  ProductCategory,
  ProductView,
} from "./types";

const LOW_PORTION_THRESHOLD = 5;

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function availabilityCopy(
  availability: ProductAvailability,
  minimumPortions: number,
  lowIngredientCount: number,
  consideredIngredients: number,
  trackInventory: boolean,
): string | null {
  if (availability === "inactive") return "Produk sedang tidak dijual";
  if (!trackInventory) return "Stok produk tidak dilacak";
  if (consideredIngredients === 0) return "Belum punya resep bahan";
  if (availability === "out") return "Bahan baku habis";

  const portions = Math.max(0, Math.floor(minimumPortions));
  if (availability === "low") {
    if (minimumPortions <= LOW_PORTION_THRESHOLD) {
      return `Perkiraan sisa ${portions} porsi`;
    }
    return `${lowIngredientCount} bahan di bawah batas aman`;
  }
  return `Perkiraan sisa ${portions} porsi`;
}

export function mapProductCategories(
  rows: ProductCategoryDto[],
): ProductCategory[] {
  const seen = new Set<string>();
  const categories: ProductCategory[] = [];

  for (const row of rows) {
    const name = toText(row.name);
    if (!row.id || !name || seen.has(row.id)) continue;
    seen.add(row.id);
    categories.push({ id: row.id, name });
  }

  return categories.sort((a, b) => a.name.localeCompare(b.name, "id"));
}

export function mapProducts(
  products: ProductDto[],
  categories: ProductCategoryDto[],
  ingredients: ProductIngredientDto[],
  balances: ProductBalanceDto[] | null,
): ProductView[] {
  const stockKnown = balances !== null;
  const categoryNames = new Map(
    categories.map((category) => [category.id, toText(category.name)]),
  );

  const ingredientMeta = new Map(
    ingredients.map((ingredient) => [
      ingredient.id,
      {
        reorderPoint: toNumber(ingredient.reorder_point),
        unit: toText(ingredient.base_unit_symbol),
      },
    ]),
  );

  const stockByIngredient = new Map<string, number>();
  for (const balance of balances ?? []) {
    const ingredientId = toText(balance.ingredient_id);
    if (!ingredientId) continue;
    stockByIngredient.set(
      ingredientId,
      (stockByIngredient.get(ingredientId) ?? 0) + toNumber(balance.quantity_on_hand),
    );
  }

  return products.map((product) => {
    const recipes = Array.isArray(product.ingredients)
      ? product.ingredients.filter((recipe) =>
          Boolean(toText(recipe.ingredientId)),
        )
      : [];

    const isActive = product.is_active !== false;
    const trackInventory = product.track_inventory !== false;
    let minimumPortions = Number.POSITIVE_INFINITY;
    let lowIngredientCount = 0;
    let consideredIngredients = 0;
    let hasEmptyIngredient = false;

    if (stockKnown) {
      for (const recipe of recipes) {
        const ingredientId = toText(recipe.ingredientId);
        const required = toNumber(recipe.quantity);
        const yieldValue = toNumber(recipe.expectedYield) || 1;
        if (!ingredientId || required <= 0) continue;

        const effectiveRequirement = required / yieldValue;
        const onHand = stockByIngredient.get(ingredientId) ?? 0;
        const meta = ingredientMeta.get(ingredientId);

        consideredIngredients += 1;
        minimumPortions = Math.min(
          minimumPortions,
          onHand / effectiveRequirement,
        );
        if (onHand <= 0) hasEmptyIngredient = true;
        if (meta && meta.reorderPoint > 0 && onHand <= meta.reorderPoint) {
          lowIngredientCount += 1;
        }
      }
    }

    let availability: ProductAvailability;
    if (!isActive) {
      availability = "inactive";
    } else if (!stockKnown) {
      // Data stok tidak dapat diakses: tetap jual produk, tandai stok belum pasti.
      availability = "available";
    } else if (!trackInventory || consideredIngredients === 0) {
      availability = "available";
    } else if (hasEmptyIngredient || minimumPortions <= 0) {
      availability = "out";
    } else if (
      lowIngredientCount > 0 ||
      minimumPortions <= LOW_PORTION_THRESHOLD
    ) {
      availability = "low";
    } else {
      availability = "available";
    }

    const recipeSummary = toText(product.ingredients_summary);
    const categoryId = toText(product.category_id) || null;

    return {
      id: product.id,
      name: product.name,
      sku: toText(product.sku) || null,
      barcode: toText(product.barcode) || null,
      imageUrl: toText(product.image_url) || null,
      categoryId,
      categoryName:
        (categoryId ? categoryNames.get(categoryId) : "") || "Tanpa kategori",
      price: toNumber(product.sale_price),
      availability,
      isActive,
      trackInventory,
      stockHint:
        !stockKnown && availability !== "inactive"
          ? "Ketersediaan stok belum dapat dipastikan"
          : availabilityCopy(
              availability,
              minimumPortions,
              lowIngredientCount,
              consideredIngredients,
              trackInventory,
            ),
      recipeSummary: recipeSummary && recipeSummary !== "—" ? recipeSummary : null,
    };
  });
}
