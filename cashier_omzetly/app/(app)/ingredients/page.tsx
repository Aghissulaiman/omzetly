"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { apiGet } from "@/lib/api/browser";
import { formatDecimal } from "@/lib/format";

type Ingredient = {
  id: string;
  name: string;
  sku?: string | null;
  status?: string;
  reorder_point?: string | number;
  base_unit_id?: string;
  unit_name?: string;
  unit_symbol?: string;
};

export default function IngredientsPage() {
  const [rows, setRows] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  async function load(search = "") {
    setLoading(true);
    setError(null);
    try {
      const qs = search ? `&search=${encodeURIComponent(search)}` : "";
      const res = await apiGet<Ingredient[]>(`/ingredients?limit=100&sort=name&order=asc${qs}`);
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat bahan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Data</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Bahan</h1>
        <p className="mt-2 text-sm text-slate-600">Daftar bahan/ingredient yang digunakan.</p>
      </div>

      <div className="flex gap-2">
        <input
          className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          placeholder="Cari bahan..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void load(q); }}
        />
        <Button variant="secondary" onClick={() => void load(q)} disabled={loading}>Cari</Button>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <Card>
        <CardHeader><CardTitle>Daftar bahan</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Memuat...</p> : rows.length === 0 ? <p className="text-sm text-slate-500">Tidak ada bahan.</p> : (
            <div className="overflow-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2 font-medium">Nama</th>
                    <th className="px-3 py-2 font-medium">SKU</th>
                    <th className="px-3 py-2 font-medium text-right">Reorder point</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2 font-medium text-slate-900">{row.name}</td>
                      <td className="px-3 py-2 text-slate-600">{row.sku ?? "-"}</td>
                      <td className="px-3 py-2 text-right text-slate-600">{formatDecimal(row.reorder_point ?? 0)}</td>
                      <td className="px-3 py-2"><Badge tone={row.status === "active" ? "success" : "neutral"}>{row.status ?? "-"}</Badge></td>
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
