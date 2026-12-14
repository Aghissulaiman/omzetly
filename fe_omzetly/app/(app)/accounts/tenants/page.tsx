"use client";

import { useEffect, useMemo, useState } from "react";
import { Building2, Eye, RefreshCw, Search, X } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
} from "@/components/ui";
import { Banner, KpiCard, KpiGrid, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatDate, formatNumber } from "@/lib/format";

type AdminRole = "superadmin" | "admin" | "support" | "finance" | "viewer";

type TenantStatus = "active" | "suspended" | "closed";

type TenantRow = {
  id: string;
  name: string;
  owner: string;
  ownerEmail?: string;
  plan: string;
  status: TenantStatus;
  users: number;
  branches: number;
  createdAt: string;
};

type ApiTenantRow = {
  id: string;
  name: string;
  status: string;
  created_at: string;
  member_count: number;
  branch_count: number;
  owner_name: string | null;
  owner_email: string | null;
  plan_code: string | null;
  plan_name: string | null;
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
function canManageTenant(role: AdminRole) { return role === "superadmin" || role === "admin"; }

function statusBadge(status: TenantStatus) {
  if (status === "active") return <Badge tone="success">Aktif</Badge>;
  if (status === "closed") return <Badge tone="neutral">Ditutup</Badge>;
  return <Badge tone="danger">Suspend</Badge>;
}
function planBadge(plan: string) {
  if (plan === "—") return <Badge tone="neutral">—</Badge>;
  const value = plan.toLowerCase();
  if (value.includes("enterprise") || value.includes("pro")) return <Badge tone="success">{plan}</Badge>;
  if (value.includes("free")) return <Badge tone="neutral">{plan}</Badge>;
  return <Badge tone="info">{plan}</Badge>;
}

function planLabel(code: string | null, name: string | null): string {
  if (name?.trim()) return name.trim();
  if (!code) return "—";
  return code
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function statusFromApi(status: string): TenantStatus {
  if (status === "suspended" || status === "closed") return status;
  return "active";
}

function mapTenant(row: ApiTenantRow): TenantRow {
  return {
    id: row.id,
    name: row.name,
    owner: row.owner_name ?? "—",
    ownerEmail: row.owner_email ?? undefined,
    plan: planLabel(row.plan_code, row.plan_name),
    status: statusFromApi(row.status),
    users: row.member_count ?? 0,
    branches: row.branch_count ?? 0,
    createdAt: row.created_at,
  };
}

async function fetchTenants(): Promise<TenantRow[]> {
  const res = await fetch("/api/backend/platform/accounts/tenants?limit=100", { cache: "no-store", credentials: "include" });
  if (res.status === 401) { redirectToLogin(); throw new Error("Sesi berakhir."); }
  const payload = (await res.json().catch(() => null)) as { data?: ApiTenantRow[]; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal memuat tenant (${res.status})`);
  return Array.isArray(payload?.data) ? payload.data.map(mapTenant) : [];
}

export default function TenantsPage() {
  const [items, setItems] = useState<TenantRow[]>([]);
  const [role, setRole] = useState<AdminRole>("admin");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | TenantStatus>("all");
  const [plan, setPlan] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<TenantRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pageSize = 8;

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTenants();
      setItems(data);
    } catch (e) {
      setItems([]);
      setError(e instanceof Error ? e.message : "Gagal memuat tenant.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Muat data awal dari backend.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    let active = true;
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
    () => Array.from(new Set(items.map((t) => t.plan).filter((value) => value !== "—"))).sort((a, b) => a.localeCompare(b)),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((t) => {
      const matchQuery = !q || `${t.name} ${t.owner} ${t.ownerEmail ?? ""} ${t.plan}`.toLowerCase().includes(q);
      const matchStatus = status === "all" || t.status === status;
      const matchPlan = plan === "all" || t.plan === plan;
      return matchQuery && matchStatus && matchPlan;
    });
  }, [items, query, status, plan]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  function openDetail(t: TenantRow) { setSelected(t); setNotice(null); setError(null); }
  function patchLocal(id: string, patch: Partial<TenantRow>) {
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    setSelected((cur) => (cur && cur.id === id ? { ...cur, ...patch } : cur));
  }

  async function runAction(t: TenantRow, action: "suspend" | "activate") {
    if (!canManageTenant(role)) { setError("Aksi ini butuh role superadmin/admin."); return; }
    const nextStatus = action === "suspend" ? "suspended" : "active";
    const patch: Partial<TenantRow> = { status: action === "suspend" ? "suspended" : "active" };
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/backend/platform/accounts/tenants/${encodeURIComponent(t.id)}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok) throw new Error(payload?.error?.message ?? `Aksi gagal (${res.status})`);
      patchLocal(t.id, patch);
      setNotice(`Aksi ${action} pada tenant berhasil diterapkan.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Aksi gagal diterapkan.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Akun & akses"
        title="Tenant"
        description="Kelola tenant, status, paket, verifikasi, dan catatan admin."
        actions={
          <Button type="button" variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        }
      />

      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}

      <KpiGrid className="sm:grid-cols-3 xl:grid-cols-3">
        <KpiCard label="Total tenant" value={items.length} icon={<Building2 className="h-5 w-5" />} />
        <KpiCard
          label="Aktif"
          value={items.filter((t) => t.status === "active").length}
          icon={<Building2 className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          label="Suspend / ditutup"
          value={items.filter((t) => t.status !== "active").length}
          icon={<Building2 className="h-5 w-5" />}
          tone="amber"
        />
      </KpiGrid>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <CardTitle>Daftar tenant</CardTitle>
            <Badge tone="neutral">{filtered.length} tenant</Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Cari tenant, owner..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
            </div>
            <Select value={status} onChange={(e) => { setStatus(e.target.value as "all" | TenantStatus); setPage(1); }} aria-label="Filter status">
              <option value="all">Semua status</option>
              <option value="active">Aktif</option>
              <option value="suspended">Suspend</option>
              <option value="closed">Ditutup</option>
            </Select>
            <Select value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1); }} aria-label="Filter paket">
              <option value="all">Semua paket</option>
              {planOptions.map((value) => <option key={value} value={value}>{value}</option>)}
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {paged.length === 0 ? (
            <EmptyState icon={<Building2 className="h-6 w-6" />} title="Tenant tidak ditemukan" description="Coba ubah pencarian atau filter." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-3">Tenant</th>
                    <th className="py-3 pr-3">Owner</th>
                    <th className="py-3 pr-3">Paket</th>
                    <th className="py-3 pr-3">Status</th>
                    <th className="py-3 pr-3 text-right">User</th>
                    <th className="py-3 pr-3 text-right">Cabang</th>
                    <th className="py-3 pr-3">Dibuat</th>
                    <th className="py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 pr-3 font-medium text-slate-900">{t.name}</td>
                      <td className="py-3.5 pr-3 text-slate-600">{t.owner}</td>
                      <td className="py-3.5 pr-3">{planBadge(t.plan)}</td>
                      <td className="py-3.5 pr-3">{statusBadge(t.status)}</td>
                      <td className="py-3.5 pr-3 text-right text-slate-600">{formatNumber(t.users)}</td>
                      <td className="py-3.5 pr-3 text-right text-slate-600">{formatNumber(t.branches)}</td>
                      <td className="py-3.5 pr-3 text-slate-500">{formatDate(t.createdAt)}</td>
                      <td className="py-3.5 text-right">
                        <button type="button" onClick={() => openDetail(t)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                          <Eye className="h-3.5 w-3.5" /> Detail
                        </button>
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

      {selected ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" role="dialog" aria-modal="true" aria-label="Detail tenant">
          <div className="h-full w-full max-w-xl overflow-auto border-l border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">Detail tenant</p>
                <p className="mt-1 text-sm text-slate-500">{selected.name}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Tutup"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-5 px-5 py-4">
              <div className="flex flex-wrap gap-2">{statusBadge(selected.status)}{planBadge(selected.plan)}</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Owner</p><p className="mt-1 text-sm text-slate-900">{selected.owner}</p><p className="text-xs text-slate-500">{selected.ownerEmail || "-"}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Dibuat</p><p className="mt-1 text-sm text-slate-700">{formatDate(selected.createdAt)}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Jumlah user</p><p className="mt-1 text-sm text-slate-700">{formatNumber(selected.users)}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Jumlah cabang</p><p className="mt-1 text-sm text-slate-700">{formatNumber(selected.branches)}</p></div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Aksi admin</p>
                <p className="mt-1 text-xs text-slate-500">Aksi dibatasi RBAC UI (superadmin/admin). Backend tetap sumber otorisasi final.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" size="sm" disabled={!canManageTenant(role) || selected.status === "active"} onClick={() => void runAction(selected, "activate")}>Activate</Button>
                  <Button type="button" size="sm" variant="secondary" disabled={!canManageTenant(role) || selected.status === "suspended"} onClick={() => void runAction(selected, "suspend")}>Suspend</Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
