export type StockStatus = "safe" | "low" | "out";

export type StockView = {
  id: string;
  name: string;
  sku: string | null;
  unit: string;
  quantity: number;
  reorderPoint: number;
  targetStock: number | null;
  status: StockStatus;
  locationLabel: string;
  locationCount: number;
  isActive: boolean;
};

export type StockFilterState = {
  query: string;
  status: "" | StockStatus;
};

export type StockSummary = {
  total: number;
  safe: number;
  low: number;
  out: number;
};

export const EMPTY_STOCK_FILTERS: StockFilterState = {
  query: "",
  status: "",
};

export const stockStatusLabel: Record<StockStatus, string> = {
  safe: "Aman",
  low: "Menipis",
  out: "Habis",
};
