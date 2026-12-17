"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowDownToLine, ArrowLeft, Barcode, Package, Pencil, ShoppingCart, Tag } from "lucide-react";
import { Badge, Button, ButtonLink, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { BarcodeSvg, barcodeSafeValue } from "@/components/ui/barcode";
import { apiGet } from "@/lib/api/browser";
import { formatCurrency } from "@/lib/format";

type ProductDetail = {
  id: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  category_id?: string | null;
  category_name?: string | null;
  description?: string | null;
  cost_price?: string | number | null;
  sale_price?: string | number | null;
  stock_quantity?: string | number | null;
  image_url?: string | null;
  is_active?: boolean | null;
  track_inventory?: boolean | null;
  ingredients?: Array<{
    ingredientId?: string;
    ingredientName?: string | null;
    ingredient_name?: string | null;
    unit?: string | null;
    quantity?: string | number | null;
    expectedYield?: string | number | null;
    validFrom?: string | null;
    validUntil?: string | null;
  }> | null;
  ingredients_summary?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type Category = { id: string; name?: string | null };

function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [productRes, categoriesRes] = await Promise.allSettled([
          apiGet<ProductDetail>(`/products/${id}`),
          apiGet<Category[]>(`/categories?limit=100&sort=name&order=asc`),
        ]);

        if (productRes.status === "rejected") throw productRes.reason;
        if (!active) return;
        setProduct(productRes.value.data ?? null);
        if (categoriesRes.status === "fulfilled") {
          setCategories(Array.isArray(categoriesRes.value.data) ? categoriesRes.value.data : []);
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Gagal memuat detail produk.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const categoryName = useMemo(() => {
    if (!product) return "—";
    const direct = (product.category_name ?? "").trim();
    if (direct) return direct;
    const found = categories.find((c) => c.id === product.category_id);
    return found?.name?.trim() || "Tanpa kategori";
  }, [product, categories]);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-5 w-32" />
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
          <div className="space-y-3">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link href="/products" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke produk
        </Link>
        <ErrorState title="Detail produk gagal dimuat" description={error} onRetry={() => window.location.reload()} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="space-y-4">
        <Link href="/products" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke produk
        </Link>
        <EmptyState icon={<Package className="h-6 w-6" />} title="Produk tidak ditemukan" description="Produk mungkin sudah dihapus atau ID tidak valid." />
      </div>
    );
  }

  const isActive = product.is_active !== false;
  const trackInventory = product.track_inventory !== false;
  const barcodeValue = (product.barcode || product.sku || product.id || "").replace(/[^a-zA-Z0-9\-\.\/+% ]/g, "").slice(0, 32) || product.id.slice(0, 12);
  const ingredients = Array.isArray(product.ingredients) ? product.ingredients : [];
  const barcodeSafe = barcodeSafeValue(barcodeValue);

  function downloadBarcode() {
    if (!barcodeSafe) {
      window.alert("Barcode tidak bisa diunduh: tidak ada data barcode/SKU yang valid.");
      return;
    }
    const svgEl = document.getElementById("product-barcode-svg") as SVGSVGElement | null;
    if (!svgEl) {
      window.alert("Barcode belum siap. Coba lagi sebentar.");
      return;
    }
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    let bbox = { x: 0, y: 0, width: 0, height: 0 };
    try {
      bbox = svgEl.getBBox();
    } catch {}
    const w = Number(clone.getAttribute("width")) || Math.ceil(bbox.width + 20) || 320;
    const h = Number(clone.getAttribute("height")) || Math.ceil(bbox.height + 18) || 120;
    const vb = clone.getAttribute("viewBox");
    if (!vb) clone.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const svgData = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svgData}`], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `barcode-${(product?.sku || product?.barcode || product?.id || "produk").replace(/[^a-zA-Z0-9_-]/g, "-")}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/products" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke produk
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={downloadBarcode} disabled={!barcodeSafe}>
            <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
            Unduh barcode
          </Button>
          <ButtonLink href={`/modules/products/${product.id}/edit`} variant="secondary" size="sm">
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit produk
          </ButtonLink>
          <ButtonLink href={{ pathname: "/home", query: { product: product.id } }} size="sm">
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            Tambah ke keranjang
          </ButtonLink>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="relative aspect-[4/3] w-full bg-slate-100">
            {product.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
                <div className="text-center">
                  <Package className="mx-auto h-10 w-10 opacity-40" />
                  <p className="mt-2 text-xs font-medium">Belum ada gambar</p>
                </div>
              </div>
            )}
            <div className="absolute right-2 top-2">
              <Badge tone={isActive ? "success" : "neutral"}>{isActive ? "Aktif" : "Nonaktif"}</Badge>
            </div>
          </div>

          <div className="border-t border-slate-100 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Barcode className="h-3.5 w-3.5" /> Barcode
            </p>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
              <BarcodeSvg id="product-barcode-svg" value={barcodeValue} height={56} />
            </div>
            <p className="mt-2 break-all text-[11px] text-slate-500">
              <span className="font-medium text-slate-600">SKU/Barcode:</span> {product.barcode || product.sku || "—"}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Detail Produk</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{product.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1"><Tag className="h-4 w-4 text-slate-400" />{categoryName}</span>
              <span className="text-slate-300">•</span>
              <span>{trackInventory ? "Stok dilacak" : "Stok tidak dilacak"}</span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Harga jual</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatCurrency(toNumber(product.sale_price))}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Harga modal</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">{formatCurrency(toNumber(product.cost_price))}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Stok (master)</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">{toNumber(product.stock_quantity)}</p>
              </div>
            </div>

            {product.description ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Deskripsi</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{product.description}</p>
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Resep / Bahan</h2>
            <p className="mt-1 text-xs text-slate-500">Komposisi bahan yang dipakai produk ini.</p>
            {ingredients.length > 0 ? (
              <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
                {ingredients.map((ing, idx) => (
                  <li key={`${ing.ingredientId ?? idx}`} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span className="text-slate-700">
                      {ing.ingredientName ?? ing.ingredient_name ?? ing.ingredientId ?? "Bahan"}
                    </span>
                    <span className="font-medium text-slate-900">
                      x{String(ing.quantity ?? 0)}{ing.unit ? ` ${ing.unit}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                {product.ingredients_summary && product.ingredients_summary !== "—"
                  ? product.ingredients_summary
                  : "Belum ada resep/bahan."}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Info lain</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div className="flex flex-wrap justify-between gap-3"><dt className="text-slate-500">ID Produk</dt><dd className="break-all font-mono text-[11px] text-slate-700">{product.id}</dd></div>
              <div className="flex flex-wrap justify-between gap-3"><dt className="text-slate-500">SKU</dt><dd className="text-slate-800">{product.sku || "—"}</dd></div>
              <div className="flex flex-wrap justify-between gap-3"><dt className="text-slate-500">Dibuat</dt><dd className="text-slate-800">{formatDate(product.created_at)}</dd></div>
              <div className="flex flex-wrap justify-between gap-3"><dt className="text-slate-500">Diperbarui</dt><dd className="text-slate-800">{formatDate(product.updated_at)}</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
