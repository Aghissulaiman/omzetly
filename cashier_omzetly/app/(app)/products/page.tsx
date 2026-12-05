"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { apiGet } from "@/lib/api/browser";
import { formatCurrency } from "@/lib/format";

type Product = {
  id: string;
  name: string;
  sku?: string | null;
  sale_price?: string | number;
  status?: string;
  type?: string;
};

export default function ProductsPage() {
  const [rows, setRows] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  async function load(search = "") {
    setLoading(true);
    setError(null);
    try {
      const qs = search ? `&search=${encodeURIComponent(search)}` : "";
      const res = await apiGet<Product[]>(`/products?limit=100&sort=name&order=asc${qs}`);
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat produk.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Data</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Produk</h1>
        <p className="mt-2 text-sm text-slate-600">Daftar produk dan harga jual.</p>
      </div>

      <div className="flex gap-2">
        <input
          className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          placeholder="Cari produk..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void load(q); }}
        />
        <Button variant="secondary" onClick={() => void load(q)} disabled={loading}>Cari</Button>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <Card>
        <CardHeader><CardTitle>Daftar produk</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Memuat...</p> : rows.length === 0 ? <p className="text-sm text-slate-500">Tidak ada produk.</p> : (
            <div className="overflow-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2 font-medium">Nama</th>
                    <th className="px-3 py-2 font-medium">SKU</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium text-right">Harga jual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2 font-medium text-slate-900">{row.name}</td>
                      <td className="px-3 py-2 text-slate-600">{row.sku ?? "-"}</td>
                      <td className="px-3 py-2"><Badge tone={row.status === "active" ? "success" : "neutral"}>{row.status ?? "-"}</Badge></td>
                      <td className="px-3 py-2 text-right font-medium text-slate-900">{formatCurrency(row.sale_price ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
