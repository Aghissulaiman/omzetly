export type ProductRecipeDto = {
  ingredientId?: string | null;
  quantity?: string | number | null;
  expectedYield?: string | number | null;
  validFrom?: string | null;
  validUntil?: string | null;
};

export type ProductDto = {
  id: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  category_id?: string | null;
  image_url?: string | null;
  sale_price?: string | number | null;
  is_active?: boolean | null;
  track_inventory?: boolean | null;
  ingredients?: ProductRecipeDto[] | null;
  ingredients_summary?: string | null;
};

export type ProductCategoryDto = {
  id: string;
  name?: string | null;
};

export type ProductIngredientDto = {
  id: string;
  reorder_point?: string | number | null;
  base_unit_symbol?: string | null;
};

export type ProductBalanceDto = {
  ingredient_id?: string | null;
  quantity_on_hand?: string | number | null;
};
