import { apiGet } from "@/lib/api/browser";
import type {
  StockBalanceDto,
  StockIngredientDto,
  StockLocationDto,
} from "./dto";

const LIST_LIMIT = 100;

function safeArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

export type StockOverviewDto = {
  ingredients: StockIngredientDto[];
  balances: StockBalanceDto[];
  locations: StockLocationDto[];
};

export async function fetchStockOverview(): Promise<StockOverviewDto> {
  const [core, locations] = await Promise.all([
    Promise.all([
      apiGet<StockIngredientDto[]>(
        `/ingredients?limit=${LIST_LIMIT}&sort=name&order=asc`,
      ),
      apiGet<StockBalanceDto[]>(`/inventory/balances?limit=${LIST_LIMIT}`),
    ]),
    // Lokasi hanya memperkaya tampilan; kegagalan akses tidak boleh
    // menggagalkan seluruh halaman stok.
    apiGet<StockLocationDto[]>(
      `/locations?limit=${LIST_LIMIT}&sort=name&order=asc`,
    ).then(
      (response) => safeArray(response.data),
      () => [] as StockLocationDto[],
    ),
  ]);

  const [ingredients, balances] = core;

  return {
    ingredients: safeArray(ingredients.data),
    balances: safeArray(balances.data),
    locations,
  };
}
