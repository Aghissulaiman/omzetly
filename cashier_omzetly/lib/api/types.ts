export type ApiMeta = {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  hasNext?: boolean;
  hasPrevious?: boolean;
};

export type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  meta?: ApiMeta;
  error?: { code?: string; message?: string };
  requestId?: string;
};

export type DailySummaryRow = {
  business_date: string;
  branch_id?: string;
  transaction_count: string | number;
  gross_sales: string;
  discounts: string;
  net_sales: string;
  recorded_expenses: string;
  estimated_waste_loss: string;
};

export type TopProductRow = {
  product_id: string;
  product_name_snapshot: string;
  units_sold: string;
  net_sales: string;
  gross_profit: string;
};

export type SaleRow = {
  id: string;
  receipt_number: string;
  status: "draft" | "completed" | "voided" | "refunded" | string;
  channel: "in_store" | "online" | "manual" | "other" | string;
  sold_at: string;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  total_amount: string;
  branch_id?: string;
  items_summary?: string;
  item_count?: number;
  payment_methods?: string;
};

export type LowStockRow = {
  ingredient_id: string;
  name: string;
  sku: string | null;
  reorder_point: string;
  target_stock: string | null;
  quantity_on_hand: string;
  base_unit: string;
};

export type ProductRow = {
  id: string;
  name: string;
  sku: string | null;
  cost_price: string | null;
  sale_price: string | null;
  is_active: boolean;
};

export type DashboardTotals = {
  netSales: number;
  grossSales: number;
  transactions: number;
  wasteLoss: number;
  productCount: number;
  salesCount: number;
  lowStockCount: number;
};

export type DashboardData = {
  user: {
    id: string;
    email: string;
    displayName: string;
    role: string;
    tenantId: string;
    tenantName: string;
  };
  daily: DailySummaryRow[];
  topProducts: TopProductRow[];
  sales: SaleRow[];
  lowStock: LowStockRow[];
  totals: DashboardTotals;
  periodLabel: string;
  warnings: string[];
};
