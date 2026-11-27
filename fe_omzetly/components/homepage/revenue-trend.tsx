import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  TrendUpIcon,
} from "@/components/ui";
import type { DailySummaryRow } from "@/lib/api/types";
import { formatCurrency, formatShortDate } from "@/lib/format";

export function RevenueTrend({ rows }: { rows: DailySummaryRow[] }) {
  const days = [...rows].reverse().slice(-7);
  const values = days.map((row) => Number(row.net_sales ?? 0));
  const max = Math.max(...values, 1);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Tren omzet harian</CardTitle>
        <CardDescription>Ringkasan 7 hari terakhir dari laporan backend.</CardDescription>
      </CardHeader>
      <CardContent>
        {days.length === 0 ? (
          <EmptyState
            title="Belum ada penjualan harian"
            description="Data akan muncul setelah transaksi pertama dicatat."
            icon={<TrendUpIcon className="h-6 w-6" />}
          />
        ) : (
          <div className="space-y-4">
            <div className="flex h-44 items-end gap-2" aria-label="Grafik omzet harian">
              {days.map((row) => {
                const value = Number(row.net_sales ?? 0);
                return (
                  <div key={row.business_date} className="flex h-full flex-1 flex-col justify-end gap-2">
                    <div
                      className="w-full rounded-t-lg bg-emerald-500/80 transition-all hover:bg-emerald-600 dark:bg-emerald-400/70"
                      style={{ height: `${Math.max(6, (value / max) * 100)}%` }}
                      title={formatCurrency(value)}
                    />
                    <span className="text-center text-[10px] text-zinc-500 dark:text-zinc-400">
                      {formatShortDate(row.business_date)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
              <span className="text-zinc-500 dark:text-zinc-400">Total periode</span>
              <span className="font-semibold text-zinc-900 dark:text-white">
                {formatCurrency(values.reduce((total, value) => total + value, 0))}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
