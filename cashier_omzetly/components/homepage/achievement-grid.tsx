import type { ReactNode } from "react";
import { Trophy } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import { cn } from "@/lib/cn";

export type AchievementTone = "amber" | "brand" | "emerald" | "violet";

export type AchievementItem = {
  title: string;
  value: string;
  caption: string;
  icon: ReactNode;
  tone: AchievementTone;
  badge?: string;
};

const tones: Record<AchievementTone, string> = {
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
  brand: "bg-brand-50 text-brand-700 ring-brand-100",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  violet: "bg-violet-50 text-violet-700 ring-violet-100",
};

export function AchievementGrid({
  items,
  rangeLabel,
}: {
  items: AchievementItem[];
  rangeLabel: string;
}) {
  const hasContent = items.some((item) => item.badge !== "empty");

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Pencapaian periode ini</CardTitle>
            <CardDescription>
              Ringkasan produk dan hari terbaik berdasarkan data penjualan.
            </CardDescription>
          </div>
          <Badge tone="info">{rangeLabel}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        {!hasContent ? (
          <EmptyState
            title="Belum ada pencapaian"
            description="Pencapaian best seller dan omzet tertinggi akan muncul setelah ada transaksi selesai pada periode ini."
            icon={<Trophy className="h-6 w-6" />}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {items.map((item) => (
              <div
                key={item.title}
                className={cn(
                  "rounded-2xl border border-slate-100 bg-slate-50/50 p-4",
                  item.badge === "empty" && "opacity-70",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-xl ring-1",
                      tones[item.tone],
                    )}
                  >
                    {item.icon}
                  </span>
                  {item.badge && item.badge !== "empty" ? (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {item.title}
                </p>
                <p
                  className="mt-1 truncate text-base font-bold text-slate-950"
                  title={item.value}
                >
                  {item.value}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {item.caption}
                </p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
