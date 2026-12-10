import {
  endOfDayIso,
  previousRange,
  startOfDayIso,
} from "@/lib/date-range";
import { apiGet } from "./browser";
import type {
  ApiEnvelope,
  DailySummaryRow,
  LowStockRow,
  ProductRow,
  SaleRow,
  TopProductRow,
} from "./types";

export type DashboardBranch = {
  id: string;
  name: string;
};

export type DashboardQuery = {
  from: string;
  to: string;
  branchId?: string;
};

export type DashboardSnapshot = {
  daily: DailySummaryRow[];
  previousDaily: DailySummaryRow[];
  topProducts: TopProductRow[];
  sales: SaleRow[];
  salesTotal: number;
  lowStock: LowStockRow[];
  productCount: number;
  branches: DashboardBranch[];
  warnings: string[];
};

function withQuery(
  path: string,
  params: Record<string, string | number | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const serialized = query.toString();
  return serialized ? `${path}?${serialized}` : path;
}

function unwrapEnvelope<T>(
  result: PromiseSettledResult<ApiEnvelope<T>>,
  label: string,
  warnings: string[],
): ApiEnvelope<T> {
  if (result.status === "fulfilled") return result.value;
  warnings.push(`${label} belum bisa dimuat.`);
  return { success: false, data: [] as unknown as T };
}

export async function fetchDashboardSnapshot(
  query: DashboardQuery,
): Promise<DashboardSnapshot> {
  const warnings: string[] = [];
  const reportRange = {
    fromDate: query.from,
    toDate: query.to,
  };
  const salesRange = {
    fromDate: startOfDayIso(query.from),
    toDate: endOfDayIso(query.to),
  };
  const previous = previousRange(query.from, query.to);
  const previousQuery = {
    fromDate: previous.from,
    toDate: previous.to,
  };
  const branch = query.branchId ? { branchId: query.branchId } : {};

  const [daily, previousDaily, topProducts, sales, lowStock, products, branches] =
    await Promise.allSettled([
      apiGet<DailySummaryRow[]>(
        withQuery("/reports/daily", { ...reportRange, ...branch }),
      ),
      apiGet<DailySummaryRow[]>(
        withQuery("/reports/daily", { ...previousQuery, ...branch }),
      ),
      apiGet<TopProductRow[]>(
        withQuery("/reports/top-products", { ...reportRange, ...branch, limit: 50 }),
      ),
      apiGet<SaleRow[]>(
        withQuery("/sales", {
          ...salesRange,
          ...(query.branchId ? { branch_id: query.branchId } : {}),
          limit: 100,
          sort: "sold_at",
          order: "desc",
        }),
      ),
      apiGet<LowStockRow[]>("/reports/low-stock"),
      apiGet<ProductRow[]>("/products?limit=1&sort=name&order=asc"),
      apiGet<DashboardBranch[]>("/branches?limit=100"),
    ]);

  const dailyRows = unwrapEnvelope(daily, "Laporan harian", warnings).data;
  const previousRows = unwrapEnvelope(
    previousDaily,
    "Pembanding periode sebelumnya",
    warnings,
  ).data;
  const topRows = unwrapEnvelope(topProducts, "Produk terlaris", warnings).data;
  const salesEnvelope = unwrapEnvelope(
    sales,
    "Riwayat penjualan",
    warnings,
  );
  const lowRows = unwrapEnvelope(lowStock, "Stok menipis", warnings).data;
  const productEnvelope = unwrapEnvelope(
    products,
    "Jumlah produk",
    warnings,
  );
  const branchRows = unwrapEnvelope(branches, "Daftar cabang", warnings).data;

  return {
    daily: Array.isArray(dailyRows) ? dailyRows : [],
    previousDaily: Array.isArray(previousRows) ? previousRows : [],
    topProducts: Array.isArray(topRows) ? topRows : [],
    sales: Array.isArray(salesEnvelope.data) ? salesEnvelope.data : [],
    salesTotal:
      salesEnvelope.meta?.total ??
      (Array.isArray(salesEnvelope.data) ? salesEnvelope.data.length : 0),
    lowStock: Array.isArray(lowRows) ? lowRows : [],
    productCount:
      productEnvelope.meta?.total ??
      (Array.isArray(productEnvelope.data) ? productEnvelope.data.length : 0),
    branches: Array.isArray(branchRows) ? branchRows : [],
    warnings,
  };
}
