"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, RefreshCw, Search, UserCheck, Users, UserX, X } from "lucide-react";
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
import { formatDate } from "@/lib/format";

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
function canManageAccount(role: AdminRole) { return role === "superadmin" || role === "admin"; }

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

export default function AccountsPage() {
  const [items, setItems] = useState<AdminUser[]>([]);
  const [role, setRole] = useState<AdminRole>("admin");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | UserStatus>("all");
  const [plan, setPlan] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pageSize = 8;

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

  function openDetail(user: AdminUser) {
    setSelected(user);
    setNotice(null);
    setError(null);
  }

  function patchLocal(id: string, patch: Partial<AdminUser>) {
    setItems((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
    setSelected((cur) => (cur && cur.id === id ? { ...cur, ...patch } : cur));
  }

  async function runAction(user: AdminUser, action: "suspend" | "activate") {
    if (!canManageAccount(role)) { setError("Aksi ini butuh role superadmin/admin."); return; }
    const nextStatus = action === "suspend" ? "disabled" : "active";
    const patch: Partial<AdminUser> = { status: action === "suspend" ? "suspended" : "active" };
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/backend/platform/accounts/users/${encodeURIComponent(user.id)}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok) throw new Error(payload?.error?.message ?? `Aksi gagal (${res.status})`);
      patchLocal(user.id, patch);
      setNotice(`Aksi ${action} berhasil diterapkan.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Aksi gagal diterapkan.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Akun & akses"
        title="User & bisnis"
        description="Kelola akun, verifikasi, status, dan catatan admin."
        actions={
          <Button type="button" variant="secondary" onClick={refresh} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        }
      />

      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}

      <KpiGrid className="sm:grid-cols-3 xl:grid-cols-3">
        <KpiCard label="Total user" value={items.length} icon={<Users className="h-5 w-5" />} />
        <KpiCard
          label="Aktif"
          value={items.filter((u) => u.status === "active").length}
          icon={<UserCheck className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          label="Suspend / pending"
          value={items.filter((u) => u.status !== "active").length}
          icon={<UserX className="h-5 w-5" />}
          tone="rose"
        />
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
                    <tr key={u.id} className="hover:bg-slate-50/60">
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
                        <button type="button" onClick={() => openDetail(u)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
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
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" role="dialog" aria-modal="true" aria-label="Detail akun">
          <div className="h-full w-full max-w-xl overflow-auto border-l border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">Detail akun</p>
                <p className="mt-1 text-sm text-slate-500">{selected.email}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Tutup">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-5 px-5 py-4">
              <div className="flex flex-wrap gap-2">{statusBadge(selected.status)}{roleBadge(selected.role)}<Badge tone="neutral">{selected.plan}</Badge></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nama</p><p className="mt-1 text-sm text-slate-900">{selected.name}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bisnis</p><p className="mt-1 text-sm text-slate-900">{selected.business}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bergabung</p><p className="mt-1 text-sm text-slate-700">{formatDate(selected.joinedAt)}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Terakhir login</p><p className="mt-1 text-sm text-slate-700">{selected.lastLogin ? formatDate(selected.lastLogin) : "-"}</p></div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Aksi admin</p>
                <p className="mt-1 text-xs text-slate-500">Aksi dibatasi RBAC UI (superadmin/admin). Backend tetap sumber otorisasi final.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" size="sm" disabled={!canManageAccount(role) || selected.status === "active"} onClick={() => void runAction(selected, "activate")}>Activate</Button>
                  <Button type="button" size="sm" variant="secondary" disabled={!canManageAccount(role) || selected.status === "suspended"} onClick={() => void runAction(selected, "suspend")}>Suspend</Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
