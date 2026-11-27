import {
  AlertTriangleIcon,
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
        <div className="flex items-center justify-between gap-3">
          <CardTitle>Stok perlu diperhatikan</CardTitle>
          <Badge tone="warning">{rows.length} item</Badge>
        </div>
        <CardDescription>Ingredient di bawah reorder point dari laporan stok.</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            title="Stok dalam kondisi aman"
            description="Tidak ada ingredient di bawah reorder point saat ini."
            icon={<AlertTriangleIcon className="h-6 w-6" />}
          />
        ) : (
          <ul className="space-y-4">
            {rows.slice(0, 6).map((row) => {
              const onHand = Number(row.quantity_on_hand ?? 0);
              const reorder = Number(row.reorder_point ?? 1);
              const percentage = Math.min(100, Math.round((onHand / Math.max(reorder, 1)) * 100));

              return (
                <li key={row.ingredient_id} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                        {row.name}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {row.sku ?? "Tanpa SKU"} · {row.base_unit}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {formatDecimal(onHand)} / {formatDecimal(reorder)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className={`h-full rounded-full ${percentage < 50 ? "bg-rose-500" : "bg-amber-500"}`}
                      style={{ width: `${Math.max(4, percentage)}%` }}
                    />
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
