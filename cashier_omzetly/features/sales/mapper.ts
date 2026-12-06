import { channelLabel, statusLabel } from "@/lib/format";
import { paymentMethodLabel } from "@/lib/checkout";
import type { SaleDetailDto, SaleListDto } from "./dto";
import type {
  SaleDetailView,
  SaleLineView,
  SalePaymentView,
  SaleView,
} from "./types";

const paymentStatusLabels: Record<string, string> = {
  settled: "Lunas",
  pending: "Menunggu",
  failed: "Gagal",
  refunded: "Dikembalikan",
};

const paymentFilterKeywords: Record<string, string[]> = {
  cash: ["tunai", "cash"],
  e_wallet: ["e-wallet", "ewallet", "qris", "wallet"],
  bank_transfer: ["transfer"],
  card: ["kartu", "card"],
  other: ["lainnya", "other"],
};

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toId(value: unknown, fallback: string): string {
  return toText(value) || fallback;
}

export function paymentStatusLabel(status: string | null | undefined): string {
  const key = toText(status);
  return paymentStatusLabels[key] ?? (key || "—");
}

export function matchesPaymentFilter(
  paymentMethods: string,
  method: string,
): boolean {
  if (!method) return true;
  const haystack = paymentMethods.toLowerCase();
  const keywords = paymentFilterKeywords[method];
  if (!keywords) return true;
  return keywords.some((keyword) => haystack.includes(keyword));
}

export function mapSale(dto: SaleListDto): SaleView {
  const itemCount = toNumber(dto.item_count);

  return {
    id: dto.id,
    receiptNumber: dto.receipt_number || dto.id.slice(0, 8),
    status: dto.status,
    statusLabel: statusLabel(dto.status || "—"),
    channel: dto.channel,
    channelLabel: channelLabel(dto.channel || "—"),
    soldAt: dto.sold_at,
    itemCount,
    itemsSummary: toText(dto.items_summary) || "Tidak ada rincian item",
    paymentMethods: toText(dto.payment_methods) || "—",
    subtotal: toNumber(dto.subtotal),
    discount: toNumber(dto.discount_amount),
    tax: toNumber(dto.tax_amount),
    total: toNumber(dto.total_amount),
    notes: toText(dto.notes) || null,
  };
}

export function mapSaleDetail(dto: SaleDetailDto): SaleDetailView {
  const base = mapSale(dto);

  const lines: SaleLineView[] = (Array.isArray(dto.lines) ? dto.lines : []).map(
    (line, index) => ({
      id: toId(line.id, `${dto.id}-line-${index}`),
      name: toText(line.product_name_snapshot) || "Produk",
      quantity: toNumber(line.quantity),
      unitPrice: toNumber(line.unit_price),
      discount: toNumber(line.discount_amount),
      tax: toNumber(line.tax_amount),
      lineTotal: toNumber(line.line_total),
    }),
  );

  const payments: SalePaymentView[] = (
    Array.isArray(dto.payments) ? dto.payments : []
  ).map((payment, index) => {
    const method = toText(payment.method);
    return {
      id: toId(payment.id, `${dto.id}-payment-${index}`),
      method,
      methodLabel: method ? paymentMethodLabel(method) : "—",
      amount: toNumber(payment.amount),
      status: toText(payment.status),
      statusLabel: paymentStatusLabel(payment.status),
      reference: toText(payment.reference) || null,
      paidAt: payment.paid_at ?? null,
    };
  });

  return { ...base, lines, payments };
}
