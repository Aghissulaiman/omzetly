import { apiGet } from "@/lib/api/browser";
import type { SaleDetailDto, SaleListDto } from "./dto";
import type { SalesFilterState } from "./types";

const LIST_LIMIT = 100;

function safeArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

function dateBoundary(value: string, edge: "start" | "end"): string | undefined {
  if (!value) return undefined;
  const time = edge === "start" ? "00:00:00.000" : "23:59:59.999";
  const date = new Date(`${value}T${time}`);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

export type SaleListResultDto = {
  rows: SaleListDto[];
  total: number;
};

export async function fetchSales(
  filters: SalesFilterState,
): Promise<SaleListResultDto> {
  const query = new URLSearchParams({
    limit: String(LIST_LIMIT),
    sort: "sold_at",
    order: "desc",
  });

  if (filters.search.trim()) query.set("search", filters.search.trim());
  if (filters.status) query.set("status", filters.status);
  if (filters.channel) query.set("channel", filters.channel);

  const fromDate = dateBoundary(filters.fromDate, "start");
  const toDate = dateBoundary(filters.toDate, "end");
  if (fromDate) query.set("fromDate", fromDate);
  if (toDate) query.set("toDate", toDate);

  const response = await apiGet<SaleListDto[]>(`/sales?${query.toString()}`);
  const rows = safeArray(response.data);

  return {
    rows,
    total: Number(response.meta?.total ?? rows.length),
  };
}

export async function fetchSaleDetail(id: string): Promise<SaleDetailDto> {
  const response = await apiGet<SaleDetailDto>(`/sales/${encodeURIComponent(id)}`);
  return response.data;
}
