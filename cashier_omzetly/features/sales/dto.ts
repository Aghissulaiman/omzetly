export type SaleListDto = {
  id: string;
  receipt_number: string;
  status: string;
  channel: string;
  sold_at: string;
  subtotal: string | number;
  discount_amount: string | number;
  tax_amount: string | number;
  total_amount: string | number;
  notes?: string | null;
  items_summary?: string | null;
  item_count?: string | number | null;
  payment_methods?: string | null;
};

export type SaleLineDto = {
  id?: string;
  product_name_snapshot?: string | null;
  quantity?: string | number | null;
  unit_price?: string | number | null;
  discount_amount?: string | number | null;
  tax_amount?: string | number | null;
  line_total?: string | number | null;
};

export type SalePaymentDto = {
  id?: string;
  method?: string | null;
  amount?: string | number | null;
  status?: string | null;
  reference?: string | null;
  paid_at?: string | null;
};

export type SaleDetailDto = SaleListDto & {
  lines?: SaleLineDto[] | null;
  payments?: SalePaymentDto[] | null;
};
