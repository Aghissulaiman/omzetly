"use client";

import { useState } from "react";
import type { Route } from "next";
import { Barcode, Eye, ShoppingCart } from "lucide-react";
import { Badge, ButtonLink, Skeleton } from "@/components/ui";
import { BarcodeSvg } from "@/components/ui/barcode";
import { formatCurrency } from "@/lib/format";
import type { ProductAvailability, ProductView } from "../types";
import { productAvailabilityLabel } from "../types";

const toneByAvailability: Record<
  ProductAvailability,
  "success" | "warning" | "danger" | "neutral"
> = {
  available: "success",
  low: "warning",
  out: "danger",
  inactive: "neutral",
};

function ProductCard({ product }: { product: ProductView }) {
  const [showBarcode, setShowBarcode] = useState(false);
  const canSell =
    product.availability === "available" || product.availability === "low";
  const barcodeValue = (product.barcode || product.sku || product.id)
    .replace(/[^a-zA-Z0-9\-\.\/+% ]/g, "")
    .slice(0, 32) || product.id.slice(0, 12);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-brand-200 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
            <div className="text-center">
              <ShoppingCart className="mx-auto h-8 w-8 opacity-40" aria-hidden="true" />
              <p className="mt-2 text-[11px] font-medium">Belum ada gambar</p>
            </div>
          </div>
        )}
        <div className="absolute right-2 top-2">
          <Badge tone={toneByAvailability[product.availability]}>
            {productAvailabilityLabel[product.availability]}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="min-w-0">
          <h3 className="line-clamp-2 font-semibold leading-snug text-slate-900">
            {product.name}
          </h3>
          <p className="mt-1 truncate text-xs text-slate-500">
            {product.categoryName}
            {product.sku ? <span className="text-slate-400"> · </span> : null}
            {product.sku ? (
              <span className="font-mono text-[11px]">{product.sku}</span>
            ) : null}
          </p>
        </div>

        <p className="mt-3 text-lg font-bold text-slate-900">
          {formatCurrency(product.price)}
        </p>

        <p
          className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500"
          title={product.recipeSummary ?? product.stockHint ?? undefined}
        >
          {product.stockHint ?? "Ketersediaan bahan belum diatur"}
        </p>

        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowBarcode((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <Barcode className="h-3.5 w-3.5" />
            {showBarcode ? "Sembunyikan barcode" : "Lihat barcode"}
          </button>
          {showBarcode ? (
            <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
              <BarcodeSvg value={barcodeValue} height={52} />
              <p className="mt-1 break-all text-center text-[10px] text-slate-400">ID: {product.id}</p>
            </div>
          ) : null}
        </div>

        <div className="mt-auto space-y-2 pt-4">
          <ButtonLink
            href={`/products/${product.id}` as Route}
            size="sm"
            variant="secondary"
            className="w-full"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            Lihat detail
          </ButtonLink>
          {canSell ? (
            <ButtonLink
              href={{ pathname: "/home", query: { product: product.id } }}
              size="sm"
              className="w-full"
            >
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              Tambah ke keranjang
            </ButtonLink>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex h-9 w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-400"
            >
              {product.availability === "inactive"
                ? "Produk nonaktif"
                : "Bahan habis"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
export function ProductGrid({ products }: { products: ProductView[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

export function ProductGridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="w-full space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-7 w-1/3" />
          <Skeleton className="mt-3 h-3 w-2/3" />
          <Skeleton className="mt-4 h-9 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}
