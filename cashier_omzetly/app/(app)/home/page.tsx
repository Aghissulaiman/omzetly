"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui";
import { apiGet, apiSend } from "@/lib/api/browser";
import { formatCurrency, formatNumber } from "@/lib/format";

type Product = {
  id: string;
  name: string;
  sku?: string | null;
  sale_price?: string | number;
  status?: string;
};

type Branch = { id: string; name: string; is_active?: boolean };

type CartItem = {
  productId: string;
  name: string;
  price: number;
  qty: number;
};

function newReceiptNumber() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `POS-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

export default function PosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState("");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const [pRes, bRes] = await Promise.allSettled([
        apiGet<Product[]>("/products?limit=100&sort=name&order=asc"),
        apiGet<Branch[]>("/branches?limit=100"),
      ]);
      if (!active) return;

      const errors: string[] = [];
      if (pRes.status === "fulfilled") {
        const p = (Array.isArray(pRes.value.data) ? pRes.value.data : []).filter((x) => x.status !== "inactive");
        setProducts(p);
      } else {
        errors.push(pRes.reason instanceof Error ? pRes.reason.message : "Gagal memuat produk.");
      }

      if (bRes.status === "fulfilled") {
        const b = Array.isArray(bRes.value.data) ? bRes.value.data : [];
        setBranches(b);
        if (b[0]?.id) setBranchId((cur) => cur || b[0].id);
      } else {
        errors.push(bRes.reason instanceof Error ? bRes.reason.message : "Gagal memuat cabang.");
      }

      if (errors.length) setError(errors.join(" "));
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => `${p.name} ${p.sku ?? ""}`.toLowerCase().includes(q));
  }, [products, search]);

  const total = useMemo(() => cart.reduce((s, i) => s + i.price * i.qty, 0), [cart]);
  const itemCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart]);
  const change = paymentMethod === "cash" && cashReceived ? Number(cashReceived) - total : 0;

  function addToCart(product: Product) {
    setSuccess(null);
    setError(null);
    setCart((cur) => {
      const found = cur.find((c) => c.productId === product.id);
      if (found) {
        return cur.map((c) => (c.productId === product.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...cur, { productId: product.id, name: product.name, price: Number(product.sale_price ?? 0), qty: 1 }];
    });
  }

  function updateQty(productId: string, qty: number) {
    setCart((cur) => {
      if (qty <= 0) return cur.filter((c) => c.productId !== productId);
      return cur.map((c) => (c.productId === productId ? { ...c, qty } : c));
    });
  }

  function clearCart() {
    setCart([]);
    setCashReceived("");
  }

  async function checkout() {
    setError(null);
    setSuccess(null);
    if (!branchId) { setError("Pilih cabang dulu."); return; }
    if (cart.length === 0) { setError("Keranjang masih kosong."); return; }
    if (paymentMethod === "cash" && cashReceived && Number(cashReceived) < total) {
      setError("Uang diterima kurang dari total.");
      return;
    }

    const receiptNumber = newReceiptNumber();
    const paidAmount = paymentMethod === "cash" && cashReceived ? Number(cashReceived) : total;

    setSaving(true);
    try {
      await apiSend("/sales", "POST", {
        branchId,
        receiptNumber,
        status: "completed",
        channel: "in_store",
        lines: cart.map((item) => ({
          productId: item.productId,
          quantity: item.qty,
          unitPrice: String(item.price),
        })),
        payments: [{ method: paymentMethod, amount: String(paidAmount >= total ? total : paidAmount), status: "settled" }],
      });
      setSuccess(`Transaksi berhasil disimpan (${receiptNumber}). Total ${formatCurrency(total)}.`);
      clearCart();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan transaksi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">POS</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Kasir</h1>
          <p className="mt-1 text-sm text-slate-600">Pilih produk, masukkan ke keranjang, lalu proses pembayaran.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-slate-600">Cabang</label>
          <select
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            disabled={loading}
          >
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            {!branches.length ? <option value="">(Tidak ada cabang)</option> : null}
          </select>
        </div>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      {success ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div> : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.9fr]">
        <Card className="min-w-0">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Produk</CardTitle>
              <span className="text-xs text-slate-500">{filtered.length} produk</span>
            </div>
            <Input
              placeholder="Cari nama / SKU produk..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-slate-500">Memuat produk...</p>
            ) : filtered.length === 0 ? (
              <p className="text-sm text-slate-500">Produk tidak ditemukan.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {filtered.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addToCart(product)}
                    className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-300 hover:bg-brand-50/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-slate-900 line-clamp-2">{product.name}</p>
                      {product.sku ? <Badge tone="neutral">{product.sku}</Badge> : null}
                    </div>
                    <p className="mt-3 text-lg font-bold text-brand-700">{formatCurrency(product.sale_price ?? 0)}</p>
                    <p className="mt-1 text-xs text-slate-500">Klik untuk tambah ke keranjang</p>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="h-fit xl:sticky xl:top-20">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Keranjang</CardTitle>
              <span className="text-xs text-slate-500">{formatNumber(itemCount)} item</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {cart.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                Keranjang kosong. Klik produk untuk menambah.
              </p>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => (
                  <div key={item.productId} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">{item.name}</p>
                        <p className="text-sm text-slate-500">{formatCurrency(item.price)}</p>
                      </div>
                      <button type="button" className="text-xs text-rose-600 hover:underline" onClick={() => updateQty(item.productId, 0)}>
                        Hapus
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="inline-flex items-center rounded-lg border border-slate-200">
                        <button type="button" className="px-3 py-1.5 text-slate-700 hover:bg-slate-50" onClick={() => updateQty(item.productId, item.qty - 1)}>-</button>
                        <span className="min-w-10 px-2 text-center text-sm font-medium">{item.qty}</span>
                        <button type="button" className="px-3 py-1.5 text-slate-700 hover:bg-slate-50" onClick={() => updateQty(item.productId, item.qty + 1)}>+</button>
                      </div>
                      <p className="font-semibold text-slate-900">{formatCurrency(item.price * item.qty)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3 border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Total</span>
                <span className="text-xl font-bold text-slate-900">{formatCurrency(total)}</span>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Metode bayar</label>
                <select
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="cash">Tunai</option>
                  <option value="e_wallet">E-Wallet / QRIS</option>
                  <option value="bank_transfer">Transfer bank</option>
                  <option value="card">Kartu (debit/kredit)</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>

              {paymentMethod === "cash" ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Uang diterima (opsional)</label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Contoh: 50000"
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                  />
                  {cashReceived ? (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">Kembalian</span>
                      <span className={change < 0 ? "font-semibold text-rose-600" : "font-semibold text-emerald-700"}>
                        {formatCurrency(Math.max(0, change))}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="flex gap-2 pt-1">
                <Button type="button" variant="secondary" className="flex-1" onClick={clearCart} disabled={saving || cart.length === 0}>
                  Reset
                </Button>
                <Button type="button" className="flex-1" onClick={() => void checkout()} disabled={saving || cart.length === 0 || !branchId}>
                  {saving ? "Memproses..." : "Bayar"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
