"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { apiGet } from "@/lib/api/browser";
import { formatDecimal } from "@/lib/format";

type BalanceRow = {
  id?: string;
  ingredient_id?: string;
  quantity_on_hand?: string | number;
  quantity?: string | number;
  updated_at?: string;
  ingredient?: { name?: string; sku?: string | null; symbol?: string; reorder_point?: string | number } | null;
};

export default function StockPage() {
  const [rows, setRows] = useState<BalanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<BalanceRow[]>("/inventory/balances?limit=100&sort=updated_at&order=desc");
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat stok.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Data</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Stok</h1>
          <p className="mt-2 text-sm text-slate-600">Saldo stok bahan/ingredient saat ini.</p>
        </div>
        <Button variant="secondary" onClick={() => void load()} disabled={loading}>Refresh</Button>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <Card>
        <CardHeader><CardTitle>Saldo stok</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Memuat...</p> : rows.length === 0 ? <p className="text-sm text-slate-500">Belum ada data stok.</p> : (
            <div className="overflow-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2 font-medium">Bahan</th>
                    <th className="px-3 py-2 font-medium">SKU</th>
                    <th className="px-3 py-2 font-medium text-right">Stok</th>
                    <th className="px-3 py-2 font-medium text-right">Reorder point</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, i) => {
                    const qty = Number(row.quantity_on_hand ?? row.quantity ?? 0);
                    const reorder = Number(row.ingredient?.reorder_point ?? 0);
                    const low = reorder > 0 && qty <= reorder;
                    return (
                      <tr key={row.id ?? row.ingredient_id ?? i} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2 font-medium text-slate-900">{row.ingredient?.name ?? row.ingredient_id ?? "-"}</td>
                        <td className="px-3 py-2 text-slate-600">{row.ingredient?.sku ?? "-"}</td>
                        <td className="px-3 py-2 text-right text-slate-900">{formatDecimal(qty)} {row.ingredient?.symbol ?? ""}</td>
                        <td className="px-3 py-2 text-right text-slate-600">{formatDecimal(reorder)} {row.ingredient?.symbol ?? ""}</td>
                        <td className="px-3 py-2">
                          {low ? <Badge tone="warning">Menipis</Badge> : <Badge tone="success">Aman</Badge>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
