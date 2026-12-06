export type SaleView = {
  id: string;
  receiptNumber: string;
  status: string;
  statusLabel: string;
  channel: string;
  channelLabel: string;
  soldAt: string;
  itemCount: number;
  itemsSummary: string;
  paymentMethods: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes: string | null;
};

export type SaleLineView = {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  tax: number;
  lineTotal: number;
};

export type SalePaymentView = {
  id: string;
  method: string;
  methodLabel: string;
  amount: number;
  status: string;
  statusLabel: string;
  reference: string | null;
  paidAt: string | null;
};

export type SaleDetailView = SaleView & {
  lines: SaleLineView[];
  payments: SalePaymentView[];
};

export type SalesFilterState = {
  search: string;
  status: string;
  channel: string;
  fromDate: string;
  toDate: string;
  payment: string;
};

export const EMPTY_SALES_FILTERS: SalesFilterState = {
  search: "",
  status: "",
  channel: "",
  fromDate: "",
  toDate: "",
  payment: "",
};

export const saleStatusOptions = [
  { value: "", label: "Semua status" },
  { value: "completed", label: "Selesai" },
  { value: "voided", label: "Dibatalkan" },
  { value: "refunded", label: "Dikembalikan" },
  { value: "draft", label: "Draft" },
] as const;

export const saleChannelOptions = [
  { value: "", label: "Semua channel" },
  { value: "in_store", label: "Toko" },
  { value: "online", label: "Online" },
  { value: "manual", label: "Manual" },
  { value: "other", label: "Lainnya" },
] as const;

export const salePaymentOptions = [
  { value: "", label: "Semua metode bayar" },
  { value: "cash", label: "Tunai" },
  { value: "e_wallet", label: "E-Wallet / QRIS" },
  { value: "bank_transfer", label: "Transfer bank" },
  { value: "card", label: "Kartu" },
  { value: "other", label: "Lainnya" },
] as const;
