import { Badge, EmptyState, LayersIcon } from "@/components/ui";
import { formatCurrency, formatDateTime } from "@/lib/format";
import type { ResourceColumn } from "@/lib/modules/types";

export type Row = Record<string, unknown>;

function camel(key: string) {
  return key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase());
}

function valueAt(row: Row, key: string): unknown {
  return row[key] ?? row[camel(key)];
}

function Cell({ row, column }: { row: Row; column: ResourceColumn }) {
  const raw = valueAt(row, column.key);
  if (raw === null || raw === undefined || raw === "") {
    return <span className="text-zinc-400 dark:text-zinc-500">—</span>;
  }

  switch (column.format) {
    case "currency":
      return <span className="font-medium tabular-nums">{formatCurrency(String(raw))}</span>;
    case "date":
      return <span className="tabular-nums">{formatDateTime(String(raw))}</span>;
    case "badge":
      return <Badge tone="neutral">{String(raw)}</Badge>;
    case "mono":
      return (
        <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{String(raw)}</span>
      );
    default:
      return <span>{String(raw)}</span>;
  }
}

export function ResourceTable({
  rows,
  columns,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
}: {
  rows: Row[];
  columns: ResourceColumn[];
  onEdit?: (row: Row) => void;
  onDelete?: (row: Row) => void;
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

  const showActions = Boolean(canEdit || canDelete);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-100 text-xs uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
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
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((row, index) => (
            <tr key={String(row.id ?? index)} className="hover:bg-zinc-50/60 dark:hover:bg-zinc-800/40">
              {columns.map((column) => (
                <td key={column.key} className="max-w-xs truncate px-3 py-3 first:pl-0">
                  <Cell row={row} column={column} />
                </td>
              ))}
              {showActions ? (
                <td className="px-3 py-3 text-right last:pr-0">
                  <div className="flex justify-end gap-2">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => onEdit?.(row)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        Ubah
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => onDelete?.(row)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30"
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
