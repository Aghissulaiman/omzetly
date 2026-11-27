import { connection } from "next/server";
import type { Session, SessionUser } from "@/lib/session";
import { BackendApiError, backendEnvelope, backendRequest } from "./client";
import type {
  ApiEnvelope,
  DailySummaryRow,
  DashboardData,
  LowStockRow,
  ProductRow,
  SaleRow,
  TopProductRow,
} from "./types";

function lastSevenDays() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 6);
  return { from, to };
}

function periodLabel(from: Date, to: Date) {
  const formatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
  return `${formatter.format(from)} – ${formatter.format(to)}`;
}

function sumBy<T>(rows: T[], pick: (row: T) => string | number | null | undefined): number {
  return rows.reduce((total, row) => total + Number(pick(row) ?? 0), 0);
}

function settledValue<T>(
  result: PromiseSettledResult<T>,
  fallback: T,
  label: string,
  warnings: string[],
): T {
  if (result.status === "fulfilled") return result.value;
  warnings.push(`Ringkasan ${label} belum tersedia.`);
  return fallback;
}

export async function getDashboardData(session: Session): Promise<DashboardData> {
  // `new Date()` below must not run while the static shell is prerendered.
  await connection();

  const token = session.accessToken;
  const warnings: string[] = [];
  const { from, to } = lastSevenDays();
  const range = { fromDate: from.toISOString(), toDate: to.toISOString() };

  const [me, daily, topProducts, sales, lowStock, products] = await Promise.allSettled([
    backendEnvelope<SessionUser>("/auth/me", { token }),
    backendRequest<DailySummaryRow[]>("/reports/daily", { token, query: range }),
    backendRequest<TopProductRow[]>("/reports/top-products", {
      token,
      query: { ...range, limit: 5 },
    }),
    backendEnvelope<SaleRow[]>("/sales", {
      token,
      query: { limit: 5, sort: "sold_at", order: "desc" },
    }),
    backendRequest<LowStockRow[]>("/reports/low-stock", { token }),
    backendEnvelope<ProductRow[]>("/products", {
      token,
      query: { limit: 1, sort: "name", order: "asc" },
    }),
  ]);

  if (me.status === "rejected") {
    const reason = me.reason as Error | undefined;
    throw new BackendApiError(
      "Sesi sudah berakhir. Silakan masuk lagi.",
      401,
      reason?.message ?? "SESSION_EXPIRED",
    );
  }

  const dailyRows = settledValue(daily, [], "harian", warnings);
  const topRows = settledValue(topProducts, [], "produk terlaris", warnings);
  const salesEnvelope = settledValue(
    sales,
    { success: true, data: [] } as ApiEnvelope<SaleRow[]>,
    "penjualan",
    warnings,
  );
  const lowRows = settledValue(lowStock, [], "stok menipis", warnings);
  const productEnvelope = settledValue(
    products,
    { success: true, data: [] } as ApiEnvelope<ProductRow[]>,
    "produk",
    warnings,
  );

  const salesRows = salesEnvelope.data ?? [];

  return {
    user: me.value.data,
    daily: dailyRows,
    topProducts: topRows,
    sales: salesRows,
    lowStock: lowRows,
    totals: {
      netSales: sumBy(dailyRows, (row) => row.net_sales),
      grossSales: sumBy(dailyRows, (row) => row.gross_sales),
      transactions: sumBy(dailyRows, (row) => row.transaction_count),
      wasteLoss: sumBy(dailyRows, (row) => row.estimated_waste_loss),
      productCount: productEnvelope.meta?.total ?? productEnvelope.data.length,
      salesCount: salesEnvelope.meta?.total ?? salesRows.length,
      lowStockCount: lowRows.length,
    },
    periodLabel: periodLabel(from, to),
    warnings,
  };
}
