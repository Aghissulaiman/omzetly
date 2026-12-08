import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDecimal,
  formatNumber,
} from "@/lib/format";
import type { ColumnFormat, FieldFormat } from "./types";
import { relationOptions } from "./dummy-data";

/** Shared helpers for the dummy module UI (no network, pure presentation). */

export type DisplayFormat = ColumnFormat | FieldFormat;

const labels: Record<string, string> = {
  true: "Aktif",
  false: "Nonaktif",
  completed: "Selesai",
  draft: "Draft",
  voided: "Dibatalkan",
  refunded: "Refund",
  posted: "Diposting",
  ordered: "Dipesan",
  received: "Diterima",
  pending: "Tertunda",
  settled: "Lunas",
  failed: "Gagal",
  active: "Aktif",
  inactive: "Nonaktif",
  invited: "Diundang",
  revoked: "Dicabut",
  unverified: "Belum diverifikasi",
  verified: "Terverifikasi",
  rejected: "Ditolak",
  accepted: "Diterima",
  cancelled: "Dibatalkan",
  new: "Baru",
  dismissed: "Diabaikan",
  expired: "Kedaluwarsa",
  partially_received: "Diterima sebagian",
  released: "Dilepas",
  recalled: "Ditarik",
  damage: "Rusak",
  spoilage: "Rusak",
  waste: "Limbah",
  quality_issue: "Masalah kualitas",
  overproduction: "Kelebihan produksi",
  seasonal: "Musiman",
  purchase_receipt: "Penerimaan pembelian",
  sale_consumption: "Pemakaian penjualan",
  return_in: "Retur masuk",
  transfer_in: "Transfer masuk",
  transfer_out: "Transfer keluar",
  adjustment_in: "Penyesuaian masuk",
  adjustment_out: "Penyesuaian keluar",
  opening: "Saldo awal",
  moving_average: "Rata-rata bergerak",
  weighted_average: "Rata-rata tertimbang",
  length: "Panjang",
  owner: "Pemilik",
  admin: "Admin",
  manager: "Manajer",
  cashier: "Kasir",
  inventory_staff: "Staf gudang",
  viewer: "Pengamat",
  in_store: "Di toko",
  online: "Online",
  manual: "Manual",
  other: "Lainnya",
  cash: "Tunai",
  bank_transfer: "Transfer bank",
  card: "Kartu",
  e_wallet: "E-wallet",
  mass: "Massa",
  volume: "Volume",
  count: "Jumlah",
  restock: "Restock",
  reduce_waste: "Kurangi limbah",
  price_adjustment: "Sesuaikan harga",
  menu_engineering: "Evaluasi menu",
  promotion: "Promosi",
  high: "Prioritas tinggi",
  medium: "Prioritas sedang",
  low: "Prioritas rendah",
  cycle_count: "Stock opname",
  stock_opname: "Stock opname",
  supplier_delay: "Keterlambatan pemasok",
  production: "Produksi",
  "F&B": "Makanan & minuman",
  Retail: "Retail",
  Service: "Jasa",
  "F&B / Coffee Shop": "F&B / Coffee Shop",
};

const fieldLabels: Record<string, string> = {
  id: "ID",
  user_id: "Anggota",
  branch_id: "Cabang",
  category_id: "Kategori",
  parent_id: "Kategori induk",
  product_id: "Produk",
  ingredient_id: "Bahan",
  ingredient_lot_id: "Lot bahan",
  location_id: "Lokasi",
  supplier_id: "Pemasok",
  unit_id: "Satuan",
  base_unit_id: "Satuan dasar",
  from_unit_id: "Satuan asal",
  to_unit_id: "Satuan tujuan",
  purchase_order_id: "Pesanan pembelian",
  purchase_order_line_id: "Baris pesanan pembelian",
  batch_id: "Batch",
  expense_category_id: "Kategori biaya",
  display_name: "Nama anggota",
  legal_name: "Nama legal",
  business_type: "Tipe bisnis",
  is_active: "Status aktif",
  is_base: "Satuan dasar",
  quantity_on_hand: "Stok tersedia",
  quantity_delta: "Perubahan stok",
  quantity_used: "Jumlah dipakai",
  reorder_point: "Batas order ulang",
  target_stock: "Stok target",
  average_unit_cost: "Biaya rata-rata",
  estimated_value: "Estimasi nilai",
  estimated_waste_loss: "Estimasi kerugian limbah",
  net_sales: "Penjualan bersih",
  gross_profit: "Laba kotor",
  cost_of_goods_sold: "Harga pokok penjualan",
  units_sold: "Unit terjual",
  transaction_count: "Jumlah transaksi",
  expense_number: "Nomor biaya",
  receipt_number: "Nomor transaksi",
  order_number: "Nomor PO",
  event_number: "Nomor limbah",
  batch_code: "Kode batch",
  recommendation_type: "Jenis rekomendasi",
  entity_table: "Tabel entitas",
  entity_id: "ID entitas",
  occurred_at: "Waktu kejadian",
  created_at: "Dibuat",
  updated_at: "Diperbarui",
  joined_at: "Bergabung",
  spent_at: "Waktu biaya",
  sold_at: "Waktu jual",
  received_at: "Waktu terima",
  generated_at: "Waktu dibuat",
};

export function humanize(key: string): string {
  if (fieldLabels[key]) return fieldLabels[key];
  if (labels[key]) return labels[key];
  return key
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function camel(key: string): string {
  return key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase());
}

export function snake(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[-\s]+/g, "_")
    .toLowerCase();
}

export function valueAt(row: Record<string, unknown>, key: string): unknown {
  return row[key] ?? row[camel(key)] ?? row[snake(key)];
}

export function labelFor(value: unknown): string {
  const text = String(value ?? "");
  return labels[text] ?? text;
}

export function statusTone(
  value: unknown,
): "neutral" | "success" | "warning" | "danger" | "info" {
  const text = String(value ?? "").toLowerCase();
  if (
    ["completed", "posted", "settled", "active", "verified", "accepted", "received", "released", "true"].includes(
      text,
    )
  ) {
    return "success";
  }
  if (
    ["pending", "invited", "draft", "new", "partially_received", "ordered", "medium"].includes(
      text,
    )
  ) {
    return "warning";
  }
  if (
    [
      "voided",
      "refunded",
      "failed",
      "rejected",
      "expired",
      "recalled",
      "cancelled",
      "damage",
      "waste",
      "high",
      "adjustment_out",
    ].includes(text)
  ) {
    return "danger";
  }
  if (["adjustment_in", "return_in", "transfer_in", "opening"].includes(text)) {
    return "info";
  }
  return "neutral";
}

export type RelationOptionLike = {
  value: string;
  label: string;
  hint?: string;
  meta?: Record<string, string | number>;
};

export type RelationMap = Record<string, RelationOptionLike[]>;

export function relationOption(
  relationPath: string | undefined,
  value: unknown,
  relations: RelationMap = relationOptions,
) {
  if (!relationPath) return undefined;
  const text = String(value ?? "");
  return relations[relationPath]?.find((option) => option.value === text);
}

export function relationLabel(
  relationPath: string | undefined,
  value: unknown,
  relations: RelationMap = relationOptions,
): string {
  const option = relationOption(relationPath, value, relations);
  if (option) return option.label;
  return String(value ?? "");
}

export function relationHint(
  relationPath: string | undefined,
  value: unknown,
  relations: RelationMap = relationOptions,
): string | undefined {
  return relationOption(relationPath, value, relations)?.hint;
}

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function formatScalar(value: unknown, format: DisplayFormat = "text"): string {
  if (value === null || value === undefined || value === "") return "—";

  switch (format) {
    case "currency": {
      const number = numeric(value);
      return number === null ? String(value) : formatCurrency(number);
    }
    case "number": {
      const number = numeric(value);
      return number === null ? String(value) : formatNumber(number);
    }
    case "decimal":
    case "quantity": {
      const number = numeric(value);
      return number === null ? String(value) : formatDecimal(number);
    }
    case "percentage": {
      const number = numeric(value);
      if (number === null) return String(value);
      const percent = number > 0 && number <= 1 ? number * 100 : number;
      return `${formatDecimal(percent)}%`;
    }
    case "date":
      return formatDate(String(value));
    case "datetime":
      return formatDateTime(String(value));
    case "badge":
      return labelFor(value);
    case "code":
    case "mono":
    case "email":
    case "phone":
    case "text":
    default:
      return String(value);
  }
}

export function rowTitle(row: Record<string, unknown>): string {
  const candidates = [
    "name",
    "display_name",
    "recipient_name",
    "product_name_snapshot",
    "ingredient_name",
    "expense_number",
    "receipt_number",
    "order_number",
    "event_number",
    "batch_code",
    "description",
    "sku",
    "id",
  ];
  for (const key of candidates) {
    const value = valueAt(row, key);
    if (value !== undefined && value !== null && value !== "") return String(value);
  }
  return "Detail data";
}

export function rowSubtitle(row: Record<string, unknown>): string | undefined {
  const id = row.id ? String(row.id) : undefined;
  const code = valueAt(row, "sku") ?? valueAt(row, "code") ?? valueAt(row, "email");
  if (code && String(code) !== id) return String(code);
  return id;
}
