"use client";

import Link from "next/link";
import type { Route } from "next";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Building2,
  CreditCard,
  DollarSign,
  MessageSquareWarning,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { Banner, KpiCard, KpiGrid, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";

type Period = "7d" | "30d" | "month";
type GrowthPoint = { label: string; users: number; gmv: number; tx: number };
type TenantRow = { name: string; owner: string; plan: string; status: "active" | "suspended" | "closed"; createdAt: string };
type TicketRow = { id: string; tenant: string; topic: string; priority: "urgent" | "high" | "medium" | "low"; age: string };

type OverviewPayload = {
  totals: {
    users: number;
    active_tenants: number;
    suspended_tenants: number;
    new_users_30d: number;
    dau: number;
    mau: number;
    gmv: number;
    transactions: number;
    paid_revenue: number;
  };
  growth: Array<{ date: string; new_users: number; active_users: number }>;
  transactions: Array<{ date: string; total: number; transactions: number }>;
  topTenants: Array<{ id: string; name: string; status: string; gmv: number; transactions: number }>;
};
type BillingSummaryPayload = {
  mrr: number;
  activeSubscriptions: number;
  trialingSubscriptions: number;
  pastDueSubscriptions: number;
  paidRevenue?: number;
  outstanding?: number;
};
type TenantApiRow = { id: string; name: string; status: string; created_at: string; owner_name: string | null; plan_code: string | null; plan_name: string | null };
type TicketApiRow = { id: string; subject: string; status: string; priority: string; created_at: string; tenant_name: string | null };
type TicketStatsPayload = { status: Record<string, number>; total: number };
type DailyPoint = { date: string; users: number; gmv: number; tx: number };

type DashboardData = {
  stats: {
    totalUsers: number; totalUsersDelta: string;
    activeTenants: number; activeTenantsDelta: string;
    mrr: number; mrrDelta: string;
    openTickets: number; openTicketsDelta: string;
    dau: number; mau: number;
    gmv: number; transactions: number;
    paidRevenue: number; outstanding: number;
    suspendedTenants: number;
  };
  growth: GrowthPoint[];
  recentTenants: TenantRow[];
  openTickets: TicketRow[];
  topTenants: Array<{ id: string; name: string; status: string; gmv: number; transactions: number }>;
};

const PERIOD_LABELS: Record<Period, string> = { "7d": "7 Hari", "30d": "30 Hari", month: "Bulan Ini" };

function emptyDashboard(): DashboardData {
  return {
    stats: { totalUsers: 0, totalUsersDelta: "Belum ada data", activeTenants: 0, activeTenantsDelta: "Belum ada data", mrr: 0, mrrDelta: "Belum ada data", openTickets: 0, openTicketsDelta: "Belum ada data", dau: 0, mau: 0, gmv: 0, transactions: 0, paidRevenue: 0, outstanding: 0, suspendedTenants: 0 },
    growth: [], recentTenants: [], openTickets: [], topTenants: [],
  };
}

function statusBadge(status: TenantRow["status"]) {
  if (status === "active") return <Badge tone="success">Aktif</Badge>;
  if (status === "closed") return <Badge tone="neutral">Ditutup</Badge>;
  return <Badge tone="danger">Suspend</Badge>;
}
function priorityBadge(priority: TicketRow["priority"]) {
  if (priority === "urgent" || priority === "high") return <Badge tone="danger">{priority === "urgent" ? "Mendesak" : "Tinggi"}</Badge>;
  if (priority === "medium") return <Badge tone="warning">Sedang</Badge>;
  return <Badge tone="neutral">Rendah</Badge>;
}
function tenantStatus(status: string): TenantRow["status"] {
  if (status === "suspended" || status === "closed") return status;
  return "active";
}
function planName(code: string | null, name: string | null): string {
  if (name) return name;
  if (!code) return "—";
  const map: Record<string, string> = { free: "Free", pro: "Pro", enterprise: "Enterprise" };
  return map[code] ?? code;
}
function ticketPriority(priority: string): TicketRow["priority"] {
  if (priority === "urgent" || priority === "high" || priority === "low") return priority;
  return "medium";
}
function ticketAge(createdAt: string): string {
  const diff = Date.now() - new Date(createdAt).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "-";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes || 1} menit`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam`;
  return `${Math.floor(hours / 24)} hari`;
}
function dayLabel(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return `${d.getDate()}/${d.getMonth() + 1}`;
}
function chunkPoints(points: DailyPoint[], buckets: number): GrowthPoint[] {
  if (!points.length) return [];
  const size = Math.max(1, Math.ceil(points.length / buckets));
  const out: GrowthPoint[] = [];
  for (let i = 0; i < points.length; i += size) {
    const slice = points.slice(i, i + size);
    const first = slice[0]!;
    const last = slice[slice.length - 1]!;
    out.push({
      label: first.date === last.date ? dayLabel(first.date) : `${dayLabel(first.date)}–${dayLabel(last.date)}`,
      users: slice.reduce((s, p) => s + p.users, 0),
      gmv: slice.reduce((s, p) => s + p.gmv, 0),
      tx: slice.reduce((s, p) => s + p.tx, 0),
    });
  }
  return out;
}

function buildDashboard(period: Period, overview: OverviewPayload, summary: BillingSummaryPayload | null, tenants: TenantApiRow[], tickets: TicketApiRow[], stats: TicketStatsPayload | null): DashboardData {
  const txByDate = new Map(overview.transactions.map((t) => [t.date, { total: t.total, tx: t.transactions }]));
  const daily: DailyPoint[] = overview.growth.map((g) => ({
    date: g.date,
    users: g.new_users,
    gmv: txByDate.get(g.date)?.total ?? 0,
    tx: txByDate.get(g.date)?.tx ?? 0,
  }));
  const growth = period === "7d"
    ? daily.slice(-7).map((p) => ({ label: dayLabel(p.date), users: p.users, gmv: p.gmv, tx: p.tx }))
    : chunkPoints(daily, period === "30d" ? 6 : 5);

  const totals = overview.totals;
  return {
    stats: {
      totalUsers: totals.users,
      totalUsersDelta: `+${formatNumber(totals.new_users_30d)} dalam 30 hari`,
      activeTenants: totals.active_tenants,
      activeTenantsDelta: `${formatNumber(totals.suspended_tenants)} tenant suspend`,
      mrr: summary?.mrr ?? 0,
      mrrDelta: `${formatNumber(summary?.activeSubscriptions ?? 0)} langganan aktif`,
      openTickets: stats?.status.open ?? tickets.length,
      openTicketsDelta: `${formatNumber(stats?.status.in_progress ?? 0)} sedang diproses`,
      dau: totals.dau, mau: totals.mau,
      gmv: totals.gmv, transactions: totals.transactions,
      paidRevenue: summary?.paidRevenue ?? totals.paid_revenue ?? 0,
      outstanding: summary?.outstanding ?? 0,
      suspendedTenants: totals.suspended_tenants,
    },
    growth,
    recentTenants: tenants.map((t) => ({ name: t.name, owner: t.owner_name ?? "—", plan: planName(t.plan_code, t.plan_name), status: tenantStatus(t.status), createdAt: t.created_at })),
    openTickets: tickets.map((t) => ({ id: `TCK-${t.id.slice(0, 6).toUpperCase()}`, tenant: t.tenant_name ?? "—", topic: t.subject, priority: ticketPriority(t.priority), age: ticketAge(t.created_at) })),
    topTenants: overview.topTenants ?? [],
  };
}

function RevenueChart({ points }: { points: GrowthPoint[] }) {
  if (!points.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">Belum ada data pertumbuhan pada periode ini.</p>;
  }
  const w = 720;
  const h = 260;
  const pad = { t: 16, r: 16, b: 32, l: 52 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const maxY = Math.max(...points.map((p) => p.gmv), 1);
  const maxTx = Math.max(...points.map((p) => p.tx), 1);
  const x = (i: number) => pad.l + (i * innerW) / Math.max(points.length - 1, 1);
  const y = (v: number) => pad.t + innerH - (v / maxY) * innerH;
  const yTx = (v: number) => pad.t + innerH - (v / maxTx) * innerH;
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(p.gmv).toFixed(1)}`).join(" ");
  const area = `${line} L ${x(points.length - 1).toFixed(1)} ${(pad.t + innerH).toFixed(1)} L ${x(0).toFixed(1)} ${(pad.t + innerH).toFixed(1)} Z`;
  const txLine = points.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${yTx(p.tx).toFixed(1)}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxY * t));

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="min-w-[560px] w-full">
        {ticks.map((t) => {
          const yy = y(t);
          return (
            <g key={t}>
              <line x1={pad.l} x2={w - pad.r} y1={yy} y2={yy} stroke="#e2e8f0" strokeDasharray="4 4" />
              <text x={pad.l - 8} y={yy + 4} textAnchor="end" fontSize="10" fill="#64748b">
                {t >= 1000000 ? `${(t / 1000000).toFixed(1)}jt` : t >= 1000 ? `${(t / 1000).toFixed(0)}rb` : t}
              </text>
            </g>
          );
        })}
        {points.map((p, i) => {
          const barW = Math.max(10, (innerW / Math.max(points.length, 1)) * 0.35);
          return (
            <g key={`b-${p.label}-${i}`}>
              <rect x={x(i) - barW / 2} y={y(p.gmv)} width={barW} height={Math.max(0, pad.t + innerH - y(p.gmv))} rx="4" fill="#bfdbfe" />
            </g>
          );
        })}
        <path d={area} fill="url(#gmvFill)" opacity="0.35" />
        <path d={line} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d={txLine} fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={`p-${p.label}-${i}`}>
            <circle cx={x(i)} cy={y(p.gmv)} r="3" fill="#2563eb" />
            <text x={x(i)} y={h - 8} textAnchor="middle" fontSize="10" fill="#64748b">{p.label}</text>
          </g>
        ))}
        <defs>
          <linearGradient id="gmvFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" />GMV / Omzet (garis)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-200" />GMV (batang)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-amber-500 inline-block" />Jumlah transaksi (garis putus)</span>
      </div>
    </div>
  );
}

export default function AdminHomePage() {
  const [period, setPeriod] = useState<Period>("7d");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setError(null);
    try {
      const [overviewRes, billingRes, tenantsRes, ticketsRes, statsRes] = await Promise.all([
        fetch("/api/backend/platform/overview", { cache: "no-store", credentials: "include" }),
        fetch("/api/backend/platform/billing/summary", { cache: "no-store", credentials: "include" }),
        fetch("/api/backend/platform/accounts/tenants?limit=6", { cache: "no-store", credentials: "include" }),
        fetch("/api/backend/platform/tickets?status=open&limit=5", { cache: "no-store", credentials: "include" }),
        fetch("/api/backend/platform/tickets/stats", { cache: "no-store", credentials: "include" }),
      ]);
      if (overviewRes.status === 401) {
        redirectToLogin();
        return;
      }
      if (!overviewRes.ok) throw new Error(`Gagal memuat ringkasan platform (${overviewRes.status})`);

      const overview = (await overviewRes.json()) as { data?: OverviewPayload };
      if (!overview.data) throw new Error("Respons ringkasan platform tidak valid.");

      const summary = billingRes.ok ? ((await billingRes.json()) as { data?: BillingSummaryPayload }).data ?? null : null;
      const tenants = tenantsRes.ok ? ((await tenantsRes.json()) as { data?: TenantApiRow[] }).data ?? [] : [];
      const tickets = ticketsRes.ok ? ((await ticketsRes.json()) as { data?: TicketApiRow[] }).data ?? [] : [];
      const stats = statsRes.ok ? ((await statsRes.json()) as { data?: TicketStatsPayload }).data ?? null : null;

      setData(buildDashboard(p, overview.data, summary, tenants, tickets, stats));
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : "Gagal memuat data dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(period); }, [period, load]);

  const dashboard = data ?? emptyDashboard();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview platform"
        title="Dashboard"
        description="Pantau pertumbuhan pengguna, tenant, omzet, langganan, dan tiket dalam satu tampilan."
        actions={
          <>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${period === p ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}
                >
                  {PERIOD_LABELS[p]}
                </button>
              ))}
            </div>
            <Button type="button" variant="secondary" onClick={() => void load(period)} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </>
        }
      />

      {loading && !data ? <Banner tone="info">Memuat data platform…</Banner> : null}
      {error ? <Banner tone="danger">Gagal memuat data platform: {error}</Banner> : null}

      <KpiGrid>
        <KpiCard label="Total user" value={formatNumber(dashboard.stats.totalUsers)} hint={dashboard.stats.totalUsersDelta} icon={<Users className="h-5 w-5" />} />
        <KpiCard label="Tenant aktif" value={formatNumber(dashboard.stats.activeTenants)} hint={dashboard.stats.activeTenantsDelta} icon={<Building2 className="h-5 w-5" />} tone="emerald" />
        <KpiCard label="MRR" value={formatCurrency(dashboard.stats.mrr)} hint={dashboard.stats.mrrDelta} icon={<CreditCard className="h-5 w-5" />} tone="violet" />
        <KpiCard label="Tiket terbuka" value={formatNumber(dashboard.stats.openTickets)} hint={dashboard.stats.openTicketsDelta} icon={<MessageSquareWarning className="h-5 w-5" />} tone="amber" />
      </KpiGrid>

      <KpiGrid>
        <KpiCard label="DAU / MAU" value={`${formatNumber(dashboard.stats.dau)} / ${formatNumber(dashboard.stats.mau)}`} hint="Pengguna aktif harian / bulanan" icon={<Activity className="h-5 w-5" />} tone="sky" />
        <KpiCard label="GMV (total omzet transaksi)" value={formatCurrency(dashboard.stats.gmv)} hint={`${formatNumber(dashboard.stats.transactions)} transaksi selesai`} icon={<ShoppingCart className="h-5 w-5" />} tone="emerald" />
        <KpiCard label="Pendapatan langganan (paid)" value={formatCurrency(dashboard.stats.paidRevenue)} hint={dashboard.stats.outstanding > 0 ? `Outstanding ${formatCurrency(dashboard.stats.outstanding)}` : "Tidak ada outstanding"} icon={<DollarSign className="h-5 w-5" />} tone="violet" />
        <KpiCard label="Tenant suspend" value={formatNumber(dashboard.stats.suspendedTenants)} hint="Perlu peninjauan" icon={<Building2 className="h-5 w-5" />} tone="rose" />
      </KpiGrid>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Grafik omzet & transaksi</CardTitle>
              <p className="mt-1 text-xs text-slate-500">Periode: {PERIOD_LABELS[period]}</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              <TrendingUp className="h-3.5 w-3.5" /> {PERIOD_LABELS[period]}
            </span>
          </CardHeader>
          <CardContent>
            <RevenueChart points={dashboard.growth} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Perlu perhatian</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link href={"/tickets" as Route} className="block rounded-xl border border-amber-200 bg-amber-50 p-4 transition hover:border-amber-300">
              <p className="text-2xl font-bold text-amber-900">{formatNumber(dashboard.stats.openTickets)}</p>
              <p className="mt-1 text-sm font-medium text-amber-900">Tiket terbuka</p>
              <p className="mt-0.5 text-xs text-amber-700">Lihat antrean tiket</p>
            </Link>
            <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
              <p className="text-lg font-bold text-violet-900">{formatCurrency(dashboard.stats.mrr)}</p>
              <p className="mt-1 text-xs text-violet-700">Pendapatan berulang (MRR)</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-lg font-bold text-emerald-900">{formatCurrency(dashboard.stats.gmv)}</p>
              <p className="mt-1 text-xs text-emerald-700">Total GMV (transaksi selesai)</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-lg font-bold text-slate-900">{formatNumber(dashboard.stats.activeTenants)}</p>
              <p className="mt-1 text-xs text-slate-500">Tenant aktif</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Tenant terbaru</CardTitle>
            <Badge tone="neutral">{formatNumber(dashboard.recentTenants.length)}</Badge>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-2.5 font-medium">Tenant</th>
                    <th className="px-4 py-2.5 font-medium">Paket</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 font-medium text-right">Daftar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard.recentTenants.length === 0 ? (
                    <tr><td colSpan={4} className="px-5 py-6 text-center text-sm text-slate-500">Belum ada tenant terdaftar.</td></tr>
                  ) : (
                    dashboard.recentTenants.map((t) => (
                      <tr key={`${t.name}-${t.createdAt}`} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <p className="font-medium text-slate-900">{t.name}</p>
                          <p className="text-xs text-slate-500">{t.owner}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{t.plan}</td>
                        <td className="px-4 py-3">{statusBadge(t.status)}</td>
                        <td className="px-5 py-3 text-right text-slate-500">{formatDate(t.createdAt)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Tiket butuh respon</CardTitle>
            <Link href={"/tickets" as Route} className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-600 hover:bg-slate-100">
              Lihat semua <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-2.5 font-medium">Tiket</th>
                    <th className="px-4 py-2.5 font-medium">Topik</th>
                    <th className="px-4 py-2.5 font-medium">Prioritas</th>
                    <th className="px-5 py-2.5 font-medium text-right">Umur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard.openTickets.length === 0 ? (
                    <tr><td colSpan={4} className="px-5 py-6 text-center text-sm text-slate-500">Tidak ada tiket terbuka.</td></tr>
                  ) : (
                    dashboard.openTickets.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <p className="font-medium text-slate-900">{t.id}</p>
                          <p className="text-xs text-slate-500">{t.tenant}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{t.topic}</td>
                        <td className="px-4 py-3">{priorityBadge(t.priority)}</td>
                        <td className="px-5 py-3 text-right text-slate-500">{t.age}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Top tenant berdasarkan GMV</CardTitle>
            <p className="mt-1 text-xs text-slate-500">Tenant dengan omzet transaksi tertinggi.</p>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-2.5 font-medium">Tenant</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Transaksi</th>
                  <th className="px-5 py-2.5 font-medium text-right">GMV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dashboard.topTenants.length === 0 ? (
                  <tr><td colSpan={4} className="px-5 py-6 text-center text-sm text-slate-500">Belum ada data tenant.</td></tr>
                ) : (
                  dashboard.topTenants.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 font-medium text-slate-900">{t.name}</td>
                      <td className="px-4 py-3">{statusBadge(tenantStatus(t.status))}</td>
                      <td className="px-4 py-3 text-slate-700">{formatNumber(t.transactions)}</td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900">{formatCurrency(t.gmv)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
