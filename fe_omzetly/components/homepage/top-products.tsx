import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PackageIcon,
} from "@/components/ui";
import type { TopProductRow } from "@/lib/api/types";
import { formatCurrency, formatNumber } from "@/lib/format";

export function TopProducts({ rows }: { rows: TopProductRow[] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>Produk terlaris</CardTitle>
          <Badge tone="info">Top {rows.length || 5}</Badge>
        </div>
        <CardDescription>Diurutkan berdasarkan net sales dari laporan margin.</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            title="Belum ada produk terjual"
            description="Laporan akan terisi setelah penjualan dibuat."
            icon={<PackageIcon className="h-6 w-6" />}
          />
        ) : (
          <ul className="space-y-3">
            {rows.map((row, index) => (
              <li key={row.product_id} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-xs font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {row.product_name_snapshot}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {formatNumber(row.units_sold)} terjual
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    {formatCurrency(row.net_sales)}
                  </p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    +{formatCurrency(row.gross_profit)} margin
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
