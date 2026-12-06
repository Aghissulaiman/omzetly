import { apiGet } from "@/lib/api/browser";
import type {
  ProductBalanceDto,
  ProductCategoryDto,
  ProductDto,
  ProductIngredientDto,
} from "./dto";

const LIST_LIMIT = 100;

function safeArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

export type ProductCatalogDto = {
  products: ProductDto[];
  categories: ProductCategoryDto[];
  ingredients: ProductIngredientDto[];
  /** `null` berarti data stok tidak dapat diakses, bukan berarti stok kosong. */
  balances: ProductBalanceDto[] | null;
};

export async function fetchProductCatalog(): Promise<ProductCatalogDto> {
  const [products, categories, ingredients, balances] = await Promise.allSettled([
    apiGet<ProductDto[]>(
      `/products?limit=${LIST_LIMIT}&sort=name&order=asc`,
    ),
    apiGet<ProductCategoryDto[]>(
      `/categories?limit=${LIST_LIMIT}&sort=name&order=asc`,
    ),
    apiGet<ProductIngredientDto[]>(
      `/ingredients?limit=${LIST_LIMIT}&sort=name&order=asc`,
    ),
    apiGet<ProductBalanceDto[]>(`/inventory/balances?limit=${LIST_LIMIT}`),
  ]);

  if (products.status === "rejected") throw products.reason;

  const categoryData =
    categories.status === "fulfilled" ? safeArray(categories.value.data) : [];
  const ingredientData =
    ingredients.status === "fulfilled" ? safeArray(ingredients.value.data) : [];
  const balanceData =
    balances.status === "fulfilled" ? safeArray(balances.value.data) : null;

  return {
    products: safeArray(products.value.data),
    categories: categoryData,
    ingredients: ingredientData,
    balances: balanceData,
  };
}
