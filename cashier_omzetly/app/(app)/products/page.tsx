"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { PackageSearch, Upload } from "lucide-react";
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

function parseCsv(text: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((v) => v.trim() !== "")) rows.push(row);
  if (rows.length === 0) return [];

  const headers = rows[0]!.map((h) => h.trim());
  return rows.slice(1).map((values) => {
    const out: Record<string, string> = {};
    headers.forEach((header, index) => {
      out[header] = (values[index] ?? "").trim();
    });
    return out;
  });
}

function pick(row: Record<string, string>, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== "") return value;
  }
  return "";
}

export default function ProductsPage() {
  const { products, categories, loading, error, refresh } = useProductCatalog();
  const [filters, setFilters] = useState<ProductFilterState>(
    EMPTY_PRODUCT_FILTERS,
  );
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImporting(true);
    setImportError(null);
    setImportNotice(null);
    try {
      const text = await file.text();
      const rows = parseCsv(text).map((row) => ({
        name: pick(row, ["name", "nama", "Nama", "Nama Produk"]),
        sku: pick(row, ["sku", "SKU"]) || undefined,
        barcode: pick(row, ["barcode", "Barcode"]) || undefined,
        categoryName: pick(row, ["categoryName", "category", "kategori", "Kategori"]) || undefined,
        costPrice: pick(row, ["costPrice", "harga_modal", "Harga Modal", "cost_price"]) || undefined,
        salePrice: pick(row, ["salePrice", "harga_jual", "Harga Jual", "sale_price", "price", "harga"]) || undefined,
        stockQuantity: pick(row, ["stockQuantity", "stock", "stok", "Stok", "stock_quantity"]) || undefined,
        description: pick(row, ["description", "deskripsi", "Deskripsi"]) || undefined,
        imageUrl: pick(row, ["imageUrl", "image_url", "gambar", "Gambar"]) || undefined,
      })).filter((row) => row.name);

      if (rows.length === 0) {
        throw new Error("File CSV kosong atau kolom nama tidak ditemukan.");
      }

      const response = await fetch("/api/backend/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ rows }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: { created?: number; updated?: number; failed?: number }; error?: { message?: string } }
        | null;
      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error?.message ?? "Gagal import produk.");
      }
      const d = payload.data;
      setImportNotice(`Import selesai: ${d?.created ?? 0} dibuat, ${d?.updated ?? 0} diperbarui, ${d?.failed ?? 0} gagal.`);
      refresh();
    } catch (reason) {
      setImportError(reason instanceof Error ? reason.message : "Gagal import produk.");
    } finally {
      setImporting(false);
    }
  }

  function downloadTemplate() {
    const header = "name,sku,barcode,categoryName,costPrice,salePrice,stockQuantity,description,imageUrl";
    const sample = "Contoh Produk,SKU-001,8991234567890,Minuman,10000,15000,100,Deskripsi produk,";
    const blob = new Blob([header + "\n" + sample + "\n"], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-import-produk.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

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
        <div className="flex items-center gap-2">
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleImport} />
          <Button variant="secondary" size="sm" onClick={downloadTemplate}>
            Template CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} disabled={importing}>
            <Upload className="h-4 w-4" />
            {importing ? "Mengimpor..." : "Import CSV"}
          </Button>
        </div>
      </div>

      {importNotice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {importNotice}
        </div>
      ) : null}
      {importError ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {importError}
        </div>
      ) : null}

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
