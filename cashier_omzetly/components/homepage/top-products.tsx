"use client";

import { useMemo, useState } from "react";
import { Crown, PackageIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import type { TopProductRow } from "@/lib/api/types";
import { formatCurrency, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

type Metric = "units" | "revenue" | "margin";

const metricLabels: Record<Metric, string> = {
  units: "Unit",
  revenue: "Omzet",
  margin: "Margin",
};

function metricValue(row: TopProductRow, metric: Metric): number {
  if (metric === "units") return Number(row.units_sold ?? 0);
  if (metric === "margin") return Number(row.gross_profit ?? 0);
  return Number(row.net_sales ?? 0);
}

function formatMetric(value: number, metric: Metric): string {
  if (metric === "units") return `${formatNumber(value)} unit`;
  return formatCurrency(value);
}

function rankStyle(index: number): string {
  if (index === 0) return "bg-amber-100 text-amber-700 ring-amber-200";
  if (index === 1) return "bg-slate-100 text-slate-600 ring-slate-200";
  if (index === 2) return "bg-orange-100 text-orange-700 ring-orange-200";
  return "bg-white text-slate-500 ring-slate-200";
}

export function TopProducts({
  rows,
  rangeLabel,
}: {
  rows: TopProductRow[];
  rangeLabel: string;
}) {
  const [metric, setMetric] = useState<Metric>("units");

  const sorted = useMemo(
    () =>
      [...rows]
        .sort((a, b) => metricValue(b, metric) - metricValue(a, metric))
        .slice(0, 8),
    [metric, rows],
  );

  const max = Math.max(...sorted.map((row) => metricValue(row, metric)), 1);

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Produk terlaris</CardTitle>
            <CardDescription>
              Peringkat berdasarkan {metricLabels[metric].toLowerCase()} ·{" "}
              {rangeLabel}
            </CardDescription>
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
            {(Object.keys(metricLabels) as Metric[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setMetric(option)}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  metric === option
                    ? "bg-white text-brand-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                {metricLabels[option]}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <EmptyState
            title="Belum ada produk terjual"
            description="Peringkat akan terisi setelah ada transaksi selesai pada periode ini."
            icon={<PackageIcon className="h-6 w-6" />}
          />
        ) : (
          <ul className="space-y-3">
            {sorted.map((row, index) => {
              const value = metricValue(row, metric);
              const percentage = Math.max(4, (value / max) * 100);
              return (
                <li key={row.product_id} className="space-y-1.5">
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ring-1",
                        rankStyle(index),
                      )}
                    >
                      {index === 0 ? (
                        <Crown className="h-3.5 w-3.5" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p
                          className="truncate text-sm font-medium text-slate-900"
                          title={row.product_name_snapshot}
                        >
                          {row.product_name_snapshot}
                        </p>
                        <p className="shrink-0 text-sm font-semibold text-slate-950">
                          {formatMetric(value, metric)}
                        </p>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              index === 0 ? "bg-brand-500" : "bg-brand-300",
                            )}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <span className="shrink-0 text-[10px] text-slate-500">
                          {formatNumber(row.units_sold)} terjual
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
