import { Badge, EmptyState, LayersIcon } from "@/components/ui";
import { BarcodeSvg, barcodeSafeValue } from "@/components/ui/barcode";
import { ArrowDownToLine, Eye, Pencil, Trash2 } from "lucide-react";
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

// Tap highlight & outline reset — dipakai inline style agar tidak
// tergantung ekstensi/aplikasi global CSS.
const noTap = { WebkitTapHighlightColor: "transparent" } as const;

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
    ? relations[column.relationPath]?.find(
        (option) => option.value === String(raw),
      )?.label
    : undefined;
  // API decimal columns come back padded (e.g. "200.0000") - show what was entered.
  const display = relationLabel ?? normalizePaddedDecimal(String(raw));

  switch (column.format) {
    case "currency":
      return (
        <span className="font-medium tabular-nums">
          {formatCurrency(display)}
        </span>
      );
    case "date":
      return <span className="tabular-nums">{formatDateTime(display)}</span>;
    case "badge":
      return (
        <Badge tone="neutral">
          {valueLabels[display.toLowerCase()] ?? display}
        </Badge>
      );
    case "mono":
      return (
        <span className="font-mono text-xs text-slate-500">{display}</span>
      );
    case "barcode": {
      const safe = barcodeSafeValue(display);
      if (!safe) {
        return (
          <span className="font-mono text-xs text-slate-500">{display}</span>
        );
      }
      return (
        <div className="flex max-w-[220px] items-center gap-1.5">
          <div className="min-w-0 flex-1">
            <BarcodeSvg value={display} height={26} />
          </div>
          <button
            type="button"
            title="Unduh barcode (SVG)"
            aria-label="Unduh barcode"
            style={noTap}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors outline-none hover:bg-slate-100 hover:text-slate-900"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const ns = "http://www.w3.org/2000/svg";
              const svg = document.createElementNS(ns, "svg");
              const bars = ((): Array<{ x: number; w: number }> => {
                // Reuse same encoding logic by drawing from BarcodeSvg output is easier? No, simpler: render temp? Alternatively, recreate minimal SVG.
                // Easier: find nearest svg in DOM? No, multiple. So build quickly by importing logic not exported. But we can generate by creating SVG via the same function's result isn't accessible.
                // Better: generate on-the-fly using same algorithm - copy minimal encode. But easier approach: create a temporary offscreen container and let BarcodeSvg render? Not ideal in event handler.
                // Simpler fallback: download the visible SVG by querying from the button's ancestor.
                return [];
              })();
              const container = (e.currentTarget as HTMLButtonElement).parentElement?.querySelector("svg");
              if (!container) return;
              const clone = container.cloneNode(true) as SVGSVGElement;
              clone.setAttribute("xmlns", ns);
              const vb = clone.getAttribute("viewBox");
              if (!vb) {
                clone.setAttribute("viewBox", `0 0 ${clone.getAttribute("width") || 300} ${clone.getAttribute("height") || 80}`);
              }
              const svgData = new XMLSerializer().serializeToString(clone);
              const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svgData}`], { type: "image/svg+xml;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `barcode-${safe.replace(/[^a-zA-Z0-9_-]/g, "-") || "code"}.svg`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
            }}
          >
            <ArrowDownToLine className="h-4 w-4" />
          </button>
        </div>
      );
    }
    case "image":
      return (
        <div className="h-10 w-10 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={display} alt="" className="h-full w-full object-cover" loading="lazy" />
        </div>
      );
    case "number": {
      const n = Number(display);
      if (!Number.isFinite(n)) return <span title={display}>{display}</span>;
      const formatted = Number.isInteger(n)
        ? String(n)
        : n
            .toFixed(4)
            .replace(/\.0+$/, "")
            .replace(/(\.\d*?)0+$/, "$1");
      return <span className="tabular-nums" title={display}>{formatted}</span>;
    }
    default:
      return <span title={display}>{display}</span>;
  }
}

// ------------------------------------------------------------
// Icon button untuk kolom Aksi
// ------------------------------------------------------------
function IconActionButton({
  label,
  onClick,
  tone = "neutral",
  children,
}: {
  label: string;
  onClick?: () => void;
  tone?: "neutral" | "danger";
  children: React.ReactNode;
}) {
  const base =
    "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors outline-none focus:outline-none focus-visible:outline-none";
  const toneClass =
    tone === "danger"
      ? "text-rose-600 hover:bg-rose-50 hover:text-rose-700"
      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900";

  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      style={noTap}
      className={`${base} ${toneClass}`}
    >
      {children}
    </button>
  );
}

export function ResourceTable({
  rows,
  columns,
  relations = {},
  onView,
  onEdit,
  onDelete,
  canView,
  canEdit,
  canDelete,
}: {
  rows: Row[];
  columns: ResourceColumn[];
  relations?: RelationOptions;
  onView?: (row: Row) => void;
  onEdit?: (row: Row) => void;
  onDelete?: (row: Row) => void;
  canView?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="Belum ada data"
        description="Data akan muncul setelah dibuat atau saat ada transaksi masuk."
        icon={<LayersIcon className="h-6 w-6" />}
      />
    );
  }

  const showView = Boolean(canView && onView);
  const showEdit = Boolean(canEdit && onEdit);
  const showDelete = Boolean(canDelete && onDelete);
  const showActions = showView || showEdit || showDelete;

  return (
    <div className="overflow-x-auto">
      <table
        className="w-full min-w-[720px] border-separate border-spacing-0 text-left text-sm outline-none"
        style={noTap}
      >
        <thead>
          <tr className="text-xs uppercase tracking-wider text-slate-500">
            {columns.map((column) => (
              <th
                key={column.key}
                className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-left font-medium first:pl-0"
              >
                {column.label}
              </th>
            ))}
            {showActions ? (
              <th className="w-24 border-b border-slate-100 px-3 py-3 text-right font-medium last:pr-0">
                Aksi
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {(Array.isArray(rows) ? rows : []).map((row, index) => (
            <tr
              key={String(row.id ?? index)}
              style={noTap}
              onClick={showView ? () => onView?.(row) : undefined}
              className={`outline-none focus:outline-none focus-visible:outline-none hover:bg-slate-50/60 ${
                showView ? "cursor-pointer" : ""
              }`}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className="max-w-xs truncate border-b border-slate-100 px-3 py-3 align-middle first:pl-0 outline-none focus:outline-none focus-visible:outline-none"
                >
                  <Cell row={row} column={column} relations={relations} />
                </td>
              ))}
              {showActions ? (
                <td
                  className="border-b border-slate-100 px-3 py-3 text-right align-middle last:pr-0 outline-none focus:outline-none focus-visible:outline-none"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="flex justify-end gap-1">
                    {showView ? (
                      <IconActionButton
                        label="Lihat detail"
                        onClick={() => onView?.(row)}
                      >
                        <Eye
                          className="h-4 w-4"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </IconActionButton>
                    ) : null}
                    {showEdit ? (
                      <IconActionButton
                        label="Ubah"
                        onClick={() => onEdit?.(row)}
                      >
                        <Pencil
                          className="h-4 w-4"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </IconActionButton>
                    ) : null}
                    {showDelete ? (
                      <IconActionButton
                        label="Hapus"
                        tone="danger"
                        onClick={() => onDelete?.(row)}
                      >
                        <Trash2
                          className="h-4 w-4"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </IconActionButton>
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
