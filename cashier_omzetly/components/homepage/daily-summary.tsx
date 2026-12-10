"use client";

import { CalendarDays } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";

export type DailySummaryItem = {
  date: string;
  revenue: number;
  transactions: number;
  waste: number;
};

export function DailySummary({
  rows,
  rangeLabel,
}: {
  rows: DailySummaryItem[];
  rangeLabel: string;
}) {
  const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date));
  const totals = rows.reduce(
    (acc, row) => ({
      revenue: acc.revenue + row.revenue,
      transactions: acc.transactions + row.transactions,
      waste: acc.waste + row.waste,
    }),
    { revenue: 0, transactions: 0, waste: 0 },
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Ringkasan harian</CardTitle>
            <CardDescription>
              Omzet, transaksi, dan waste per hari · {rangeLabel}
            </CardDescription>
          </div>
          <Badge tone="info">{sorted.length} hari</Badge>
        </div>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <EmptyState
            title="Belum ada data harian"
            description="Ringkasan harian akan terisi setelah ada transaksi pada periode ini."
            icon={<CalendarDays className="h-6 w-6" />}
          />
        ) : (
          <>
            <div className="max-h-80 overflow-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="sticky top-0 bg-white shadow-[0_1px_0_0_#e2e8f0]">
                  <tr className="text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2.5 font-medium">Tanggal</th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      Transaksi
                    </th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      Omzet bersih
                    </th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      Waste
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sorted.map((row) => (
                    <tr key={row.date} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 text-slate-700">
                        {formatDate(row.date)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {formatNumber(row.transactions)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-slate-900">
                        {formatCurrency(row.revenue)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-amber-700">
                        {formatCurrency(row.waste)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
              <span>
                Total transaksi{" "}
                <span className="font-semibold text-slate-800">
                  {formatNumber(totals.transactions)}
                </span>
              </span>
              <span>
                Total omzet{" "}
                <span className="font-semibold text-slate-800">
                  {formatCurrency(totals.revenue)}
                </span>
              </span>
              <span>
                Total waste{" "}
                <span className="font-semibold text-amber-700">
                  {formatCurrency(totals.waste)}
                </span>
              </span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
