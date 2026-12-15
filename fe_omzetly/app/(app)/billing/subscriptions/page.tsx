"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, Input, Select } from "@/components/ui";
import { Banner, KpiCard, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatCurrency, formatDate } from "@/lib/format";
import { RefreshCw, Search } from "lucide-react";

type SubscriptionRow = {
  id: string;
  tenant_id: string;
  tenant_name: string;
  plan_id: string;
  plan_code: string;
  plan_name: string;
  price_monthly: number;
  status: string;
  started_at: string;
  current_period_end: string | null;
  canceled_at: string | null;
  price_amount: number | null;
  period_days: number | null;
  midtrans_order_id: string | null;
  midtrans_status: string | null;
};

function daysRemaining(end: string | null): number | null {
  if (!end) return null;
  const ms = new Date(end).getTime() - Date.now();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

function statusBadge(status: string) {
  const map: Record<string, { tone: "success" | "warning" | "danger" | "neutral"; label: string }> = {
    active: { tone: "success", label: "Aktif" },
    past_due: { tone: "danger", label: "Terlambat" },
    canceled: { tone: "neutral", label: "Dibatalkan" },
    expired: { tone: "neutral", label: "Kedaluwarsa" },
    pending: { tone: "warning", label: "Pending" },
    trialing: { tone: "warning", label: "Coba gratis" },
  };
  const info = map[status] ?? { tone: "neutral" as const, label: status };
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

export default function BillingSubscriptionsPage() {
  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (status !== "all") qs.set("status", status);
      if (search.trim()) qs.set("search", search.trim());
      const data = await api<SubscriptionRow[]>(`/api/backend/platform/billing/subscriptions?${qs.toString()}`);
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data langganan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.tenant_name, r.plan_name, r.plan_code, r.status].some((v) => (v ?? "").toLowerCase().includes(q)),
    );
  }, [rows, search]);

  const activeCount = rows.filter((r) => r.status === "active" || r.status === "trialing").length;
  const expiringSoon = rows.filter((r) => {
    const d = daysRemaining(r.current_period_end);
    return r.status === "active" && d !== null && d >= 0 && d <= 7;
  }).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Masa Aktif Langganan"
        description="Pantau masa aktif langganan setiap tenant/user, termasuk sisa hari dan tanggal berakhir."
        actions={
          <Button variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Muat ulang
          </Button>
        }
      />

      {error ? <Banner tone="danger">{error}</Banner> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label="Total Langganan" value={String(rows.length)} hint="Sesuai filter" />
        <KpiCard label="Aktif / Trial" value={String(activeCount)} hint="Langganan berjalan" />
        <KpiCard label="Segera Berakhir (<=7 hari)" value={String(expiringSoon)} hint="Perlu perhatian" />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <CardTitle>Daftar Langganan</CardTitle>
              <CardDescription>Per tenant/user. Gunakan filter untuk melihat status tertentu.</CardDescription>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input className="pl-9" placeholder="Cari tenant / paket..." value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44">
                <option value="all">Semua status</option>
                <option value="active">Aktif</option>
                <option value="trialing">Trial</option>
                <option value="pending">Pending</option>
                <option value="past_due">Terlambat</option>
                <option value="expired">Kedaluwarsa</option>
                <option value="canceled">Dibatalkan</option>
              </Select>
              <Button variant="secondary" onClick={() => void load()} disabled={loading}>Cari</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState title="Tidak ada data langganan" description="Belum ada langganan yang cocok dengan filter." />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-3 pr-4 font-medium">Tenant / User</th>
                    <th className="py-3 pr-4 font-medium">Paket</th>
                    <th className="py-3 pr-4 font-medium">Status</th>
                    <th className="py-3 pr-4 font-medium">Mulai</th>
                    <th className="py-3 pr-4 font-medium">Berakhir</th>
                    <th className="py-3 pr-4 font-medium">Sisa Masa Aktif</th>
                    <th className="py-3 pr-4 font-medium">Harga</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => {
                    const days = daysRemaining(r.current_period_end);
                    const tone = days === null ? "text-slate-500" : days < 0 ? "text-rose-600" : days <= 7 ? "text-amber-600" : "text-emerald-600";
                    const label = days === null ? "-" : days < 0 ? `Lewat ${Math.abs(days)} hari` : `${days} hari`;
                    return (
                      <tr
                        key={r.id}
                        className="cursor-pointer border-b border-slate-100 align-top hover:bg-slate-50"
                        onClick={() => { window.location.href = `/billing/subscriptions/${r.id}`; }}
                      >
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">{r.tenant_name}</div>
                          <div className="text-xs text-slate-500">{r.tenant_id}</div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">{r.plan_name}</div>
                          <div className="text-xs text-slate-500">{r.plan_code}</div>
                        </td>
                        <td className="py-3 pr-4">{statusBadge(r.status)}</td>
                        <td className="py-3 pr-4 text-slate-700">{formatDate(r.started_at)}</td>
                        <td className="py-3 pr-4 text-slate-700">{r.current_period_end ? formatDate(r.current_period_end) : "-"}</td>
                        <td className={`py-3 pr-4 font-medium ${tone}`}>{label}</td>
                        <td className="py-3 pr-4 text-slate-700">{formatCurrency(Number(r.price_amount ?? r.price_monthly ?? 0))}</td>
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
