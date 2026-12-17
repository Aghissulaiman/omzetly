"use client";

import { ChevronRight } from "lucide-react";
import { Badge, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCurrency, formatReceiptDateTime } from "@/lib/format";
import type { SaleView } from "../types";

const toneByStatus = (
  status: string,
): "success" | "danger" | "neutral" | "warning" => {
  if (status === "completed") return "success";
  if (status === "voided" || status === "refunded") return "danger";
  if (status === "draft") return "warning";
  return "neutral";
};

export function SaleStatusBadge({
  status,
  label,
}: {
  status: string;
  label: string;
}) {
  return <Badge tone={toneByStatus(status)}>{label}</Badge>;
}

function ItemSummary({ sale }: { sale: SaleView }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-semibold text-slate-900">
        {sale.receiptNumber}
      </p>
      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
        {sale.itemsSummary}
      </p>
    </div>
  );
}

export function SalesTable({
  items,
  onOpen,
}: {
  items: SaleView[];
  onOpen: (id: string) => void;
}) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2.5 font-medium">Transaksi</th>
              <th className="px-3 py-2.5 font-medium">Waktu</th>
              <th className="px-3 py-2.5 font-medium">Pembayaran</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5 text-right font-medium">Total</th>
              <th className="w-12 px-3 py-2.5">
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((sale) => (
              <tr key={sale.id} className="transition-colors hover:bg-slate-50/70">
                <td className="max-w-[22rem] px-3 py-3">
                  <ItemSummary sale={sale} />
                  <p className="mt-1 text-[11px] text-slate-400">
                    {sale.itemCount} jenis item · {sale.channelLabel}
                  </p>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                  {formatReceiptDateTime(sale.soldAt)}
                </td>
                <td className="max-w-[10rem] px-3 py-3 text-slate-600">
                  <span className="line-clamp-1">{sale.paymentMethods}</span>
                </td>
                <td className="px-3 py-3">
                  <SaleStatusBadge
                    status={sale.status}
                    label={sale.statusLabel}
                  />
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-slate-900">
                  {formatCurrency(sale.total)}
                </td>
                <td className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onOpen(sale.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700"
                    aria-label={`Lihat detail transaksi ${sale.receiptNumber}`}
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:hidden">
        {items.map((sale) => (
          <button
            key={sale.id}
            type="button"
            onClick={() => onOpen(sale.id)}
            className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/30"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">
                  {sale.receiptNumber}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatReceiptDateTime(sale.soldAt)}
                </p>
              </div>
              <SaleStatusBadge status={sale.status} label={sale.statusLabel} />
            </div>

            <p className="mt-2 line-clamp-2 text-xs text-slate-500">
              {sale.itemsSummary}
            </p>

            <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0 text-xs text-slate-500">
                <p>{sale.itemCount} jenis item · {sale.channelLabel}</p>
                <p className="mt-0.5 truncate">{sale.paymentMethods}</p>
              </div>
              <p className="shrink-0 font-semibold text-slate-900">
                {formatCurrency(sale.total)}
              </p>
            </div>
          </button>
        ))}
      </div>
    </>
  );
}

export function SalesTableSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className={cn(
            "flex flex-col gap-3 rounded-xl border border-slate-100 px-3 py-3 sm:flex-row sm:items-center sm:justify-between",
          )}
        >
          <div className="w-full max-w-sm space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
          </div>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-4 w-24" />
        </div>
      ))}
    </div>
  );
}
