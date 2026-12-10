"use client";

import { useCallback, useMemo, useState } from "react";
import {
  BarChart3,
  Download,
  Package,
  RefreshCw,
  ShoppingCart,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Select,
  Skeleton,
} from "@/components/ui";
import { apiGet } from "@/lib/api/browser";
import { RevenueTrend } from "@/components/homepage/revenue-trend";
import { TopProducts } from "@/components/homepage/top-products";
import { formatRangeLabel } from "@/lib/date-range";
import { errorMessage } from "@/lib/errors";
import {
  formatCurrency,
  formatDate,
  formatDecimal,
  formatNumber,
} from "@/lib/format";
import { buildTrendPoints } from "@/lib/trend";
import { useInitialLoad } from "@/lib/use-initial-load";

type Branch = { id: string; name: string };

type DailyRow = {
  branch_id: string;
  business_date: string;
  transaction_count: number | string;
  gross_sales: string;
  discounts: string;
  net_sales: string;
  recorded_expenses: string;
  estimated_waste_loss: string;
};

type TopProduct = {
  product_id: string;
  product_name_snapshot: string;
  units_sold: string;
  net_sales: string;
  gross_profit: string;
};

type LowStock = {
  ingredient_id: string;
  name: string;
  sku?: string | null;
  reorder_point: string;
  target_stock?: string | null;
  quantity_on_hand: string;
  base_unit: string;
};

type Valuation = {
  branch_id: string;
  ingredient_id: string;
  ingredient_name: string;
  base_unit: string;
  quantity_on_hand: string;
  average_unit_cost: string;
  estimated_value: string;
};

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function defaultRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 29);
  return { from: isoDate(from), to: isoDate(to) };
}

export default function ReportsPage() {
  const initial = useMemo(() => defaultRange(), []);
  const [fromDate, setFromDate] = useState(initial.from);
  const [toDate, setToDate] = useState(initial.to);
  const [branchId, setBranchId] = useState("");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [daily, setDaily] = useState<DailyRow[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [lowStock, setLowStock] = useState<LowStock[]>([]);
  const [valuation, setValuation] = useState<Valuation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const branchMap = useMemo(
    () => new Map(branches.map((branch) => [branch.id, branch.name])),
    [branches],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const query = new URLSearchParams();
    if (fromDate) query.set("fromDate", fromDate);
    if (toDate) query.set("toDate", toDate);
    if (branchId) query.set("branchId", branchId);
    const topQuery = new URLSearchParams(query);
    topQuery.set("limit", "8");

    const [dailyResult, topResult, lowResult, valuationResult, branchResult] =
      await Promise.allSettled([
        apiGet<DailyRow[]>(`/reports/daily?${query.toString()}`),
        apiGet<TopProduct[]>(`/reports/top-products?${topQuery.toString()}`),
        apiGet<LowStock[]>("/reports/low-stock"),
        apiGet<Valuation[]>("/reports/inventory-valuation"),
        apiGet<Branch[]>("/branches?limit=100"),
      ]);

    const errors: string[] = [];
    if (dailyResult.status === "fulfilled")
      setDaily(dailyResult.value.data ?? []);
    else
      errors.push(
        errorMessage(dailyResult.reason, "Laporan harian gagal dimuat."),
      );
    if (topResult.status === "fulfilled")
      setTopProducts(topResult.value.data ?? []);
    else
      errors.push(
        errorMessage(topResult.reason, "Produk terlaris gagal dimuat."),
      );
    if (lowResult.status === "fulfilled")
      setLowStock(lowResult.value.data ?? []);
    else
      errors.push(errorMessage(lowResult.reason, "Stok menipis gagal dimuat."));
    if (valuationResult.status === "fulfilled")
      setValuation(valuationResult.value.data ?? []);
    else
      errors.push(
        errorMessage(valuationResult.reason, "Nilai inventori gagal dimuat."),
      );
    if (branchResult.status === "fulfilled") {
      setBranches(
        Array.isArray(branchResult.value.data) ? branchResult.value.data : [],
      );
    }

    if (errors.length) setError(errors.join(" "));
    setLoading(false);
  }, [branchId, fromDate, toDate]);

  useInitialLoad(load);

  const totals = useMemo(
    () =>
      daily.reduce(
        (acc, row) => ({
          transactions: acc.transactions + Number(row.transaction_count ?? 0),
          gross: acc.gross + Number(row.gross_sales ?? 0),
          net: acc.net + Number(row.net_sales ?? 0),
          expenses: acc.expenses + Number(row.recorded_expenses ?? 0),
          waste: acc.waste + Number(row.estimated_waste_loss ?? 0),
        }),
        { transactions: 0, gross: 0, net: 0, expenses: 0, waste: 0 },
      ),
    [daily],
  );

  const valuationTotal = useMemo(
    () =>
      valuation.reduce((sum, row) => sum + Number(row.estimated_value ?? 0), 0),
    [valuation],
  );

  const rangeLabel = useMemo(
    () => formatRangeLabel(fromDate, toDate),
    [fromDate, toDate],
  );

  const trendPoints = useMemo(
    () => buildTrendPoints(daily, fromDate, toDate),
    [daily, fromDate, toDate],
  );

  function exportCsv() {
    const header = [
      "Tanggal",
      "Cabang",
      "Transaksi",
      "Penjualan kotor",
      "Diskon",
      "Net",
      "Pengeluaran",
      "Waste",
    ];
    const lines = daily.map((row) => [
      row.business_date,
      branchMap.get(row.branch_id) ?? row.branch_id,
      row.transaction_count,
      row.gross_sales,
      row.discounts,
      row.net_sales,
      row.recorded_expenses,
      row.estimated_waste_loss,
    ]);
    const csv = [header, ...lines]
      .map((line) =>
        line
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-${fromDate}-${toDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Insight
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Laporan
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Ringkasan penjualan, produk terlaris, stok menipis, dan nilai
            inventori langsung dari database.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" /> Muat ulang
          </Button>
          <Button size="sm" onClick={exportCsv} disabled={daily.length === 0}>
            <Download className="h-4 w-4" /> CSV
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <SlidersHorizontal
              className="h-4 w-4 text-slate-500"
              aria-hidden="true"
            />
            Filter laporan
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
            <div>
              <Label htmlFor="report-from">Dari tanggal</Label>
              <Input
                id="report-from"
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="report-to">Sampai tanggal</Label>
              <Input
                id="report-to"
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="report-branch">Cabang</Label>
              <Select
                id="report-branch"
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
              >
                <option value="">Semua cabang</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Button
                className="w-full"
                onClick={() => void load()}
                disabled={loading}
              >
                {loading ? "Memuat..." : "Terapkan"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-start justify-between gap-3 pt-5">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Penjualan net
              </p>
              <p className="truncate text-2xl font-bold text-brand-700">
                {formatCurrency(totals.net)}
              </p>
              <p className="text-xs text-slate-500">
                {formatNumber(totals.transactions)} transaksi
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between gap-3 pt-5">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Penjualan kotor
              </p>
              <p className="truncate text-2xl font-bold text-slate-900">
                {formatCurrency(totals.gross)}
              </p>
              <p className="text-xs text-slate-500">
                Sebelum diskon & pengeluaran
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShoppingCart className="h-5 w-5" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between gap-3 pt-5">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Pengeluaran
              </p>
              <p className="truncate text-2xl font-bold text-slate-900">
                {formatCurrency(totals.expenses)}
              </p>
              <p className="text-xs text-slate-500">
                Waste {formatCurrency(totals.waste)}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between gap-3 pt-5">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Nilai inventori
              </p>
              <p className="truncate text-2xl font-bold text-slate-900">
                {formatCurrency(valuationTotal)}
              </p>
              <p className="text-xs text-slate-500">
                {valuation.length} baris stok
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* BARIS 1: Tren Penjualan & Produk Terlaris */}
      <div className="grid items-start gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <RevenueTrend points={trendPoints} rangeLabel={rangeLabel} />
        <TopProducts rows={topProducts} rangeLabel={rangeLabel} />
      </div>

      {/* BARIS 2: Ringkasan Harian & Stok Menipis */}
      <div className="grid items-start gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Ringkasan harian</CardTitle>
              <Badge tone="info">{daily.length} hari</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {[0, 1, 2, 3].map((key) => (
                  <Skeleton key={key} className="h-10 w-full" />
                ))}
              </div>
            ) : daily.length === 0 ? (
              <EmptyState
                icon={<BarChart3 className="h-6 w-6" />}
                title="Belum ada data laporan"
                description="Transaksi selesai pada rentang tanggal ini akan muncul di sini."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-3">Tanggal</th>
                      <th className="py-2 pr-3">Cabang</th>
                      <th className="py-2 pr-3 text-right">Transaksi</th>
                      <th className="py-2 pr-3 text-right">Net</th>
                      <th className="py-2 pr-3 text-right">Pengeluaran</th>
                      <th className="py-2 text-right">Waste</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {daily.map((row) => (
                      <tr
                        key={`${row.branch_id}-${row.business_date}`}
                        className="hover:bg-slate-50/60"
                      >
                        <td className="py-2.5 pr-3">
                          {formatDate(row.business_date)}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {branchMap.get(row.branch_id) ?? "Cabang"}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">
                          {formatNumber(row.transaction_count)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-medium tabular-nums">
                          {formatCurrency(row.net_sales)}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">
                          {formatCurrency(row.recorded_expenses)}
                        </td>
                        <td className="py-2.5 text-right tabular-nums">
                          {formatCurrency(row.estimated_waste_loss)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-slate-200 text-sm font-semibold text-slate-900">
                    <tr>
                      <td className="py-2.5 pr-3" colSpan={2}>
                        Total
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {formatNumber(totals.transactions)}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {formatCurrency(totals.net)}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {formatCurrency(totals.expenses)}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {formatCurrency(totals.waste)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Stok menipis</CardTitle>
              {lowStock.length > 0 ? (
                <Badge tone="danger">{lowStock.length} item</Badge>
              ) : null}
            </div>
          </CardHeader>
          {lowStock.length === 0 ? (
            <CardContent>
              <p className="text-sm text-slate-500">
                Semua bahan di atas batas aman.
              </p>
            </CardContent>
          ) : (
            <CardContent className="divide-y divide-slate-100 p-0">
              {lowStock.map((item) => (
                <div
                  key={item.ingredient_id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDecimal(item.quantity_on_hand)} /{" "}
                      {formatDecimal(item.reorder_point)} {item.base_unit}
                    </p>
                  </div>
                  <Badge tone="danger" className="shrink-0">
                    Menipis
                  </Badge>
                </div>
              ))}
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}