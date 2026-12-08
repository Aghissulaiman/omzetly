export const RECEIPT_STORAGE_KEY = "omzetly:last-receipt";
export const PENDING_ORDER_STORAGE_KEY = "omzetly:pending-order";

export type PendingOrderItem = {
  productId: string;
  name: string;
  price: number;
  qty: number;
};

export type PendingOrder = {
  saleId?: string;
  branchId: string;
  branchName: string;
  branchAddress?: string;
  branchPhone?: string;
  tenantName?: string;
  cashierName?: string;
  customerName?: string;
  orderType?: string;
  receiptNumber: string;
  items: PendingOrderItem[];
  subtotal: number;
  total: number;
  paymentMethod: string;
  cashReceived: number;
  change: number;
  createdAt: string;
};

export type ReceiptItem = {
  name: string;
  price: number;
  qty: number;
};

export type ReceiptPayment = {
  method: string;
  amount: number;
  reference?: string;
};

export type ReceiptContacts = {
  whatsapp?: string;
  instagram?: string;
  website?: string;
};

export type CheckoutReceipt = {
  receiptNumber: string;
  saleNumber?: string;
  tenantName?: string;
  branchName: string;
  branchAddress?: string;
  branchPhone?: string;
  cashierName?: string;
  customerName?: string;
  orderType?: string;
  soldAt: string;
  items: ReceiptItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paymentMethod: string;
  cashReceived: number;
  change: number;
  notes?: string;
  payments?: ReceiptPayment[];
  contacts?: ReceiptContacts;
  status?: string;
};

const paymentLabels: Record<string, string> = {
  cash: "Tunai",
  e_wallet: "E-Wallet / QRIS",
  bank_transfer: "Transfer bank",
  card: "Kartu (debit/kredit)",
  other: "Lainnya",
};

export function paymentMethodLabel(method: string): string {
  return paymentLabels[method] ?? method;
}

const receiptPaymentLabels: Record<string, string> = {
  cash: "Tunai",
  e_wallet: "E-Wallet",
  bank_transfer: "Transfer",
  card: "Kartu",
  other: "Lainnya",
};

export function receiptPaymentLabel(method: string): string {
  return receiptPaymentLabels[method] ?? paymentMethodLabel(method);
}
