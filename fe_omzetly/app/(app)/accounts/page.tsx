"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Eye, RefreshCw, Search, UserCheck, Users, UserX } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
} from "@/components/ui";
import { Banner, KpiCard, KpiGrid, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatCurrency, formatDate } from "@/lib/format";

type AdminRole = "superadmin" | "admin" | "support" | "finance" | "viewer";
type UserStatus = "active" | "suspended" | "pending";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  business: string;
  role: string;
  status: UserStatus;
  lastLogin?: string | null;
  joinedAt: string;
  plan: string;
};

type ApiUserRow = {
  id: string;
  email: string;
  display_name: string | null;
  status: string;
  last_login_at: string | null;
  created_at: string;
  memberships: Array<{ tenantId: string; tenantName: string; role: string; status: string }> | null;
  plan_code: string | null;
  is_platform_admin: boolean;
};

function toAdminRole(value?: string | null): AdminRole {
  const v = (value ?? "").toLowerCase();
  if (v === "superadmin" || v === "super_admin" || v === "platform_admin") return "superadmin";
  if (v === "admin" || v === "owner") return "admin";
  if (v === "support" || v === "cs") return "support";
  if (v === "finance" || v === "billing") return "finance";
  if (v === "viewer" || v === "auditor") return "viewer";
  return "admin";
}
function roleBadge(role: string) {
  if (role === "owner") return <Badge tone="info">Owner</Badge>;
  if (role === "admin") return <Badge tone="info">Admin</Badge>;
  if (role === "cashier") return <Badge tone="neutral">Kasir</Badge>;
  if (role === "platform_admin" || role === "superadmin") return <Badge tone="info">Platform</Badge>;
  return <Badge tone="neutral">{role}</Badge>;
}
function statusBadge(status: UserStatus) {
  if (status === "active") return <Badge tone="success">Aktif</Badge>;
  if (status === "pending") return <Badge tone="warning">Pending</Badge>;
  return <Badge tone="danger">Suspend</Badge>;
}

function planFromCode(code: string | null): string {
  if (!code) return "—";
  return code
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function statusFromApi(status: string): UserStatus {
  if (status === "active") return "active";
  if (status === "invited") return "pending";
  return "suspended";
}

function mapUser(row: ApiUserRow): AdminUser {
  const memberships = row.memberships ?? [];
  const primary = memberships.find((m) => m.status === "active") ?? memberships[0];
  return {
    id: row.id,
    name: row.display_name || row.email,
    email: row.email,
    business: primary?.tenantName ?? (row.is_platform_admin ? "Omzetly Platform" : "—"),
    role: row.is_platform_admin ? "platform_admin" : primary?.role ?? "—",
    status: statusFromApi(row.status),
    lastLogin: row.last_login_at,
    joinedAt: row.created_at,
    plan: planFromCode(row.plan_code),
  };
}

async function fetchUsers(): Promise<AdminUser[]> {
  const res = await fetch("/api/backend/platform/accounts/users?limit=100", { cache: "no-store", credentials: "include" });
  if (res.status === 401) { redirectToLogin(); throw new Error("Sesi berakhir."); }
  const payload = (await res.json().catch(() => null)) as { data?: ApiUserRow[]; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal memuat user (${res.status})`);
  return Array.isArray(payload?.data) ? payload.data.map(mapUser) : [];
}

type SubRow = {
  id: string; tenant_id: string; tenant_name: string; plan_id: string; plan_code: string; plan_name: string;
  price_monthly: number; status: string; started_at: string; current_period_end: string | null; canceled_at: string | null;
  price_amount: number | null; period_days: number | null;
};
type OmzetRow = { tenant_id: string; tenant_name: string; tenant_status: string; owner_name: string | null; owner_email: string | null; sales_count: number; total_omzet: number; omzet_month: number; omzet_today: number; last_sale_at: string | null; };

function daysRemaining(end: string | null): number | null {
  if (!end) return null;
  return Math.ceil((new Date(end).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}
function subStatusBadge(status: string) {
  const map: Record<string, { tone: "success" | "warning" | "danger" | "neutral"; label: string }> = {
    active: { tone: "success", label: "Aktif" }, past_due: { tone: "danger", label: "Terlambat" },
    canceled: { tone: "neutral", label: "Dibatalkan" }, expired: { tone: "neutral", label: "Kedaluwarsa" },
    pending: { tone: "warning", label: "Pending" }, trialing: { tone: "warning", label: "Coba gratis" },
  };
  const info = map[status] ?? { tone: "neutral" as const, label: status };
  return <Badge tone={info.tone}>{info.label}</Badge>;
}
function tenantStatusBadge(status: string) {
  const map: Record<string, { tone: "success" | "warning" | "danger" | "neutral"; label: string }> = {
    active: { tone: "success", label: "Aktif" }, suspended: { tone: "danger", label: "Suspended" }, inactive: { tone: "neutral", label: "Nonaktif" },
  };
  const info = map[status] ?? { tone: "neutral" as const, label: status || "-" };
  return <Badge tone={info.tone}>{info.label}</Badge>;
}

export default function AccountsPage() {
  const [tab, setTab] = useState<"users" | "subscriptions" | "omzet">("users");
  const [items, setItems] = useState<AdminUser[]>([]);
  const [role, setRole] = useState<AdminRole>("admin");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | UserStatus>("all");
  const [plan, setPlan] = useState("all");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pageSize = 8;

  // subscriptions tab
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);
  const [subsError, setSubsError] = useState<string | null>(null);
  const [subsSearch, setSubsSearch] = useState("");
  const [subsStatus, setSubsStatus] = useState("all");
  // omzet tab
  const [omzetRows, setOmzetRows] = useState<OmzetRow[]>([]);
  const [omzetLoading, setOmzetLoading] = useState(false);
  const [omzetError, setOmzetError] = useState<string | null>(null);
  const [omzetSearch, setOmzetSearch] = useState("");

  async function load() {
    try {
      const data = await fetchUsers();
      setItems(data);
      setError(null);
    } catch (e) {
      setItems([]);
      setError(e instanceof Error ? e.message : "Gagal memuat user.");
    } finally {
      setLoading(false);
    }
  }

  function refresh() {
    setLoading(true);
    void load();
  }

  async function loadSubs() {
    setSubsLoading(true); setSubsError(null);
    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (subsStatus !== "all") qs.set("status", subsStatus);
      if (subsSearch.trim()) qs.set("search", subsSearch.trim());
      const res = await fetch(`/api/backend/platform/billing/subscriptions?${qs.toString()}`, { credentials: "include", cache: "no-store" });
      const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: SubRow[]; error?: { message?: string } } | null;
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
      setSubs(Array.isArray(payload.data) ? payload.data : []);
    } catch (e) { setSubsError(e instanceof Error ? e.message : "Gagal memuat langganan."); }
    finally { setSubsLoading(false); }
  }

  async function loadOmzet(q = omzetSearch) {
    setOmzetLoading(true); setOmzetError(null);
    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (q.trim()) qs.set("search", q.trim());
      const res = await fetch(`/api/backend/platform/billing/tenant-omzet?${qs.toString()}`, { credentials: "include", cache: "no-store" });
      const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: OmzetRow[]; error?: { message?: string } } | null;
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
      setOmzetRows(Array.isArray(payload.data) ? payload.data : []);
    } catch (e) { setOmzetError(e instanceof Error ? e.message : "Gagal memuat omzet."); }
    finally { setOmzetLoading(false); }
  }

  useEffect(() => { if (tab === "subscriptions") void loadSubs(); }, [tab, subsStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab === "omzet" && omzetRows.length === 0) void loadOmzet(""); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let active = true;
    fetchUsers()
      .then((data) => {
        if (!active) return;
        setItems(data);
        setError(null);
      })
      .catch((e) => {
        if (!active) return;
        setItems([]);
        setError(e instanceof Error ? e.message : "Gagal memuat user.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    void (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store", credentials: "include" });
        const data = (await res.json().catch(() => null)) as { user?: { role?: string; platformRole?: string } } | null;
        const sessionRole = data?.user?.platformRole ?? data?.user?.role;
        if (active && sessionRole) setRole(toAdminRole(sessionRole));
      } catch { /* fallback */ }
    })();
    return () => { active = false; };
  }, []);

  const planOptions = useMemo(
    () => Array.from(new Set(items.map((user) => user.plan).filter((value) => value !== "—"))).sort((a, b) => a.localeCompare(b)),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((user) => {
      const matchQuery = !q || `${user.name} ${user.email} ${user.business} ${user.role}`.toLowerCase().includes(q);
      const matchStatus = status === "all" || user.status === status;
      const matchPlan = plan === "all" || user.plan === plan;
      return matchQuery && matchStatus && matchPlan;
    });
  }, [items, query, status, plan]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const filteredSubs = useMemo(() => {
    const q = subsSearch.trim().toLowerCase();
    if (!q) return subs;
    return subs.filter((r) => [r.tenant_name, r.plan_name, r.plan_code, r.status].some((v) => (v ?? "").toLowerCase().includes(q)));
  }, [subs, subsSearch]);
  const omzetTotals = useMemo(() => omzetRows.reduce((a, r) => { a.total += Number(r.total_omzet||0); a.month += Number(r.omzet_month||0); a.today += Number(r.omzet_today||0); a.sales += Number(r.sales_count||0); return a; }, {total:0,month:0,today:0,sales:0}), [omzetRows]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Akun & akses"
        title="Akun"
        description="Kelola pengguna, masa aktif langganan, dan omzet dalam satu halaman."
        actions={
          tab === "users" ? (
            <Button type="button" variant="secondary" onClick={refresh} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          ) : tab === "subscriptions" ? (
            <Button type="button" variant="secondary" onClick={() => void loadSubs()} disabled={subsLoading}>
              <RefreshCw className={`h-4 w-4 ${subsLoading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={() => void loadOmzet(omzetSearch)} disabled={omzetLoading}>
              <RefreshCw className={`h-4 w-4 ${omzetLoading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          )
        }
      />

      <div className="flex flex-wrap gap-2">
        {([
          { id: "users", label: "Pengguna" },
          { id: "subscriptions", label: "Masa Aktif Langganan" },
          { id: "omzet", label: "Omzet Pengguna" },
        ] as const).map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === t.id ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {subsError && tab === "subscriptions" ? <Banner tone="danger">{subsError}</Banner> : null}
      {omzetError && tab === "omzet" ? <Banner tone="danger">{omzetError}</Banner> : null}

      {tab === "users" ? (
        <>
          <KpiGrid className="sm:grid-cols-3 xl:grid-cols-3">
            <KpiCard label="Total user" value={items.length} icon={<Users className="h-5 w-5" />} />
            <KpiCard label="Aktif" value={items.filter((u) => u.status === "active").length} icon={<UserCheck className="h-5 w-5" />} tone="emerald" />
            <KpiCard label="Suspend / pending" value={items.filter((u) => u.status !== "active").length} icon={<UserX className="h-5 w-5" />} tone="rose" />
          </KpiGrid>

          <Card>
            <CardHeader className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <CardTitle>Daftar akun</CardTitle>
                <Badge tone="neutral">{filtered.length} user</Badge>
              </div>
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input className="pl-9" placeholder="Cari nama, email, bisnis..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
                </div>
                <Select value={status} onChange={(e) => { setStatus(e.target.value as "all" | UserStatus); setPage(1); }} aria-label="Filter status">
                  <option value="all">Semua status</option>
                  <option value="active">Aktif</option>
                  <option value="pending">Pending</option>
                  <option value="suspended">Suspend</option>
                </Select>
                <Select value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1); }} aria-label="Filter paket">
                  <option value="all">Semua paket</option>
                  {planOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {paged.length === 0 ? (
                <EmptyState icon={<Users className="h-6 w-6" />} title="Tidak ada user" description="Coba ubah pencarian atau filter." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                        <th className="py-3 pr-3">User</th>
                        <th className="py-3 pr-3">Bisnis</th>
                        <th className="py-3 pr-3">Paket</th>
                        <th className="py-3 pr-3">Role</th>
                        <th className="py-3 pr-3">Status</th>
                        <th className="py-3 pr-3">Terakhir login</th>
                        <th className="py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paged.map((u) => (
                        <tr key={u.id} className="cursor-pointer hover:bg-slate-50/60" onClick={() => { window.location.href = `/accounts/${u.id}`; }}>
                          <td className="py-3.5 pr-3">
                            <p className="font-medium text-slate-900">{u.name}</p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td className="py-3.5 pr-3 text-slate-600">{u.business}</td>
                          <td className="py-3.5 pr-3"><Badge tone="neutral">{u.plan}</Badge></td>
                          <td className="py-3.5 pr-3">{roleBadge(u.role)}</td>
                          <td className="py-3.5 pr-3">{statusBadge(u.status)}</td>
                          <td className="py-3.5 pr-3 text-slate-500">{u.lastLogin ? formatDate(u.lastLogin) : "-"}</td>
                          <td className="py-3.5 text-right">
                            <Link href={`/accounts/${u.id}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                              <Eye className="h-3.5 w-3.5" /> Detail
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-5 flex items-center justify-between gap-3 text-sm">
                <p className="text-slate-500">Halaman {safePage} dari {totalPages}</p>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" size="sm" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Sebelumnya</Button>
                  <Button type="button" variant="secondary" size="sm" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Berikutnya</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}

      {tab === "subscriptions" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Total Langganan" value={String(subs.length)} hint="Sesuai filter" />
            <KpiCard label="Aktif / Trial" value={String(subs.filter((r) => r.status === "active" || r.status === "trialing").length)} hint="Langganan berjalan" />
            <KpiCard label="Segera Berakhir (<=7 hari)" value={String(subs.filter((r) => { const d = daysRemaining(r.current_period_end); return r.status === "active" && d !== null && d >= 0 && d <= 7; }).length)} hint="Perlu perhatian" />
          </div>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div><CardTitle>Masa Aktif Langganan</CardTitle><CardDescription>Klik baris untuk lihat detail / nonaktifkan langganan.</CardDescription></div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input className="pl-9" placeholder="Cari tenant / paket..." value={subsSearch} onChange={(e) => setSubsSearch(e.target.value)} />
                  </div>
                  <Select value={subsStatus} onChange={(e) => setSubsStatus(e.target.value)} className="sm:w-44">
                    <option value="all">Semua status</option>
                    <option value="active">Aktif</option><option value="trialing">Trial</option><option value="pending">Pending</option>
                    <option value="past_due">Terlambat</option><option value="expired">Kedaluwarsa</option><option value="canceled">Dibatalkan</option>
                  </Select>
                  <Button variant="secondary" onClick={() => void loadSubs()} disabled={subsLoading}>Cari</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {subsLoading ? <p className="text-sm text-slate-500">Memuat...</p> : filteredSubs.length === 0 ? (
                <EmptyState title="Tidak ada data langganan" description="Belum ada langganan yang cocok dengan filter." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-3 pr-4 font-medium">Tenant / User</th><th className="py-3 pr-4 font-medium">Paket</th><th className="py-3 pr-4 font-medium">Status</th>
                      <th className="py-3 pr-4 font-medium">Mulai</th><th className="py-3 pr-4 font-medium">Berakhir</th><th className="py-3 pr-4 font-medium">Sisa</th><th className="py-3 pr-4 font-medium">Harga</th>
                    </tr></thead>
                    <tbody>
                      {filteredSubs.map((r) => {
                        const days = daysRemaining(r.current_period_end);
                        const tone = days === null ? "text-slate-500" : days < 0 ? "text-rose-600" : days <= 7 ? "text-amber-600" : "text-emerald-600";
                        const label = days === null ? "-" : days < 0 ? `Lewat ${Math.abs(days)} hari` : `${days} hari`;
                        return (
                          <tr key={r.id} className="cursor-pointer border-b border-slate-100 align-top hover:bg-slate-50" onClick={() => { window.location.href = `/billing/subscriptions/${r.id}`; }}>
                            <td className="py-3 pr-4"><div className="font-medium text-slate-900">{r.tenant_name}</div><div className="text-xs text-slate-500">{r.tenant_id}</div></td>
                            <td className="py-3 pr-4"><div className="font-medium text-slate-900">{r.plan_name}</div><div className="text-xs text-slate-500">{r.plan_code}</div></td>
                            <td className="py-3 pr-4">{subStatusBadge(r.status)}</td>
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
        </>
      ) : null}

      {tab === "omzet" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Total Omzet (semua)" value={formatCurrency(omzetTotals.total)} hint={`${omzetTotals.sales} transaksi`} />
            <KpiCard label="Omzet Bulan Ini" value={formatCurrency(omzetTotals.month)} hint="Bulan berjalan" />
            <KpiCard label="Omzet Hari Ini" value={formatCurrency(omzetTotals.today)} hint="Hari ini" />
            <KpiCard label="Jumlah Tenant" value={String(omzetRows.length)} hint="Sesuai filter" />
          </div>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div><CardTitle>Omzet Pengguna</CardTitle><CardDescription>Omzet tiap tenant/user (urut terbesar).</CardDescription></div>
                <div className="flex gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input className="pl-9" placeholder="Cari tenant / nama / email..." value={omzetSearch} onChange={(e) => setOmzetSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void loadOmzet(omzetSearch); }} />
                  </div>
                  <Button variant="secondary" onClick={() => void loadOmzet(omzetSearch)} disabled={omzetLoading}>Cari</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {omzetLoading ? <p className="text-sm text-slate-500">Memuat...</p> : omzetRows.length === 0 ? (
                <EmptyState title="Tidak ada data omzet" description="Belum ada data penjualan." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-3 pr-4 font-medium">Tenant / User</th><th className="py-3 pr-4 font-medium">Status</th><th className="py-3 pr-4 font-medium">Omzet Hari Ini</th>
                      <th className="py-3 pr-4 font-medium">Omzet Bulan Ini</th><th className="py-3 pr-4 font-medium">Total Omzet</th><th className="py-3 pr-4 font-medium">Transaksi</th><th className="py-3 pr-4 font-medium">Terakhir</th>
                    </tr></thead>
                    <tbody>
                      {omzetRows.map((r) => (
                        <tr key={r.tenant_id} className="border-b border-slate-100 align-top">
                          <td className="py-3 pr-4"><div className="font-medium text-slate-900">{r.tenant_name}</div><div className="text-xs text-slate-500">{r.owner_name || r.owner_email || r.tenant_id}</div></td>
                          <td className="py-3 pr-4">{tenantStatusBadge(r.tenant_status)}</td>
                          <td className="py-3 pr-4 text-slate-700">{formatCurrency(Number(r.omzet_today || 0))}</td>
                          <td className="py-3 pr-4 text-slate-700">{formatCurrency(Number(r.omzet_month || 0))}</td>
                          <td className="py-3 pr-4 font-medium text-slate-900">{formatCurrency(Number(r.total_omzet || 0))}</td>
                          <td className="py-3 pr-4 text-slate-700">{Number(r.sales_count || 0)}</td>
                          <td className="py-3 pr-4 text-slate-700">{r.last_sale_at ? formatDate(r.last_sale_at) : "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}

    </div>
  );
}
