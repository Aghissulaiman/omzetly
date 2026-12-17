import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  LayersIcon,
} from "@/components/ui";
import { formatCurrency, formatPercent } from "@/lib/format";

export type ChannelItem = {
  key: string;
  label: string;
  value: number;
  color: string;
};

export function ChannelBreakdown({
  items,
  rangeLabel,
  sampleSize,
  salesTotal,
}: {
  items: ChannelItem[];
  rangeLabel: string;
  sampleSize: number;
  salesTotal: number;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const visible = items.filter((item) => item.value > 0);

  const gradientStops = visible.reduce<{ stops: string[]; cursor: number }>(
    (accumulator, item) => {
      const percentage = total > 0 ? (item.value / total) * 100 : 0;
      const start = accumulator.cursor;
      const end = start + percentage;
      return {
        stops: [...accumulator.stops, `${item.color} ${start}% ${end}%`],
        cursor: end,
      };
    },
    { stops: [], cursor: 0 },
  ).stops;

  const gradient =
    gradientStops.length > 0
      ? `conic-gradient(${gradientStops.join(", ")})`
      : "conic-gradient(#e2e8f0 0% 100%)";

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Kanal penjualan</CardTitle>
        <CardDescription>
          Distribusi omzet per kanal · {rangeLabel}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {visible.length === 0 ? (
          <EmptyState
            title="Belum ada penjualan selesai"
            description="Distribusi kanal muncul setelah ada transaksi pada periode ini."
            icon={<LayersIcon className="h-6 w-6" />}
          />
        ) : (
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <div
              className="relative h-36 w-36 shrink-0 rounded-full"
              style={{ background: gradient }}
              role="img"
              aria-label="Distribusi omzet per kanal penjualan"
            >
              <div className="absolute inset-[19%] flex flex-col items-center justify-center rounded-full bg-white shadow-inner">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Total
                </span>
                <span className="max-w-[86px] truncate text-sm font-bold text-slate-950">
                  {formatCurrency(total)}
                </span>
              </div>
            </div>

            <ul className="w-full flex-1 space-y-3">
              {visible.map((item) => {
                const percentage = total > 0 ? (item.value / total) * 100 : 0;
                return (
                  <li key={item.key} className="flex items-center gap-3">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-slate-800">
                          {item.label}
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-slate-500">
                          {formatPercent(percentage)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {formatCurrency(item.value)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {visible.length > 0 ? (
          <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            {sampleSize < salesTotal
              ? `Berdasarkan ${sampleSize} dari ${salesTotal} transaksi terbaru.`
              : `Berdasarkan ${sampleSize} transaksi pada periode ini.`}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
