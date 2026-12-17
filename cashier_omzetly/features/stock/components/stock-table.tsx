"use client";

import { Badge, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDecimal } from "@/lib/format";
import type { StockStatus, StockView } from "../types";
import { stockStatusLabel } from "../types";

const toneByStatus: Record<
  StockStatus,
  "success" | "warning" | "danger"
> = {
  safe: "success",
  low: "warning",
  out: "danger",
};

function StockStatusBadge({ status }: { status: StockStatus }) {
  return <Badge tone={toneByStatus[status]}>{stockStatusLabel[status]}</Badge>;
}

function Quantity({
  value,
  unit,
  emphasis,
}: {
  value: number;
  unit: string;
  emphasis?: boolean;
}) {
  return (
    <span className={emphasis ? "font-semibold text-slate-900" : "text-slate-700"}>
      {formatDecimal(value)}
      {unit ? <span className="ml-1 text-xs text-slate-500">{unit}</span> : null}
    </span>
  );
}

export function StockTable({ items }: { items: StockView[] }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2.5 font-medium">Bahan</th>
              <th className="px-3 py-2.5 font-medium">Lokasi</th>
              <th className="px-3 py-2.5 text-right font-medium">Stok saat ini</th>
              <th className="px-3 py-2.5 text-right font-medium">Batas aman</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr
                key={item.id}
                className={cn(
                  "transition-colors hover:bg-slate-50/70",
                  item.status === "out" && "bg-rose-50/30",
                  item.status === "low" && "bg-amber-50/30",
                )}
              >
                <td className="px-3 py-3">
                  <p className="font-medium text-slate-900">{item.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {item.sku ? (
                      <span className="font-mono text-[11px]">{item.sku}</span>
                    ) : (
                      "Tanpa SKU"
                    )}
                    {!item.isActive ? " · nonaktif" : ""}
                  </p>
                </td>
                <td className="px-3 py-3 text-slate-600">{item.locationLabel}</td>
                <td className="px-3 py-3 text-right">
                  <Quantity value={item.quantity} unit={item.unit} emphasis />
                </td>
                <td className="px-3 py-3 text-right">
                  {item.reorderPoint > 0 ? (
                    <Quantity value={item.reorderPoint} unit={item.unit} />
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-3 py-3">
                  <StockStatusBadge status={item.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:hidden">
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "rounded-xl border bg-white p-3.5",
              item.status === "out" && "border-rose-200 bg-rose-50/30",
              item.status === "low" && "border-amber-200 bg-amber-50/30",
              item.status === "safe" && "border-slate-200",
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">{item.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {item.sku ? (
                    <span className="font-mono text-[11px]">{item.sku}</span>
                  ) : (
                    "Tanpa SKU"
                  )}
                  {!item.isActive ? " · nonaktif" : ""}
                </p>
              </div>
              <StockStatusBadge status={item.status} />
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-slate-500">Stok</dt>
                <dd className="mt-0.5">
                  <Quantity value={item.quantity} unit={item.unit} emphasis />
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Batas aman</dt>
                <dd className="mt-0.5">
                  {item.reorderPoint > 0 ? (
                    <Quantity value={item.reorderPoint} unit={item.unit} />
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Lokasi</dt>
                <dd className="mt-0.5 truncate text-slate-700">
                  {item.locationLabel}
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </>
  );
}

export function StockTableSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-100 px-3 py-3"
        >
          <div className="w-full max-w-xs space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}
