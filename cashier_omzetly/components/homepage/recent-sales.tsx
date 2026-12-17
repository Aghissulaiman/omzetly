"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ReceiptText } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import type { SaleRow } from "@/lib/api/types";
import {
  channelLabel,
  formatCurrency,
  formatDateTime,
  formatNumber,
  statusLabel,
} from "@/lib/format";
import { cn } from "@/lib/cn";

type StatusFilter = "all" | "completed" | "draft" | "canceled";

const statusOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "Semua" },
  { value: "completed", label: "Selesai" },
  { value: "draft", label: "Draft" },
  { value: "canceled", label: "Batal" },
];

function statusTone(status: string) {
  if (status === "completed") return "success" as const;
  if (status === "voided" || status === "refunded") return "danger" as const;
  return "warning" as const;
}

function matchesStatus(row: SaleRow, filter: StatusFilter): boolean {
  if (filter === "all") return true;
  if (filter === "canceled") {
    return row.status === "voided" || row.status === "refunded";
  }
  return row.status === filter;
}

export function RecentSales({
  rows,
  rangeLabel,
  total,
}: {
  rows: SaleRow[];
  rangeLabel: string;
  total: number;
}) {
  const [status, setStatus] = useState<StatusFilter>("all");

  const filtered = useMemo(
    () => rows.filter((row) => matchesStatus(row, status)).slice(0, 6),
    [rows, status],
  );

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Penjualan terbaru</CardTitle>
            <CardDescription>
              {formatNumber(total)} transaksi pada {rangeLabel}
            </CardDescription>
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
            {statusOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setStatus(option.value)}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  status === option.value
                    ? "bg-white text-brand-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <EmptyState
            title={
              rows.length === 0
                ? "Belum ada transaksi"
                : "Tidak ada transaksi dengan status ini"
            }
            description={
              rows.length === 0
                ? "Transaksi yang dibuat pada periode ini akan tampil di sini."
                : "Coba pilih status lain atau ubah rentang tanggal."
            }
            icon={<ReceiptText className="h-6 w-6" />}
          />
        ) : (
          <div className="space-y-2">
            {filtered.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2.5 transition-colors hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {row.receipt_number}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {formatDateTime(row.sold_at)} · {channelLabel(row.channel)}
                    {row.payment_methods ? ` · ${row.payment_methods}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <p className="text-sm font-semibold text-slate-950">
                    {formatCurrency(row.total_amount)}
                  </p>
                  <Badge tone={statusTone(row.status)}>
                    {statusLabel(row.status)}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-3 border-t border-slate-100 pt-3">
          <Link
            href="/sales"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-800"
          >
            Lihat semua riwayat penjualan
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
