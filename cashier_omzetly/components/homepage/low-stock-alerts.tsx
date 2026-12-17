import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import type { LowStockRow } from "@/lib/api/types";
import { formatDecimal } from "@/lib/format";

export function LowStockAlerts({ rows }: { rows: LowStockRow[] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Stok perlu diperhatikan</CardTitle>
            <CardDescription>
              Bahan di bawah reorder point · data stok saat ini
            </CardDescription>
          </div>
          <Badge tone={rows.length > 0 ? "warning" : "success"}>
            {rows.length} item
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            title="Stok dalam kondisi aman"
            description="Tidak ada bahan yang berada di bawah reorder point saat ini."
            icon={<AlertTriangle className="h-6 w-6" />}
          />
        ) : (
          <ul className="space-y-4">
            {rows.slice(0, 5).map((row) => {
              const onHand = Number(row.quantity_on_hand ?? 0);
              const reorder = Number(row.reorder_point ?? 1);
              const percentage = Math.min(
                100,
                Math.round((onHand / Math.max(reorder, 1)) * 100),
              );

              return (
                <li key={row.ingredient_id} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {row.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.sku ?? "Tanpa SKU"} · {row.base_unit}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-amber-700">
                      {formatDecimal(onHand)} / {formatDecimal(reorder)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        percentage < 50 ? "bg-rose-500" : "bg-amber-500"
                      }`}
                      style={{ width: `${Math.max(4, percentage)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4 border-t border-slate-100 pt-3">
          <Link
            href="/stock"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-800"
          >
            Kelola stok
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
