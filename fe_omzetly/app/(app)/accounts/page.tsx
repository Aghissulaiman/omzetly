"use client";

import { useEffect, useMemo, useState } from "react";
import { Building2, Eye, RefreshCw, Search, ShieldCheck, UserCheck, Users, UserX, X } from "lucide-react";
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
  verified?: boolean;
  lastLogin?: string | null;
  joinedAt: string;
  phone?: string;
  plan: "Free" | "Basic" | "Pro";
  note?: string | null;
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

const SEED: AdminUser[] = [
  { id: "u1", name: "Rani Putri", email: "rani@kopisenja.id", business: "Kopi Senja", role: "owner", status: "active", verified: true, lastLogin: "2026-05-18", joinedAt: "2025-11-02", phone: "0812-3456-7001", plan: "Pro", note: "" },
  { id: "u2", name: "Dimas Arya", email: "dimas@laundrycepat.id", business: "Laundry Cepat", role: "owner", status: "active", verified: true, lastLogin: "2026-05-18", joinedAt: "2026-05-10", phone: "0812-3456-7002", plan: "Pro", note: "" },
  { id: "u3", name: "Sari Dewi", email: "sari@warungbusari.id", business: "Warung Bu Sari", role: "owner", status: "suspended", verified: false, lastLogin: "2026-05-10", joinedAt: "2025-12-15", phone: "0812-3456-7003", plan: "Basic", note: "Diminta suspend oleh owner." },
  { id: "u4", name: "Ahmad Fauzi", email: "ahmad@tokoberkah.id", business: "Toko Berkah", role: "owner", status: "active", verified: true, lastLogin: "2026-05-17", joinedAt: "2026-01-08", phone: "0812-3456-7004", plan: "Basic", note: "" },
  { id: "u5", name: "Nadia Lestari", email: "nadia@snackcorner.id", business: "Snack Corner", role: "owner", status: "pending", verified: false, lastLogin: "2026-05-14", joinedAt: "2026-03-21", phone: "0812-3456-7005", plan: "Free", note: "Menunggu verifikasi dokumen." },
  { id: "u6", name: "Bima Saputra", email: "bima@kopisenja.id", business: "Kopi Senja", role: "cashier", status: "active", verified: true, lastLogin: "2026-05-18", joinedAt: "2026-02-01", phone: "0812-3456-7006", plan: "Pro", note: "" },
  { id: "u7", name: "Lina Hartati", email: "lina@barberbros.id", business: "Barber Bros", role: "owner", status: "active", verified: false, lastLogin: "2026-05-16", joinedAt: "2026-04-04", phone: "0812-3456-7007", plan: "Free", note: "" },
  { id: "u8", name: "Rudi Hartono", email: "rudi@tokoberkah.id", business: "Toko Berkah", role: "admin", status: "active", verified: true, lastLogin: "2026-05-17", joinedAt: "2026-01-10", phone: "0812-3456-7008", plan: "Basic", note: "" },
];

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
function canNote(role: AdminRole) { return role === "superadmin" || role === "admin" || role === "support"; }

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

function planFromCode(code: string | null): AdminUser["plan"] {
  if (!code) return "Free";
  const value = code.toLowerCase();
  if (value.includes("advance") || value.includes("pro") || value.includes("enterprise")) return "Pro";
  if (value.includes("basic") || value.includes("umkm")) return "Basic";
  return "Free";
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
    verified: row.status === "active",
    lastLogin: row.last_login_at,
    joinedAt: row.created_at,
    plan: planFromCode(row.plan_code),
    note: null,
  };
}

async function fetchUsers(): Promise<AdminUser[] | null> {
  try {
    const res = await fetch("/api/backend/platform/accounts/users?limit=200", { cache: "no-store", credentials: "include" });
    if (res.status === 401) { redirectToLogin(); return null; }
    if (!res.ok) return null;
    const payload = (await res.json()) as { data?: ApiUserRow[] };
    return Array.isArray(payload.data) ? payload.data.map(mapUser) : null;
  } catch { return null; }
}

export default function AccountsPage() {
  const [items, setItems] = useState<AdminUser[]>(SEED);
  const [source, setSource] = useState<"demo" | "api">("demo");
  const [role, setRole] = useState<AdminRole>("admin");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | UserStatus>("all");
  const [plan, setPlan] = useState<"all" | "Free" | "Basic" | "Pro">("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const pageSize = 8;

  async function load() {
    setLoading(true);
    const data = await fetchUsers();
    if (data) { setItems(data); setSource("api"); }
    else { setItems(SEED); setSource("demo"); }
    setLoading(false);
  }

  useEffect(() => {
    void load();
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store", credentials: "include" });
        const data = (await res.json().catch(() => null)) as { user?: { role?: string } } | null;
        if (active && data?.user?.role) setRole(toAdminRole(data.user.role));
      } catch { /* fallback */ }
    })();
    return () => { active = false; };
  }, []);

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

  useEffect(() => { setPage(1); }, [query, status, plan]);

  function openDetail(user: AdminUser) {
    setSelected(user);
    setNoteDraft(user.note ?? "");
    setNotice(null);
  }

  function patchLocal(id: string, patch: Partial<AdminUser>) {
    setItems((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
    setSelected((cur) => (cur && cur.id === id ? { ...cur, ...patch } : cur));
  }

  async function runAction(user: AdminUser, action: "suspend" | "activate" | "verify") {
    if (!canManageAccount(role)) { setNotice("Aksi ini butuh role superadmin/admin."); return; }
    const nextStatus = action === "suspend" ? "disabled" : "active";
    const patch: Partial<AdminUser> = { status: action === "suspend" ? "suspended" : "active", verified: action === "verify" ? true : user.verified };
    setNotice(null);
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
      setNotice(e instanceof Error ? e.message : "Aksi gagal diterapkan.");
    }
  }

  async function saveNote() {
    if (!selected) return;
    if (!canNote(role)) { setNotice("Aksi catatan butuh role superadmin/admin/support."); return; }
    patchLocal(selected.id, { note: noteDraft });
    setNotice("Catatan disimpan di sesi ini. Backend belum menyediakan endpoint catatan admin.");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Akun & akses"
        title="User & bisnis"
        description="Kelola akun, verifikasi, status, dan catatan admin."
        actions={
          <Button type="button" variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        }
      />

      {source === "demo" ? (
        <Banner tone="warning">
          Data contoh karena backend belum bisa dihubungi. Aksi tulis tetap dicoba ke backend.
        </Banner>
      ) : null}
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
              <Input className="pl-9" placeholder="Cari nama, email, bisnis..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <Select value={status} onChange={(e) => setStatus(e.target.value as "all" | UserStatus)} aria-label="Filter status">
              <option value="all">Semua status</option>
              <option value="active">Aktif</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspend</option>
            </Select>
            <Select value={plan} onChange={(e) => setPlan(e.target.value as "all" | "Free" | "Basic" | "Pro")} aria-label="Filter paket">
              <option value="all">Semua paket</option>
              <option value="Free">Free</option>
              <option value="Basic">Basic</option>
              <option value="Pro">Pro</option>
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
              <div className="flex flex-wrap gap-2">{statusBadge(selected.status)}{roleBadge(selected.role)}<Badge tone="neutral">{selected.plan}</Badge>{selected.verified ? <Badge tone="success">Terverifikasi</Badge> : <Badge tone="warning">Belum verifikasi</Badge>}</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nama</p><p className="mt-1 text-sm text-slate-900">{selected.name}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bisnis</p><p className="mt-1 text-sm text-slate-900">{selected.business}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Telepon</p><p className="mt-1 text-sm text-slate-700">{selected.phone || "-"}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bergabung</p><p className="mt-1 text-sm text-slate-700">{formatDate(selected.joinedAt)}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Terakhir login</p><p className="mt-1 text-sm text-slate-700">{selected.lastLogin ? formatDate(selected.lastLogin) : "-"}</p></div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Aksi admin</p>
                <p className="mt-1 text-xs text-slate-500">Aksi dibatasi RBAC UI (superadmin/admin). Backend tetap sumber otorisasi final.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" size="sm" disabled={!canManageAccount(role) || selected.status === "active"} onClick={() => void runAction(selected, "activate")}>Activate</Button>
                  <Button type="button" size="sm" variant="secondary" disabled={!canManageAccount(role) || selected.status === "suspended"} onClick={() => void runAction(selected, "suspend")}>Suspend</Button>
                  <Button type="button" size="sm" variant="ghost" disabled={!canManageAccount(role) || !!selected.verified} onClick={() => void runAction(selected, "verify")}>
                    <ShieldCheck className="h-4 w-4" /> Verifikasi
                  </Button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-900" htmlFor="admin-note">Catatan admin</label>
                <textarea id="admin-note" className="min-h-[120px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-400" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="Tambahkan catatan internal..." />
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">{canNote(role) ? "Role support/admin bisa menyimpan catatan." : "Role Anda read-only."}</p>
                  <Button type="button" size="sm" disabled={!canNote(role)} onClick={() => void saveNote()}>Simpan catatan</Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
