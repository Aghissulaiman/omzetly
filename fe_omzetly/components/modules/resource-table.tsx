import { Badge, EmptyState, LayersIcon } from "@/components/ui";
import { formatCurrency, formatDateTime, normalizePaddedDecimal } from "@/lib/format";
import type { ResourceColumn } from "@/lib/modules/types";

export type Row = Record<string, unknown>;

const valueLabels: Record<string, string> = {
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
  partially_received: "Diterima sebagian",
  released: "Dilepas",
  recalled: "Ditarik",
  expired: "Kedaluwarsa",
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
};

function camel(key: string) {
  return key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase());
}

function snake(key: string) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[-\s]+/g, "_")
    .toLowerCase();
}

function valueAt(row: Row, key: string): unknown {
  return row[key] ?? row[camel(key)] ?? row[snake(key)];
}

type RelationOptions = Record<string, Array<{ value: string; label: string }>>;

function Cell({
  row,
  column,
  relations,
}: {
  row: Row;
  column: ResourceColumn;
  relations: RelationOptions;
}) {
  const raw = valueAt(row, column.key);
  if (raw === null || raw === undefined || raw === "") {
    return <span className="text-slate-400">—</span>;
  }

  const relationLabel = column.relationPath
    ? relations[column.relationPath]?.find((option) => option.value === String(raw))?.label
    : undefined;
  // API decimal columns come back padded (e.g. "200.0000") - show what was entered.
  const display = relationLabel ?? normalizePaddedDecimal(String(raw));

  switch (column.format) {
    case "currency":
      return <span className="font-medium tabular-nums">{formatCurrency(display)}</span>;
    case "date":
      return <span className="tabular-nums">{formatDateTime(display)}</span>;
    case "badge":
      return (
        <Badge tone="neutral">{valueLabels[display.toLowerCase()] ?? display}</Badge>
      );
    case "mono":
      return (
        <span className="font-mono text-xs text-slate-500">{display}</span>
      );
    default:
      return <span title={display}>{display}</span>;
  }
}

export function ResourceTable({
  rows,
  columns,
  relations = {},
  onEdit,
  onDelete,
  onDetail,
  canEdit,
  canDelete,
  canDetail,
}: {
  rows: Row[];
  columns: ResourceColumn[];
  relations?: RelationOptions;
  onEdit?: (row: Row) => void;
  onDelete?: (row: Row) => void;
  onDetail?: (row: Row) => void;
  canEdit?: boolean;
  canDelete?: boolean;
  canDetail?: boolean;
}) {
  // Jaga-jaga bila backend mengirim objek tunggal alih-alih array.
  const data = Array.isArray(rows) ? rows : [];

  if (data.length === 0) {
    return (
      <EmptyState
        title="Belum ada data"
        description="Data akan muncul setelah dibuat atau saat ada transaksi masuk."
        icon={<LayersIcon className="h-6 w-6" />}
      />
    );
  }

  const showActions = Boolean(canEdit || canDelete || canDetail);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-500">
            {columns.map((column) => (
              <th key={column.key} className="whitespace-nowrap px-3 py-3 font-medium first:pl-0">
                {column.label}
              </th>
            ))}
            {showActions ? (
              <th className="px-3 py-3 text-right font-medium last:pr-0">Aksi</th>
            ) : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.map((row, index) => (
            <tr key={String(row.id ?? index)} className="hover:bg-slate-50/60">
              {columns.map((column) => (
                <td key={column.key} className="max-w-xs truncate px-3 py-3 first:pl-0">
                  <Cell row={row} column={column} relations={relations} />
                </td>
              ))}
              {showActions ? (
                <td className="px-3 py-3 text-right last:pr-0">
                  <div className="flex justify-end gap-2">
                    {canDetail ? (
                      <button
                        type="button"
                        onClick={() => onDetail?.(row)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
                      >
                        Detail
                      </button>
                    ) : null}
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => onEdit?.(row)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                      >
                        Ubah
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => onDelete?.(row)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        Hapus
                      </button>
                    ) : null}
                  </div>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
