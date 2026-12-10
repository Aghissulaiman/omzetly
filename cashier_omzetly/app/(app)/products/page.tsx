"use client";

import { useMemo, useState } from "react";
import { PackageSearch } from "lucide-react";
import { Button, EmptyState, ErrorState } from "@/components/ui";
import { ProductFilters } from "@/features/products/components/product-filters";
import {
  ProductGrid,
  ProductGridSkeleton,
} from "@/features/products/components/product-grid";
import { useProductCatalog } from "@/features/products/use-products";
import {
  EMPTY_PRODUCT_FILTERS,
  type ProductFilterState,
} from "@/features/products/types";

export default function ProductsPage() {
  const { products, categories, loading, error, refresh } = useProductCatalog();
  const [filters, setFilters] = useState<ProductFilterState>(
    EMPTY_PRODUCT_FILTERS,
  );

  const filtered = useMemo(() => {
    const query = filters.query.trim().toLowerCase();

    return products.filter((product) => {
      if (filters.categoryId && product.categoryId !== filters.categoryId) {
        return false;
      }
      if (filters.availability && product.availability !== filters.availability) {
        return false;
      }
      if (!query) return true;

      return `${product.name} ${product.sku ?? ""} ${product.barcode ?? ""}`
        .toLowerCase()
        .includes(query);
    });
  }, [filters, products]);

  const showInitialSkeleton = loading && products.length === 0;
  const showHardError = Boolean(error) && products.length === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Katalog
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Produk
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Cari produk, cek harga dan ketersediaan bahan, lalu tambahkan
            langsung ke keranjang kasir.
          </p>
        </div>
      </div>

      <ProductFilters
        filters={filters}
        categories={categories}
        totalCount={products.length}
        filteredCount={filtered.length}
        onChange={setFilters}
        onReset={() => setFilters(EMPTY_PRODUCT_FILTERS)}
        onRefresh={refresh}
        refreshing={loading && products.length > 0}
      />

      {error && products.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error} Data yang tampil mungkin belum terbaru.
        </div>
      ) : null}

      {showHardError ? (
        <ErrorState
          title="Produk gagal dimuat"
          description={error ?? undefined}
          onRetry={refresh}
        />
      ) : showInitialSkeleton ? (
        <ProductGridSkeleton />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<PackageSearch className="h-6 w-6" />}
          title="Belum ada produk"
          description="Tambahkan produk terlebih dahulu agar bisa dijual dari halaman kasir."
          action={
            <Button variant="secondary" size="sm" onClick={refresh}>
              Muat ulang
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<PackageSearch className="h-6 w-6" />}
          title="Produk tidak ditemukan"
          description="Coba ubah kata kunci, kategori, atau filter ketersediaan."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setFilters(EMPTY_PRODUCT_FILTERS)}
            >
              Reset filter
            </Button>
          }
        />
      ) : (
        <ProductGrid products={filtered} />
      )}
    </div>
  );
}
