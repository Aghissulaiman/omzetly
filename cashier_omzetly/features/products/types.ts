export type ProductAvailability = "available" | "low" | "out" | "inactive";

export type ProductCategory = {
  id: string;
  name: string;
};

export type ProductView = {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  imageUrl: string | null;
  categoryId: string | null;
  categoryName: string;
  price: number;
  availability: ProductAvailability;
  isActive: boolean;
  trackInventory: boolean;
  stockHint: string | null;
  recipeSummary: string | null;
};

export type ProductFilterState = {
  query: string;
  categoryId: string;
  availability: "" | ProductAvailability;
};

export const EMPTY_PRODUCT_FILTERS: ProductFilterState = {
  query: "",
  categoryId: "",
  availability: "",
};

export const productAvailabilityLabel: Record<ProductAvailability, string> = {
  available: "Tersedia",
  low: "Stok menipis",
  out: "Habis",
  inactive: "Nonaktif",
};
