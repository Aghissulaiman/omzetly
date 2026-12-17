"use client";

import { useCallback, useMemo, useState } from "react";
import {
  Boxes,
  LineChart,
  RefreshCw,
  Sparkles,
  TrendingUp,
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
import { errorMessage } from "@/lib/errors";
import { formatDecimal, formatNumber } from "@/lib/format";
import { useInitialLoad } from "@/lib/use-initial-load";

type Branch = { id: string; name: string };

type ForecastProduct = {
  productId: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  currentStock: number | null;
  avgSoldPerDay: number;
  totalSold: number;
  monthlyNeed: number;
  recommendedRestock: number;
};

type BranchForecast = {
  branchId: string;
  branchName: string;
  avgSoldPerDay: number;
  recommendedRestock: number;
  topProducts: Array<{ productId: string; name: string; avgSoldPerDay: number }>;
};

type IngredientNeed = {
  ingredientId: string;
  name: string;
  unit: string;
  requiredQuantity: number;
  onHand: number;
  shortfall: number;
};

type ForecastResponse = {
  planTier: "lite" | "advance";
  period: { from: string; to: string; days: number };
  branchId: string | null;
  products: ForecastProduct[];
  branches?: BranchForecast[];
  ingredientNeeds?: IngredientNeed[];
};

function todayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function daysAgoISO(days: number): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset - days * 86_400_000).toISOString().slice(0, 10);
}

export default function ForecastPage() {
  const [branchId, setBranchId] = useState("");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [dateFrom, setDateFrom] = useState(() => daysAgoISO(29));
  const [dateTo, setDateTo] = useState(() => todayISO());
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Kirim rentang tanggal yang dipilih; backend menghitung jumlah hari otomatis.
    const query = new URLSearchParams({ from: dateFrom, to: dateTo });
    if (branchId) query.set("branchId", branchId);

    const [forecastResult, branchResult] = await Promise.allSettled([
      apiGet<ForecastResponse>(`/forecasts/monthly?${query.toString()}`),
      apiGet<Branch[]>("/branches?limit=100"),
    ]);

    if (forecastResult.status === "fulfilled") {
      setData(forecastResult.value.data);
    } else {
      setError(errorMessage(forecastResult.reason, "Forecast gagal dimuat."));
    }

    if (branchResult.status === "fulfilled") {
      setBranches(
        Array.isArray(branchResult.value.data) ? branchResult.value.data : [],
      );
    }

    setLoading(false);
  }, [branchId, dateFrom, dateTo]);

  useInitialLoad(load);

  const isAdvance = data?.planTier === "advance";
  const products = data?.products ?? [];

  const summary = useMemo(() => {
    const needingRestock = products.filter(
      (product) => product.recommendedRestock > 0,
    ).length;
    const recommended = products.reduce(
      (sum, product) => sum + product.recommendedRestock,
      0,
    );
    const daily = products.reduce(
      (sum, product) => sum + product.avgSoldPerDay,
      0,
    );
    return { needingRestock, recommended, daily };
  }, [products]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Laporan &amp; insight
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Forecast Bulanan
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Rata-rata penjualan pada rentang tanggal yang dipilih, sisa stok
            saat ini, dan rekomendasi restock bulanan dengan buffer 10%.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw className="h-4 w-4" /> Muat ulang
        </Button>
      </div>

      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-[220px]">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Periode analisis
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {dateFrom} s/d {dateTo}
                {data ? ` · ${data.period.days} hari` : ""}
              </p>
            </div>
            {isAdvance ? (
              <div className="w-full sm:w-64">
                <label
                  htmlFor="forecast-branch"
                  className="mb-1 block text-xs font-medium text-slate-500"
                >
                  Cabang
                </label>
                <Select
                  id="forecast-branch"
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
            ) : (
              <Badge tone="neutral">Paket LITE · forecast dasar</Badge>
            )}
          </div>

          <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="forecast-from" className="mb-1 text-xs font-medium text-slate-500">
                Dari tanggal
              </Label>
              <Input
                id="forecast-from"
                type="date"
                value={dateFrom}
                max={dateTo}
                onChange={(event) => setDateFrom(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="forecast-to" className="mb-1 text-xs font-medium text-slate-500">
                Sampai tanggal
              </Label>
              <Input
                id="forecast-to"
                type="date"
                value={dateTo}
                min={dateFrom}
                max={todayISO()}
                onChange={(event) => setDateTo(event.target.value)}
              />
            </div>
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void load()}
                disabled={loading || !dateFrom || !dateTo || dateFrom > dateTo}
              >
                <LineChart className="h-4 w-4" /> Terapkan rentang
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDateFrom(daysAgoISO(29));
                  setDateTo(todayISO());
                }}
                disabled={loading}
              >
                <RefreshCw className="h-4 w-4" /> 30 hari terakhir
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <Boxes className="h-4 w-4 text-brand-600" /> Produk aktif
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {formatNumber(products.length)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <TrendingUp className="h-4 w-4 text-emerald-600" /> Rata-rata/hari
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {formatDecimal(summary.daily)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Unit terjual per hari</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <Sparkles className="h-4 w-4 text-amber-500" /> Perlu restock
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {formatNumber(summary.needingRestock)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Produk di bawah target</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <LineChart className="h-4 w-4 text-brand-600" /> Rekomendasi
            </p>
            <p className="mt-1 text-2xl font-bold text-brand-700">
              {formatNumber(summary.recommended)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Unit restock bulanan</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Rekomendasi restock per produk</CardTitle>
            <Badge tone="info">{products.length} produk</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {loading && !data ? (
            <div className="space-y-2">
              {[0, 1, 2, 3, 4].map((key) => (
                <Skeleton key={key} className="h-10 w-full" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={<LineChart className="h-6 w-6" />}
              title="Belum ada produk"
              description="Tambahkan produk dan catat penjualan agar forecast bisa dihitung."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Produk</th>
                    <th className="py-2 pr-3 text-right">Sisa stok saat ini</th>
                    <th className="py-2 pr-3 text-right">
                      Rata-rata terjual/hari
                    </th>
                    <th className="py-2 text-right">
                      Rekomendasi restock bulanan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((product) => (
                    <tr key={product.productId}>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-slate-900">
                          {product.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {product.sku ? `SKU ${product.sku}` : "Tanpa SKU"}
                          {product.barcode ? ` · ${product.barcode}` : ""}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-700">
                        {product.currentStock === null
                          ? "Tidak dilacak"
                          : `${formatDecimal(product.currentStock)} porsi`}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-700">
                        {formatDecimal(product.avgSoldPerDay)}
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="font-semibold text-brand-700">
                          {formatNumber(product.recommendedRestock)}
                        </span>
                        <span className="ml-1 text-xs text-slate-500">
                          unit
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {isAdvance ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Analitik per cabang</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(data?.branches ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">
                  Belum ada penjualan per cabang pada periode ini.
                </p>
              ) : (
                (data?.branches ?? []).map((branch) => (
                  <div
                    key={branch.branchId}
                    className="rounded-xl border border-slate-200 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="font-medium text-slate-900">
                        {branch.branchName}
                      </p>
                      <Badge tone="info">
                        {formatDecimal(branch.avgSoldPerDay)} /hari
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Rekomendasi restock bulanan:{" "}
                      <span className="font-semibold text-slate-700">
                        {formatNumber(branch.recommendedRestock)} unit
                      </span>
                    </p>
                    {branch.topProducts.length > 0 ? (
                      <ul className="mt-2 space-y-1 text-xs text-slate-600">
                        {branch.topProducts.map((product) => (
                          <li
                            key={product.productId}
                            className="flex flex-wrap items-center justify-between gap-2"
                          >
                            <span className="truncate">{product.name}</span>
                            <span className="tabular-nums text-slate-500">
                              {formatDecimal(product.avgSoldPerDay)} /hari
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Kebutuhan bahan (ingredient)</CardTitle>
            </CardHeader>
            <CardContent>
              {(data?.ingredientNeeds ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">
                  Belum ada kebutuhan bahan. Pastikan produk memiliki resep.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                        <th className="py-2 pr-3">Bahan</th>
                        <th className="py-2 pr-3 text-right">Kebutuhan</th>
                        <th className="py-2 pr-3 text-right">Tersedia</th>
                        <th className="py-2 text-right">Kurang</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(data?.ingredientNeeds ?? []).map((need) => (
                        <tr key={need.ingredientId}>
                          <td className="py-2.5 pr-3 font-medium text-slate-900">
                            {need.name}
                          </td>
                          <td className="py-2.5 pr-3 text-right text-slate-700">
                            {formatDecimal(need.requiredQuantity)} {need.unit}
                          </td>
                          <td className="py-2.5 pr-3 text-right text-slate-700">
                            {formatDecimal(need.onHand)} {need.unit}
                          </td>
                          <td className="py-2.5 text-right font-semibold text-rose-700">
                            {formatDecimal(need.shortfall)} {need.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
