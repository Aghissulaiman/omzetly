"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  CalendarCheck,
  Calculator,
  Crown,
  Package,
  ReceiptText,
  RotateCw,
  TriangleAlert,
  Trophy,
  Wallet,
} from "lucide-react";
import { AlertTriangleIcon, Badge, Button } from "@/components/ui";
import {
  fetchDashboardSnapshot,
  type DashboardSnapshot,
} from "@/lib/api/dashboard-client";
import type { DailySummaryRow } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { useInitialLoad } from "@/lib/use-initial-load";
import {
  dateKey,
  dayCount,
  formatRangeLabel,
  formatShortDay,
  presetRange,
} from "@/lib/date-range";
import {
  channelLabel,
  formatCurrency,
  formatDate,
  formatNumber,
} from "@/lib/format";
import { AchievementGrid, type AchievementItem } from "./achievement-grid";
import {
  ChannelBreakdown,
  type ChannelItem,
} from "./channel-breakdown";
import { DailySummary } from "./daily-summary";
import {
  DashboardFilters,
  type DashboardFilterValue,
} from "./dashboard-filters";
import { DashboardSkeleton } from "./dashboard-skeleton";
import { LowStockAlerts } from "./low-stock-alerts";
import { QuickActions } from "./quick-actions";
import { RecentSales } from "./recent-sales";
import { RevenueTrend } from "./revenue-trend";
import { StatGrid, type DashboardMetric } from "./stat-grid";
import { TopProducts } from "./top-products";
import { buildTrendPoints, type TrendPoint } from "@/lib/trend";

type Totals = {
  net: number;
  gross: number;
  discounts: number;
  transactions: number;
  waste: number;
};

type DailyPoint = {
  date: string;
  revenue: number;
  transactions: number;
  waste: number;
};

function summarize(rows: DailySummaryRow[]): Totals {
  return rows.reduce<Totals>(
    (totals, row) => ({
      net: totals.net + Number(row.net_sales ?? 0),
      gross: totals.gross + Number(row.gross_sales ?? 0),
      discounts: totals.discounts + Number(row.discounts ?? 0),
      transactions:
        totals.transactions + Number(row.transaction_count ?? 0),
      waste: totals.waste + Number(row.estimated_waste_loss ?? 0),
    }),
    { net: 0, gross: 0, discounts: 0, transactions: 0, waste: 0 },
  );
}

function deltaPercent(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

function groupByDate(rows: DailySummaryRow[]): Map<string, DailyPoint> {
  const grouped = new Map<string, DailyPoint>();

  for (const row of rows) {
    const key = dateKey(row.business_date);
    const current = grouped.get(key) ?? {
      date: key,
      revenue: 0,
      transactions: 0,
      waste: 0,
    };
    current.revenue += Number(row.net_sales ?? 0);
    current.transactions += Number(row.transaction_count ?? 0);
    current.waste += Number(row.estimated_waste_loss ?? 0);
    grouped.set(key, current);
  }

  return grouped;
}

const EMPTY_FILTERS: DashboardFilterValue = {
  preset: "7d",
  from: "",
  to: "",
  branchId: "",
};

function initialFilters(): DashboardFilterValue {
  const range = presetRange("7d");
  return { preset: "7d", from: range.from, to: range.to, branchId: "" };
}

const channelMeta = [
  { key: "in_store", label: "Toko", color: "#2563eb" },
  { key: "online", label: "Online", color: "#10b981" },
  { key: "manual", label: "Manual", color: "#f59e0b" },
  { key: "other", label: "Lainnya", color: "#94a3b8" },
];

function buildChannelItems(snapshot: DashboardSnapshot): ChannelItem[] {
  const totals = new Map<string, number>();

  for (const sale of snapshot.sales) {
    if (sale.status !== "completed") continue;
    const key = sale.channel || "other";
    totals.set(key, (totals.get(key) ?? 0) + Number(sale.total_amount ?? 0));
  }

  const items = channelMeta.map((meta) => ({
    ...meta,
    value: totals.get(meta.key) ?? 0,
  }));

  for (const [key, value] of totals) {
    if (channelMeta.some((meta) => meta.key === key)) continue;
    items.push({
      key,
      label: channelLabel(key),
      color: "#64748b",
      value,
    });
  }

  return items;
}

export function DashboardOverview() {
  const [filters, setFilters] = useState<DashboardFilterValue>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<DashboardFilterValue>(EMPTY_FILTERS);
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async (query: DashboardFilterValue) => {
    if (!query.from || !query.to) return;

    const request = ++requestId.current;
    setLoading(true);
    setError(null);

    try {
      const data = await fetchDashboardSnapshot({
        from: query.from,
        to: query.to,
        branchId: query.branchId || undefined,
      });
      if (request !== requestId.current) return;
      setSnapshot(data);
      setLastUpdated(new Date());
    } catch (reason) {
      if (request !== requestId.current) return;
      setError(
        errorMessage(reason, "Dashboard gagal dimuat. Coba lagi sebentar lagi."),
      );
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, []);

  const initialize = useCallback(() => {
    const next = initialFilters();
    setFilters(next);
    setApplied(next);
    return Promise.resolve();
  }, []);
  useInitialLoad(initialize);

  const loadApplied = useCallback(() => load(applied), [applied, load]);
  useInitialLoad(loadApplied);

  function applyFilters(next: DashboardFilterValue) {
    if (!next.from || !next.to) {
      setError("Lengkapi tanggal awal dan tanggal akhir terlebih dahulu.");
      return;
    }
    if (next.from > next.to) {
      setError("Tanggal awal tidak boleh melewati tanggal akhir.");
      return;
    }
    setError(null);
    setFilters(next);
    setApplied(next);
  }

  function resetFilters() {
    const next = initialFilters();
    setFilters(next);
    setApplied(next);
  }

  const rangeLabel = formatRangeLabel(applied.from, applied.to);
  const days = dayCount(applied.from, applied.to);
  const branches = snapshot?.branches ?? [];

  const view = useMemo(() => {
    if (!snapshot) {
      return {
        metrics: [] as DashboardMetric[],
        trendPoints: [] as TrendPoint[],
        achievements: [] as AchievementItem[],
        channelItems: [] as ChannelItem[],
        dailyPoints: [] as DailyPoint[],
        topProducts: [],
        sales: [],
        salesTotal: 0,
        lowStock: [],
        productCount: 0,
        busiestDay: undefined,
      };
    }

    const daily = snapshot.daily;
    const previousDaily = snapshot.previousDaily;
    const topProducts = snapshot.topProducts;
    const sales = snapshot.sales;

    const current = summarize(daily);
    const previous = summarize(previousDaily);
    const currentAverage =
      current.transactions > 0 ? current.net / current.transactions : 0;
    const previousAverage =
      previous.transactions > 0 ? previous.net / previous.transactions : 0;

    const trendPoints = buildTrendPoints(daily, applied.from, applied.to);
    const dailyPoints = [...groupByDate(daily).values()];

    const bestDay = [...dailyPoints].sort(
      (a, b) => b.revenue - a.revenue,
    )[0];
    const busiestDay = [...dailyPoints].sort(
      (a, b) => b.transactions - a.transactions,
    )[0];

    const topByUnits = [...topProducts].sort(
      (a, b) => Number(b.units_sold) - Number(a.units_sold),
    )[0];
    const topByRevenue = [...topProducts].sort(
      (a, b) => Number(b.net_sales) - Number(a.net_sales),
    )[0];
    const topByMargin = [...topProducts].sort(
      (a, b) => Number(b.gross_profit) - Number(a.gross_profit),
    )[0];

    const metrics: DashboardMetric[] = [
      {
        label: "Omzet bersih",
        value: formatCurrency(current.net),
        hint: `Kotor ${formatCurrency(current.gross)}`,
        delta: deltaPercent(current.net, previous.net),
        icon: <Wallet className="h-5 w-5" />,
        tone: "brand",
      },
      {
        label: "Transaksi",
        value: formatNumber(current.transactions),
        hint: `${formatCurrency(currentAverage)} rata-rata`,
        delta: deltaPercent(current.transactions, previous.transactions),
        icon: <ReceiptText className="h-5 w-5" />,
        tone: "soft",
      },
      {
        label: "Rata-rata / transaksi",
        value: formatCurrency(currentAverage),
        hint: `Dari ${formatNumber(current.transactions)} transaksi`,
        delta: deltaPercent(currentAverage, previousAverage),
        icon: <Calculator className="h-5 w-5" />,
        tone: "violet",
      },
      {
        label: "Estimasi waste",
        value: formatCurrency(current.waste),
        hint: `Diskon ${formatCurrency(current.discounts)}`,
        delta: deltaPercent(current.waste, previous.waste),
        invertDelta: true,
        icon: <TriangleAlert className="h-5 w-5" />,
        tone: "amber",
      },
    ];

    const achievements: AchievementItem[] = [
      {
        title: "Best seller",
        value: topByUnits?.product_name_snapshot ?? "Belum ada data",
        caption: topByUnits
          ? `${formatNumber(topByUnits.units_sold)} unit terjual · ${formatCurrency(
              topByUnits.net_sales,
            )}`
          : "Belum ada penjualan pada periode ini.",
        icon: <Trophy className="h-4 w-4" />,
        tone: "amber",
        badge: topByUnits ? "Unit" : "empty",
      },
      {
        title: "Omzet tertinggi",
        value: topByRevenue?.product_name_snapshot ?? "Belum ada data",
        caption: topByRevenue
          ? `${formatCurrency(topByRevenue.net_sales)} · ${formatNumber(
              topByRevenue.units_sold,
            )} unit`
          : "Belum ada penjualan pada periode ini.",
        icon: <Crown className="h-4 w-4" />,
        tone: "brand",
        badge: topByRevenue ? "Omzet" : "empty",
      },
      {
        title: "Margin tertinggi",
        value: topByMargin?.product_name_snapshot ?? "Belum ada data",
        caption: topByMargin
          ? `${formatCurrency(topByMargin.gross_profit)} margin kotor`
          : "Belum ada penjualan pada periode ini.",
        icon: <Package className="h-4 w-4" />,
        tone: "emerald",
        badge: topByMargin ? "Margin" : "empty",
      },
      {
        title: "Hari terbaik",
        value: bestDay ? formatDate(bestDay.date) : "Belum ada data",
        caption: bestDay
          ? `${formatCurrency(bestDay.revenue)} · ${formatNumber(
              bestDay.transactions,
            )} transaksi`
          : "Belum ada penjualan pada periode ini.",
        icon: <CalendarCheck className="h-4 w-4" />,
        tone: "violet",
        badge: bestDay ? "Omzet" : "empty",
      },
    ];

    return {
      metrics,
      trendPoints,
      achievements,
      channelItems: buildChannelItems(snapshot),
      dailyPoints,
      topProducts,
      sales,
      salesTotal: snapshot.salesTotal,
      lowStock: snapshot.lowStock,
      productCount: snapshot.productCount,
      busiestDay,
    };
  }, [applied.from, applied.to, snapshot]);

  const updatedLabel = lastUpdated
    ? lastUpdated.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <section
      id="ringkasan"
      className="space-y-5"
      aria-busy={loading}
    >
      <DashboardFilters
        value={filters}
        branches={branches}
        rangeLabel={rangeLabel}
        days={days}
        loading={loading}
        onChange={setFilters}
        onApply={applyFilters}
        onReset={resetFilters}
      />

      {snapshot ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Badge tone="neutral">{view.productCount} produk aktif</Badge>
          <Badge tone={view.lowStock.length > 0 ? "warning" : "success"}>
            {view.lowStock.length} bahan menipis
          </Badge>
          {view.busiestDay ? (
            <Badge tone="info">
              Tersibuk {formatShortDay(view.busiestDay.date)} ·{" "}
              {formatNumber(view.busiestDay.transactions)} transaksi
            </Badge>
          ) : null}
          <div className="ml-auto flex items-center gap-2">
            {updatedLabel ? <span>Diperbarui {updatedLabel}</span> : null}
            <button
              type="button"
              onClick={() => void load(applied)}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold text-brand-700 transition-colors hover:bg-brand-50 disabled:opacity-60"
            >
              <RotateCw
                className={loading ? "h-3 w-3 animate-spin" : "h-3 w-3"}
              />
              Muat ulang
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void load(applied)}
            disabled={loading}
          >
            Coba lagi
          </Button>
        </div>
      ) : null}

      {snapshot && snapshot.warnings.length > 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Sebagian data belum tersedia</p>
            <p className="text-xs opacity-80">
              {snapshot.warnings.join(" ")}
            </p>
          </div>
        </div>
      ) : null}

      {!snapshot ? (
        <DashboardSkeleton />
      ) : (
        <>
          <StatGrid metrics={view.metrics} />

          <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
            <RevenueTrend
              points={view.trendPoints}
              rangeLabel={rangeLabel}
            />
            <ChannelBreakdown
              items={view.channelItems}
              rangeLabel={rangeLabel}
              sampleSize={view.sales.length}
              salesTotal={view.salesTotal}
            />
          </div>

          <AchievementGrid
            items={view.achievements}
            rangeLabel={rangeLabel}
          />

          <DailySummary rows={view.dailyPoints} rangeLabel={rangeLabel} />

          <div className="grid gap-4 xl:grid-cols-2">
            <TopProducts
              rows={view.topProducts}
              rangeLabel={rangeLabel}
            />
            <RecentSales
              rows={view.sales}
              rangeLabel={rangeLabel}
              total={view.salesTotal}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <LowStockAlerts rows={view.lowStock} />
            <QuickActions />
          </div>
        </>
      )}
    </section>
  );
}
