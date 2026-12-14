"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, Input } from "@/components/ui";
import { Banner, KpiCard, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatCurrency, formatDate } from "@/lib/format";
import { RefreshCw, Search } from "lucide-react";

type OmzetRow = {
  tenant_id: string;
  tenant_name: string;
  tenant_status: string;
  owner_user_id: string | null;
  owner_name: string | null;
  owner_email: string | null;
  sales_count: number;
  total_omzet: number;
  omzet_month: number;
  omzet_today: number;
  last_sale_at: string | null;
};

function statusBadge(status: string) {
  const map: Record<string, { tone: "success" | "warning" | "danger" | "neutral"; label: string }> = {
    active: { tone: "success", label: "Aktif" },
    suspended: { tone: "danger", label: "Suspended" },
    inactive: { tone: "neutral", label: "Nonaktif" },
  };
  const info = map[status] ?? { tone: "neutral" as const, label: status || "-" };
  return <Badge tone={info.tone}>{info.label}</Badge>;
}

async function api<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include", cache: "no-store" });
  const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: { message?: string } } | null;
  if (res.status === 401) {
    redirectToLogin();
    throw new Error("Sesi sudah berakhir. Silakan masuk kembali.");
  }
  if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  return payload.data as T;
}

export default function BillingOmzetPage() {
  const [rows, setRows] = useState<OmzetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");

  async function load(q: string) {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (q.trim()) qs.set("search", q.trim());
      const data = await api<OmzetRow[]>(`/api/backend/platform/billing/tenant-omzet?${qs.toString()}`);
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data omzet.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(""); }, []);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.total += Number(r.total_omzet || 0);
        acc.month += Number(r.omzet_month || 0);
        acc.today += Number(r.omzet_today || 0);
        acc.sales += Number(r.sales_count || 0);
        return acc;
      },
      { total: 0, month: 0, today: 0, sales: 0 },
    );
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Omzet Pengguna"
        description="Pantau omzet (penjualan) setiap tenant/user. Termasuk omzet hari ini, bulan ini, dan total."
        actions={
          <Button variant="secondary" onClick={() => void load(query)} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Muat ulang
          </Button>
        }
      />

      {error ? <Banner tone="danger">{error}</Banner> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total Omzet (semua)" value={formatCurrency(totals.total)} hint={`${totals.sales} transaksi`} />
        <KpiCard label="Omzet Bulan Ini" value={formatCurrency(totals.month)} hint="Bulan berjalan" />
        <KpiCard label="Omzet Hari Ini" value={formatCurrency(totals.today)} hint="Hari ini" />
        <KpiCard label="Jumlah Tenant" value={String(rows.length)} hint="Sesuai filter" />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <CardTitle>Daftar Omzet per Tenant/User</CardTitle>
              <CardDescription>Diurutkan dari omzet terbesar.</CardDescription>
            </div>
            <div className="flex gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  className="pl-9"
                  placeholder="Cari tenant / nama / email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { setQuery(search); void load(search); } }}
                />
              </div>
              <Button variant="secondary" onClick={() => { setQuery(search); void load(search); }} disabled={loading}>Cari</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <EmptyState title="Tidak ada data" description="Belum ada tenant atau data omzet yang cocok." />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-3 pr-4 font-medium">Tenant / User</th>
                    <th className="py-3 pr-4 font-medium">Status</th>
                    <th className="py-3 pr-4 font-medium">Transaksi</th>
                    <th className="py-3 pr-4 font-medium">Omzet Hari Ini</th>
                    <th className="py-3 pr-4 font-medium">Omzet Bulan Ini</th>
                    <th className="py-3 pr-4 font-medium">Total Omzet</th>
                    <th className="py-3 pr-4 font-medium">Transaksi Terakhir</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.tenant_id} className="border-b border-slate-100 align-top">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">{r.tenant_name}</div>
                        <div className="text-xs text-slate-500">
                          {r.owner_name || r.owner_email ? `${r.owner_name ?? "-"}${r.owner_email ? ` • ${r.owner_email}` : ""}` : r.tenant_id}
                        </div>
                      </td>
                      <td className="py-3 pr-4">{statusBadge(r.tenant_status)}</td>
                      <td className="py-3 pr-4 text-slate-700">{Number(r.sales_count || 0).toLocaleString("id-ID")}</td>
                      <td className="py-3 pr-4 text-slate-700">{formatCurrency(Number(r.omzet_today || 0))}</td>
                      <td className="py-3 pr-4 text-slate-700">{formatCurrency(Number(r.omzet_month || 0))}</td>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{formatCurrency(Number(r.total_omzet || 0))}</td>
                      <td className="py-3 pr-4 text-slate-700">{r.last_sale_at ? formatDate(r.last_sale_at) : "-"}</td>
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
