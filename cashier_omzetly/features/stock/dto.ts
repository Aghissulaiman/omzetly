export type StockIngredientDto = {
  id: string;
  name: string;
  sku?: string | null;
  reorder_point?: string | number | null;
  target_stock?: string | number | null;
  base_unit_name?: string | null;
  base_unit_symbol?: string | null;
  is_active?: boolean | null;
};

export type StockBalanceDto = {
  ingredient_id?: string | null;
  location_id?: string | null;
  quantity_on_hand?: string | number | null;
};

export type StockLocationDto = {
  id: string;
  name?: string | null;
  is_active?: boolean | null;
};
