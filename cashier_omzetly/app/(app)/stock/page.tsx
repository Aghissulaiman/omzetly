"use client";

import { useMemo, useState } from "react";
import { Boxes, PackageSearch } from "lucide-react";
import { Button, EmptyState, ErrorState } from "@/components/ui";
import { StockFilters } from "@/features/stock/components/stock-filters";
import { StockSummaryCards } from "@/features/stock/components/stock-summary";
import {
  StockTable,
  StockTableSkeleton,
} from "@/features/stock/components/stock-table";
import { useStockOverview } from "@/features/stock/use-stock";
import {
  EMPTY_STOCK_FILTERS,
  type StockFilterState,
} from "@/features/stock/types";

export default function StockPage() {
  const { items, summary, loading, error, refresh } = useStockOverview();
  const [filters, setFilters] = useState<StockFilterState>(EMPTY_STOCK_FILTERS);

  const filtered = useMemo(() => {
    const query = filters.query.trim().toLowerCase();

    return items.filter((item) => {
      if (filters.status && item.status !== filters.status) return false;
      if (!query) return true;
      return `${item.name} ${item.sku ?? ""}`.toLowerCase().includes(query);
    });
  }, [filters, items]);

  const showInitialSkeleton = loading && items.length === 0;
  const showHardError = Boolean(error) && items.length === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Inventori
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Bahan & stok
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Pantau sisa bahan, batas aman, dan lokasi penyimpanan. Fokuskan
            perhatian pada bahan yang menipis atau habis.
          </p>
        </div>
      </div>

      <StockSummaryCards
        summary={summary}
        activeStatus={filters.status}
        onSelect={(status) => setFilters((current) => ({ ...current, status }))}
      />

      <StockFilters
        filters={filters}
        totalCount={items.length}
        filteredCount={filtered.length}
        onChange={setFilters}
        onReset={() => setFilters(EMPTY_STOCK_FILTERS)}
        onRefresh={refresh}
        refreshing={loading && items.length > 0}
      />

      {error && items.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error} Data yang tampil mungkin belum terbaru.
        </div>
      ) : null}

      {showHardError ? (
        <ErrorState
          title="Data stok gagal dimuat"
          description={error ?? undefined}
          onRetry={refresh}
        />
      ) : showInitialSkeleton ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <StockTableSkeleton />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-6 w-6" />}
          title="Belum ada bahan"
          description="Tambahkan bahan dan atur batas aman stok agar pemantauan stok bisa dimulai."
          action={
            <Button variant="secondary" size="sm" onClick={refresh}>
              Muat ulang
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<PackageSearch className="h-6 w-6" />}
          title="Bahan tidak ditemukan"
          description="Tidak ada bahan yang cocok dengan pencarian atau filter status saat ini."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setFilters(EMPTY_STOCK_FILTERS)}
            >
              Reset filter
            </Button>
          }
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Daftar bahan
            </h2>
            <span className="text-xs text-slate-500">
              {filtered.length} bahan ditampilkan
            </span>
          </div>
          <StockTable items={filtered} />
        </div>
      )}
    </div>
  );
}
