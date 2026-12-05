"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, ButtonLink, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { apiGet } from "@/lib/api/browser";
import { channelLabel, formatCurrency, formatDateTime, statusLabel } from "@/lib/format";

type SaleRow = {
  id: string;
  sale_number?: string;
  channel?: string;
  status?: string;
  grand_total?: string | number;
  created_at?: string;
  notes?: string | null;
};

const statusTone = (status?: string) => {
  if (status === "completed") return "success" as const;
  if (status === "voided" || status === "refunded") return "danger" as const;
  return "neutral" as const;
};

export default function SalesPage() {
  const [rows, setRows] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<SaleRow[]>("/sales?limit=50&sort=created_at&order=desc");
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat penjualan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Penjualan</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Riwayat penjualan</h1>
          <p className="mt-2 text-sm text-slate-600">Daftar transaksi penjualan terbaru.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => void load()} disabled={loading}>Refresh</Button>
          <ButtonLink href={"/sales/new" as never}>Buat penjualan</ButtonLink>
        </div>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <Card>
        <CardHeader>
          <CardTitle>Transaksi</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat...</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada penjualan.</p>
          ) : (
            <div className="overflow-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2 font-medium">No. Penjualan</th>
                    <th className="px-3 py-2 font-medium">Waktu</th>
                    <th className="px-3 py-2 font-medium">Channel</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2 font-medium text-slate-900">{row.sale_number ?? row.id.slice(0, 8)}</td>
                      <td className="px-3 py-2 text-slate-600">{row.created_at ? formatDateTime(row.created_at) : "-"}</td>
                      <td className="px-3 py-2 text-slate-600">{channelLabel(row.channel ?? "-")}</td>
                      <td className="px-3 py-2"><Badge tone={statusTone(row.status)}>{statusLabel(row.status ?? "-")}</Badge></td>
                      <td className="px-3 py-2 text-right font-medium text-slate-900">{formatCurrency(row.grand_total ?? 0)}</td>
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
