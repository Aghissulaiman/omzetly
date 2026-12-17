"use client";

import { useMemo, useRef, useState } from "react";
import { ReceiptText } from "lucide-react";
import { Button, ButtonLink, EmptyState, ErrorState } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { SaleDetailDrawer } from "@/features/sales/components/sale-detail-drawer";
import { SalesFilters } from "@/features/sales/components/sales-filters";
import {
  SalesTable,
  SalesTableSkeleton,
} from "@/features/sales/components/sales-table";
import { fetchSaleDetail } from "@/features/sales/service";
import { mapSaleDetail, matchesPaymentFilter } from "@/features/sales/mapper";
import { useSalesHistory } from "@/features/sales/use-sales";
import {
  EMPTY_SALES_FILTERS,
  type SaleDetailView,
  type SalesFilterState,
} from "@/features/sales/types";

export default function SalesPage() {
  const { items, total, loading, error, reload } = useSalesHistory();
  const [filters, setFilters] = useState<SalesFilterState>(EMPTY_SALES_FILTERS);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SaleDetailView | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const detailRequestId = useRef(0);

  const filtered = useMemo(
    () =>
      items.filter((sale) =>
        matchesPaymentFilter(sale.paymentMethods, filters.payment),
      ),
    [filters.payment, items],
  );

  const hasActiveFilter =
    Boolean(filters.search.trim()) ||
    Boolean(filters.status) ||
    Boolean(filters.channel) ||
    Boolean(filters.fromDate) ||
    Boolean(filters.toDate) ||
    Boolean(filters.payment);

  function applyFilters(next: SalesFilterState) {
    setFilters(next);
    reload(next);
  }

  async function openDetail(id: string) {
    const request = ++detailRequestId.current;
    setDetailId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);

    try {
      const dto = await fetchSaleDetail(id);
      if (request !== detailRequestId.current) return;
      setDetail(mapSaleDetail(dto));
    } catch (reason) {
      if (request === detailRequestId.current) {
        setDetailError(errorMessage(reason, "Gagal memuat detail transaksi."));
      }
    } finally {
      if (request === detailRequestId.current) setDetailLoading(false);
    }
  }

  function closeDetail() {
    detailRequestId.current += 1;
    setDetailId(null);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(false);
  }

  const showInitialSkeleton = loading && items.length === 0;
  const showHardError = Boolean(error) && items.length === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Penjualan
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Riwayat penjualan
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Telusuri transaksi berdasarkan nomor, tanggal, status, atau metode
            pembayaran. Buka detail untuk melihat rincian item dan pembayaran.
          </p>
        </div>
        <ButtonLink href="/home">Transaksi baru</ButtonLink>
      </div>

      <SalesFilters
        filters={filters}
        totalCount={total}
        filteredCount={filtered.length}
        onChange={setFilters}
        onApply={applyFilters}
        onReset={() => applyFilters(EMPTY_SALES_FILTERS)}
        onRefresh={() => reload(filters)}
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
          title="Riwayat penjualan gagal dimuat"
          description={error ?? undefined}
          onRetry={() => reload(filters)}
        />
      ) : showInitialSkeleton ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <SalesTableSkeleton />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="h-6 w-6" />}
          title="Belum ada transaksi"
          description={
            hasActiveFilter
              ? "Tidak ada transaksi yang cocok dengan filter saat ini."
              : "Transaksi yang selesai dibayar akan tampil di halaman ini."
          }
          action={
            hasActiveFilter ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => applyFilters(EMPTY_SALES_FILTERS)}
              >
                Reset filter
              </Button>
            ) : (
              <ButtonLink href="/home" size="sm">
                Mulai transaksi
              </ButtonLink>
            )
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="h-6 w-6" />}
          title="Transaksi tidak ditemukan"
          description="Tidak ada transaksi dengan metode pembayaran yang dipilih."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setFilters((current) => ({ ...current, payment: "" }))}
            >
              Hapus filter metode bayar
            </Button>
          }
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Daftar transaksi
            </h2>
            <span className="text-xs text-slate-500">
              {filtered.length} transaksi ditampilkan
            </span>
          </div>
          <SalesTable items={filtered} onOpen={(id) => void openDetail(id)} />
        </div>
      )}

      {detailId ? (
        <SaleDetailDrawer
          sale={detail}
          loading={detailLoading}
          error={detailError}
          onClose={closeDetail}
          onRetry={() => void openDetail(detailId)}
        />
      ) : null}
    </div>
  );
}
