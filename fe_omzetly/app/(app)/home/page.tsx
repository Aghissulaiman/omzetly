"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Building2,
  CreditCard,
  MessageSquareWarning,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { Banner, KpiCard, KpiGrid, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";

type Period = "7d" | "30d" | "month";

type GrowthPoint = { label: string; users: number; gmv: number };
type TenantRow = { name: string; owner: string; plan: string; status: "active" | "trial" | "suspended"; createdAt: string };
type TicketRow = { id: string; tenant: string; topic: string; priority: "high" | "medium" | "low"; age: string };

/** Bentuk data apa adanya dari backend platform. */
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
};
type TenantApiRow = {
  id: string;
  name: string;
  status: string;
  created_at: string;
  owner_name: string | null;
  plan_code: string | null;
  plan_name: string | null;
};
type TicketApiRow = {
  id: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
  tenant_name: string | null;
};
type TicketStatsPayload = { status: Record<string, number>; total: number };
type DailyPoint = { date: string; users: number; gmv: number };

type DashboardData = {
  stats: {
    totalUsers: number;
    totalUsersDelta: string;
    activeTenants: number;
    activeTenantsDelta: string;
    mrr: number;
    mrrDelta: string;
    openTickets: number;
    openTicketsDelta: string;
  };
  growth: GrowthPoint[];
  recentTenants: TenantRow[];
  openTickets: TicketRow[];
};

const PERIOD_LABELS: Record<Period, string> = {
  "7d": "7H",
  "30d": "30H",
  month: "Bulan Ini",
};

const DEMO: Record<Period, DashboardData> = {
  "7d": {
    stats: {
      totalUsers: 1284,
      totalUsersDelta: "+4.2% dari periode lalu",
      activeTenants: 312,
      activeTenantsDelta: "+18 tenant baru",
      mrr: 24500000,
      mrrDelta: "+8.1% bulan ini",
      openTickets: 14,
      openTicketsDelta: "5 perlu respons hari ini",
    },
    growth: [
      { label: "Sen", users: 12, gmv: 4200000 },
      { label: "Sel", users: 18, gmv: 5100000 },
      { label: "Rab", users: 15, gmv: 4800000 },
      { label: "Kam", users: 22, gmv: 7200000 },
      { label: "Jum", users: 27, gmv: 8300000 },
      { label: "Sab", users: 19, gmv: 6100000 },
      { label: "Min", users: 14, gmv: 3900000 },
    ],
    recentTenants: [
      { name: "Kopi Senja", owner: "Rani Putri", plan: "Pro", status: "active", createdAt: "2026-05-18" },
      { name: "Laundry Cepat", owner: "Dimas Arya", plan: "Basic", status: "trial", createdAt: "2026-05-17" },
      { name: "Toko Berkah", owner: "Ahmad Fauzi", plan: "Basic", status: "active", createdAt: "2026-05-16" },
      { name: "Snack Corner", owner: "Nadia L.", plan: "Pro", status: "active", createdAt: "2026-05-15" },
      { name: "Bengkel Jaya", owner: "Hendra S.", plan: "Free", status: "suspended", createdAt: "2026-05-14" },
    ],
    openTickets: [
      { id: "T-1042", tenant: "Kopi Senja", topic: "Gagal upgrade paket Pro", priority: "high", age: "12 menit" },
      { id: "T-1041", tenant: "Warung Bu Sari", topic: "Invoice belum lunas padahal sudah bayar", priority: "high", age: "1 jam" },
      { id: "T-1039", tenant: "Laundry Cepat", topic: "Butuh reset akses owner", priority: "medium", age: "3 jam" },
      { id: "T-1038", tenant: "Toko Berkah", topic: "Pertanyaan fitur laporan", priority: "low", age: "Kemarin" },
    ],
  },
  "30d": {
    stats: {
      totalUsers: 1284,
      totalUsersDelta: "+11.5% dari periode lalu",
      activeTenants: 312,
      activeTenantsDelta: "+41 tenant baru",
      mrr: 24500000,
      mrrDelta: "+8.1% bulan ini",
      openTickets: 14,
      openTicketsDelta: "5 perlu respons hari ini",
    },
    growth: [
      { label: "Mg 1", users: 84, gmv: 28500000 },
      { label: "Mg 2", users: 102, gmv: 34200000 },
      { label: "Mg 3", users: 96, gmv: 31800000 },
      { label: "Mg 4", users: 131, gmv: 45600000 },
    ],
    recentTenants: [
      { name: "Kopi Senja", owner: "Rani Putri", plan: "Pro", status: "active", createdAt: "2026-05-18" },
      { name: "Laundry Cepat", owner: "Dimas Arya", plan: "Basic", status: "trial", createdAt: "2026-05-17" },
      { name: "Toko Berkah", owner: "Ahmad Fauzi", plan: "Basic", status: "active", createdAt: "2026-05-16" },
      { name: "Snack Corner", owner: "Nadia L.", plan: "Pro", status: "active", createdAt: "2026-05-15" },
      { name: "Bengkel Jaya", owner: "Hendra S.", plan: "Free", status: "suspended", createdAt: "2026-05-14" },
    ],
    openTickets: [
      { id: "T-1042", tenant: "Kopi Senja", topic: "Gagal upgrade paket Pro", priority: "high", age: "12 menit" },
      { id: "T-1041", tenant: "Warung Bu Sari", topic: "Invoice belum lunas padahal sudah bayar", priority: "high", age: "1 jam" },
      { id: "T-1039", tenant: "Laundry Cepat", topic: "Butuh reset akses owner", priority: "medium", age: "3 jam" },
      { id: "T-1038", tenant: "Toko Berkah", topic: "Pertanyaan fitur laporan", priority: "low", age: "Kemarin" },
    ],
  },
  month: {
    stats: {
      totalUsers: 1284,
      totalUsersDelta: "+6.8% bulan ini",
      activeTenants: 312,
      activeTenantsDelta: "+24 tenant baru",
      mrr: 24500000,
      mrrDelta: "+8.1% bulan ini",
      openTickets: 14,
      openTicketsDelta: "5 perlu respons hari ini",
    },
    growth: [
      { label: "Minggu 1", users: 64, gmv: 18500000 },
      { label: "Minggu 2", users: 88, gmv: 24200000 },
      { label: "Minggu 3", users: 96, gmv: 31800000 },
      { label: "Minggu 4", users: 131, gmv: 45600000 },
    ],
    recentTenants: [
      { name: "Kopi Senja", owner: "Rani Putri", plan: "Pro", status: "active", createdAt: "2026-05-18" },
      { name: "Laundry Cepat", owner: "Dimas Arya", plan: "Basic", status: "trial", createdAt: "2026-05-17" },
      { name: "Toko Berkah", owner: "Ahmad Fauzi", plan: "Basic", status: "active", createdAt: "2026-05-16" },
      { name: "Snack Corner", owner: "Nadia L.", plan: "Pro", status: "active", createdAt: "2026-05-15" },
      { name: "Bengkel Jaya", owner: "Hendra S.", plan: "Free", status: "suspended", createdAt: "2026-05-14" },
    ],
    openTickets: [
      { id: "T-1042", tenant: "Kopi Senja", topic: "Gagal upgrade paket Pro", priority: "high", age: "12 menit" },
      { id: "T-1041", tenant: "Warung Bu Sari", topic: "Invoice belum lunas padahal sudah bayar", priority: "high", age: "1 jam" },
      { id: "T-1039", tenant: "Laundry Cepat", topic: "Butuh reset akses owner", priority: "medium", age: "3 jam" },
      { id: "T-1038", tenant: "Toko Berkah", topic: "Pertanyaan fitur laporan", priority: "low", age: "Kemarin" },
    ],
  },
};

function statusBadge(status: TenantRow["status"]) {
  if (status === "active") return <Badge tone="success">Aktif</Badge>;
  if (status === "trial") return <Badge tone="info">Trial</Badge>;
  return <Badge tone="danger">Suspend</Badge>;
}

function priorityBadge(priority: TicketRow["priority"]) {
  if (priority === "high") return <Badge tone="danger">Tinggi</Badge>;
  if (priority === "medium") return <Badge tone="warning">Sedang</Badge>;
  return <Badge tone="neutral">Rendah</Badge>;
}

function tenantStatus(status: string): TenantRow["status"] {
  if (status === "active") return "active";
  if (status === "suspended" || status === "closed") return "suspended";
  return "active";
}

function planName(code: string | null, name: string | null): string {
  if (name) return name;
  if (!code) return "—";
  const map: Record<string, string> = { lite: "Lite", advance: "Advance", free: "Free", umkm: "UMKM", pro: "Pro" };
  return map[code] ?? code;
}

function ticketPriority(priority: string): TicketRow["priority"] {
  if (priority === "urgent" || priority === "high") return "high";
  if (priority === "low") return "low";
  return "medium";
}

function ticketAge(createdAt: string): string {
  const diff = Date.now() - new Date(createdAt).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "-";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes || 1} menit`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam`;
  const days = Math.floor(hours / 24);
  return `${days} hari`;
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
      users: slice.reduce((sum, p) => sum + p.users, 0),
      gmv: slice.reduce((sum, p) => sum + p.gmv, 0),
    });
  }
  return out;
}

function buildDashboard(
  period: Period,
  overview: OverviewPayload,
  summary: BillingSummaryPayload | null,
  tenants: TenantApiRow[],
  tickets: TicketApiRow[],
  stats: TicketStatsPayload | null,
): DashboardData {
  const txByDate = new Map(overview.transactions.map((t) => [t.date, t.total]));
  const daily: DailyPoint[] = overview.growth.map((g) => ({
    date: g.date,
    users: g.new_users,
    gmv: txByDate.get(g.date) ?? 0,
  }));

  const growth =
    period === "7d"
      ? daily.slice(-7).map((p) => ({ label: dayLabel(p.date), users: p.users, gmv: p.gmv }))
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
    },
    growth,
    recentTenants: tenants.map((t) => ({
      name: t.name,
      owner: t.owner_name ?? "—",
      plan: planName(t.plan_code, t.plan_name),
      status: tenantStatus(t.status),
      createdAt: t.created_at,
    })),
    openTickets: tickets.map((t) => ({
      id: `TCK-${t.id.slice(0, 6).toUpperCase()}`,
      tenant: t.tenant_name ?? "—",
      topic: t.subject,
      priority: ticketPriority(t.priority),
      age: ticketAge(t.created_at),
    })),
  };
}

export default function AdminHomePage() {
  const [period, setPeriod] = useState<Period>("7d");
  const [data, setData] = useState<DashboardData>(DEMO["7d"]);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<"api" | "demo">("demo");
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
      if (!overviewRes.ok) {
        throw new Error(`Gagal memuat ringkasan platform (${overviewRes.status})`);
      }

      const overview = (await overviewRes.json()) as { data?: OverviewPayload };
      if (!overview.data) throw new Error("Respons ringkasan platform tidak valid.");

      const summary = billingRes.ok
        ? ((await billingRes.json()) as { data?: BillingSummaryPayload }).data ?? null
        : null;
      const tenants = tenantsRes.ok
        ? ((await tenantsRes.json()) as { data?: TenantApiRow[] }).data ?? []
        : [];
      const tickets = ticketsRes.ok
        ? ((await ticketsRes.json()) as { data?: TicketApiRow[] }).data ?? []
        : [];
      const stats = statsRes.ok
        ? ((await statsRes.json()) as { data?: TicketStatsPayload }).data ?? null
        : null;

      setData(buildDashboard(p, overview.data, summary, tenants, tickets, stats));
      setSource("api");
    } catch (e) {
      // Fallback demo agar halaman tetap berguna saat backend belum bisa dihubungi.
      setData(DEMO[p]);
      setSource("demo");
      setError(e instanceof Error ? e.message : "Gagal memuat data dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(period);
  }, [period, load]);

  const maxGmv = useMemo(() => Math.max(...data.growth.map((d) => d.gmv), 1), [data.growth]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview platform"
        title="Ringkasan admin"
        description="Pantau pertumbuhan pengguna, tenant, pendapatan, dan tiket."
        actions={
          <>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    period === p ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50"
                  }`}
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

      {source === "demo" ? (
        <Banner tone="warning">
          Data contoh karena backend belum bisa dihubungi{error ? ` (${error})` : "."}
        </Banner>
      ) : null}

      <KpiGrid>
        <KpiCard
          label="Total user"
          value={formatNumber(data.stats.totalUsers)}
          hint={data.stats.totalUsersDelta}
          icon={<Users className="h-5 w-5" />}
        />
        <KpiCard
          label="Tenant aktif"
          value={formatNumber(data.stats.activeTenants)}
          hint={data.stats.activeTenantsDelta}
          icon={<Building2 className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          label="MRR"
          value={formatCurrency(data.stats.mrr)}
          hint={data.stats.mrrDelta}
          icon={<CreditCard className="h-5 w-5" />}
          tone="violet"
        />
        <KpiCard
          label="Tiket terbuka"
          value={formatNumber(data.stats.openTickets)}
          hint={data.stats.openTicketsDelta}
          icon={<MessageSquareWarning className="h-5 w-5" />}
          tone="amber"
        />
      </KpiGrid>

      <div className="grid gap-5 xl:grid-cols-3">
        {/* Chart */}
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Pertumbuhan platform</CardTitle>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              <TrendingUp className="h-3.5 w-3.5" /> {PERIOD_LABELS[period]}
            </span>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.growth.map((point) => {
                const pct = Math.round((point.gmv / maxGmv) * 100);
                return (
                  <div key={point.label} className="grid grid-cols-[52px_1fr_120px] items-center gap-3 text-sm">
                    <span className="font-medium text-slate-600">{point.label}</span>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-right">
                      <span className="font-medium text-slate-900">{formatCurrency(point.gmv)}</span>
                      <span className="ml-2 text-xs text-slate-400">+{point.users}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Attention summary */}
        <Card>
          <CardHeader>
            <CardTitle>Perlu perhatian</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <a
              href="/tickets"
              className="block rounded-xl border border-amber-200 bg-amber-50 p-4 transition hover:border-amber-300"
            >
              <p className="text-2xl font-bold text-amber-900">{formatNumber(data.stats.openTickets)}</p>
              <p className="mt-1 text-sm font-medium text-amber-900">Tiket terbuka</p>
              <p className="mt-0.5 text-xs text-amber-700">Lihat antrean tiket</p>
            </a>
            <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
              <p className="text-lg font-bold text-brand-700">{formatCurrency(data.stats.mrr)}</p>
              <p className="mt-1 text-xs text-slate-500">Pendapatan berulang (MRR)</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-lg font-bold text-slate-900">{formatNumber(data.stats.activeTenants)}</p>
              <p className="mt-1 text-xs text-slate-500">Tenant aktif</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Recent tenants */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Tenant terbaru</CardTitle>
            <Badge tone="neutral">{formatNumber(data.recentTenants.length)}</Badge>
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
                  {data.recentTenants.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-6 text-center text-sm text-slate-500">
                        Belum ada tenant terdaftar.
                      </td>
                    </tr>
                  ) : (
                    data.recentTenants.map((t) => (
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

        {/* Open tickets */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Tiket butuh respons</CardTitle>
            <a href="/tickets" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700">
              Lihat semua <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.openTickets.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                Tidak ada tiket terbuka saat ini.
              </p>
            ) : (
              data.openTickets.map((ticket) => (
                <div key={ticket.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">{ticket.id}</span>
                      {priorityBadge(ticket.priority)}
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-slate-900">{ticket.topic}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{ticket.tenant} · {ticket.age}</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
