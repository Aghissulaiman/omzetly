"use client";

import { useCallback, useMemo, useState } from "react";
import { BarChart3, Download, RefreshCw } from "lucide-react";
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
import { errorMessage } from "@/lib/errors";
import { formatCurrency, formatDate, formatDecimal, formatNumber } from "@/lib/format";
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
    if (dailyResult.status === "fulfilled") setDaily(dailyResult.value.data ?? []);
    else errors.push(errorMessage(dailyResult.reason, "Laporan harian gagal dimuat."));
    if (topResult.status === "fulfilled") setTopProducts(topResult.value.data ?? []);
    else errors.push(errorMessage(topResult.reason, "Produk terlaris gagal dimuat."));
    if (lowResult.status === "fulfilled") setLowStock(lowResult.value.data ?? []);
    else errors.push(errorMessage(lowResult.reason, "Stok menipis gagal dimuat."));
    if (valuationResult.status === "fulfilled") setValuation(valuationResult.value.data ?? []);
    else errors.push(errorMessage(valuationResult.reason, "Nilai inventori gagal dimuat."));
    if (branchResult.status === "fulfilled") {
      setBranches(Array.isArray(branchResult.value.data) ? branchResult.value.data : []);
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
    () => valuation.reduce((sum, row) => sum + Number(row.estimated_value ?? 0), 0),
    [valuation],
  );

  function exportCsv() {
    const header = ["Tanggal", "Cabang", "Transaksi", "Penjualan kotor", "Diskon", "Net", "Pengeluaran", "Waste"];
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
      .map((line) => line.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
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
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Insight
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Laporan</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Ringkasan penjualan, produk terlaris, stok menipis, dan nilai inventori
            langsung dari database.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="h-4 w-4" /> Muat ulang
          </Button>
          <Button size="sm" onClick={exportCsv} disabled={daily.length === 0}>
            <Download className="h-4 w-4" /> CSV
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-4">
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
          <div className="flex items-end">
            <Button className="w-full" onClick={() => void load()} disabled={loading}>
              {loading ? "Memuat..." : "Terapkan"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Penjualan net</p>
            <p className="mt-1 text-2xl font-bold text-brand-700">{formatCurrency(totals.net)}</p>
            <p className="mt-1 text-xs text-slate-500">{formatNumber(totals.transactions)} transaksi</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Penjualan kotor</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{formatCurrency(totals.gross)}</p>
            <p className="mt-1 text-xs text-slate-500">Sebelum diskon & pengeluaran</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pengeluaran</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{formatCurrency(totals.expenses)}</p>
            <p className="mt-1 text-xs text-slate-500">Waste {formatCurrency(totals.waste)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Nilai inventori</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{formatCurrency(valuationTotal)}</p>
            <p className="mt-1 text-xs text-slate-500">{valuation.length} baris stok</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Ringkasan harian</CardTitle>
              <Badge tone="info">{daily.length} hari</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {[0, 1, 2, 3].map((key) => <Skeleton key={key} className="h-10 w-full" />)}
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
                      <tr key={`${row.branch_id}-${row.business_date}`}>
                        <td className="py-2.5 pr-3">{formatDate(row.business_date)}</td>
                        <td className="py-2.5 pr-3">{branchMap.get(row.branch_id) ?? "Cabang"}</td>
                        <td className="py-2.5 pr-3 text-right">{formatNumber(row.transaction_count)}</td>
                        <td className="py-2.5 pr-3 text-right font-medium">{formatCurrency(row.net_sales)}</td>
                        <td className="py-2.5 pr-3 text-right">{formatCurrency(row.recorded_expenses)}</td>
                        <td className="py-2.5 text-right">{formatCurrency(row.estimated_waste_loss)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Produk terlaris</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {topProducts.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada penjualan pada rentang ini.</p>
              ) : (
                topProducts.map((product, index) => (
                  <div key={`${product.product_id}-${index}`} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {index + 1}. {product.product_name_snapshot}
                      </p>
                      <p className="text-xs text-slate-500">{formatNumber(product.units_sold)} terjual</p>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{formatCurrency(product.net_sales)}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Stok menipis</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {lowStock.length === 0 ? (
                <p className="text-sm text-slate-500">Semua bahan di atas batas aman.</p>
              ) : (
                lowStock.map((item) => (
                  <div key={item.ingredient_id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {formatDecimal(item.quantity_on_hand)} / {formatDecimal(item.reorder_point)} {item.base_unit}
                      </p>
                    </div>
                    <Badge tone="danger">Menipis</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
