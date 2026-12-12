"use client";

import { useEffect, useMemo, useState } from "react";
import { Building2, Eye, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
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

type TenantRow = {
  id: string;
  name: string;
  owner: string;
  ownerEmail?: string;
  plan: "Free" | "Basic" | "Pro";
  status: "active" | "trial" | "suspended";
  verified?: boolean;
  users: number;
  branches: number;
  createdAt: string;
  note?: string | null;
};

type ApiTenantRow = {
  id: string;
  name: string;
  status: string;
  created_at: string;
  member_count: number;
  owner_name: string | null;
  owner_email: string | null;
  plan_code: string | null;
  plan_name: string | null;
};

const SEED: TenantRow[] = [
  { id: "t1", name: "Kopi Senja", owner: "Rani Putri", ownerEmail: "rani@kopisenja.id", plan: "Pro", status: "active", verified: true, users: 5, branches: 2, createdAt: "2025-11-02", note: "" },
  { id: "t2", name: "Warung Bu Sari", owner: "Sari Dewi", ownerEmail: "sari@warungbusari.id", plan: "Basic", status: "active", verified: true, users: 2, branches: 1, createdAt: "2025-12-15", note: "" },
  { id: "t3", name: "Laundry Cepat", owner: "Dimas Arya", ownerEmail: "dimas@laundrycepat.id", plan: "Pro", status: "trial", verified: false, users: 3, branches: 1, createdAt: "2026-05-10", note: "Trial berakhir minggu ini." },
  { id: "t4", name: "Toko Berkah", owner: "Ahmad Fauzi", ownerEmail: "ahmad@tokoberkah.id", plan: "Basic", status: "active", verified: true, users: 2, branches: 1, createdAt: "2026-01-08", note: "" },
  { id: "t5", name: "Snack Corner", owner: "Nadia Lestari", ownerEmail: "nadia@snackcorner.id", plan: "Free", status: "suspended", verified: false, users: 1, branches: 1, createdAt: "2026-03-21", note: "Suspend karena pelanggaran." },
  { id: "t6", name: "Barber Bros", owner: "Fikri Ramadhan", ownerEmail: "fikri@barberbros.id", plan: "Basic", status: "active", verified: true, users: 4, branches: 2, createdAt: "2026-04-04", note: "" },
  { id: "t7", name: "Dapoer Rasa", owner: "Maya Sari", ownerEmail: "maya@dapoerrasa.id", plan: "Free", status: "trial", verified: false, users: 1, branches: 1, createdAt: "2026-05-20", note: "" },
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
function canManageTenant(role: AdminRole) { return role === "superadmin" || role === "admin"; }
function canNote(role: AdminRole) { return role === "superadmin" || role === "admin" || role === "support"; }

function statusBadge(status: TenantRow["status"]) {
  if (status === "active") return <Badge tone="success">Aktif</Badge>;
  if (status === "trial") return <Badge tone="info">Trial</Badge>;
  return <Badge tone="danger">Suspend</Badge>;
}
function planBadge(plan: TenantRow["plan"]) {
  if (plan === "Pro") return <Badge tone="success">Pro</Badge>;
  if (plan === "Basic") return <Badge tone="info">Basic</Badge>;
  return <Badge tone="neutral">Free</Badge>;
}

function planFromCode(code: string | null, name: string | null): TenantRow["plan"] {
  const value = `${code ?? ""} ${name ?? ""}`.toLowerCase();
  if (value.includes("advance") || value.includes("pro") || value.includes("enterprise")) return "Pro";
  if (value.includes("basic") || value.includes("umkm")) return "Basic";
  return "Free";
}

function statusFromApi(status: string): TenantRow["status"] {
  if (status === "suspended" || status === "closed") return "suspended";
  if (status === "trial" || status === "trialing") return "trial";
  return "active";
}

function mapTenant(row: ApiTenantRow): TenantRow {
  return {
    id: row.id,
    name: row.name,
    owner: row.owner_name ?? "—",
    ownerEmail: row.owner_email ?? undefined,
    plan: planFromCode(row.plan_code, row.plan_name),
    status: statusFromApi(row.status),
    verified: row.status === "active",
    users: row.member_count ?? 0,
    branches: 0,
    createdAt: row.created_at,
    note: null,
  };
}

async function fetchTenants(): Promise<TenantRow[] | null> {
  try {
    const res = await fetch("/api/backend/platform/accounts/tenants?limit=200", { cache: "no-store", credentials: "include" });
    if (res.status === 401) { redirectToLogin(); return null; }
    if (!res.ok) return null;
    const payload = (await res.json()) as { data?: ApiTenantRow[] };
    return Array.isArray(payload.data) ? payload.data.map(mapTenant) : null;
  } catch { return null; }
}

export default function TenantsPage() {
  const [items, setItems] = useState<TenantRow[]>(SEED);
  const [source, setSource] = useState<"demo" | "api">("demo");
  const [role, setRole] = useState<AdminRole>("admin");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | TenantRow["status"]>("all");
  const [plan, setPlan] = useState<"all" | TenantRow["plan"]>("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<TenantRow | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const pageSize = 8;

  async function load() {
    setLoading(true);
    const data = await fetchTenants();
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
  useEffect(() => { setPage(1); }, [query, status, plan]);

  function openDetail(t: TenantRow) { setSelected(t); setNoteDraft(t.note ?? ""); setNotice(null); }
  function patchLocal(id: string, patch: Partial<TenantRow>) {
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    setSelected((cur) => (cur && cur.id === id ? { ...cur, ...patch } : cur));
  }

  async function runAction(t: TenantRow, action: "suspend" | "activate" | "verify") {
    if (!canManageTenant(role)) { setNotice("Aksi ini butuh role superadmin/admin."); return; }
    const nextStatus = action === "suspend" ? "suspended" : "active";
    const patch: Partial<TenantRow> = { status: action === "suspend" ? "suspended" : "active", verified: action === "verify" ? true : t.verified };
    setNotice(null);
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
        title="Tenant"
        description="Kelola tenant, status, paket, verifikasi, dan catatan admin."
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
        <KpiCard label="Total tenant" value={items.length} icon={<Building2 className="h-5 w-5" />} />
        <KpiCard
          label="Aktif"
          value={items.filter((t) => t.status === "active").length}
          icon={<Building2 className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          label="Trial / suspend"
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
              <Input className="pl-9" placeholder="Cari tenant, owner..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <Select value={status} onChange={(e) => setStatus(e.target.value as "all" | TenantRow["status"])} aria-label="Filter status">
              <option value="all">Semua status</option>
              <option value="active">Aktif</option>
              <option value="trial">Trial</option>
              <option value="suspended">Suspend</option>
            </Select>
            <Select value={plan} onChange={(e) => setPlan(e.target.value as "all" | TenantRow["plan"])} aria-label="Filter paket">
              <option value="all">Semua paket</option>
              <option value="Free">Free</option>
              <option value="Basic">Basic</option>
              <option value="Pro">Pro</option>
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
              <div className="flex flex-wrap gap-2">{statusBadge(selected.status)}{planBadge(selected.plan)}{selected.verified ? <Badge tone="success">Terverifikasi</Badge> : <Badge tone="warning">Belum verifikasi</Badge>}</div>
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
                  <Button type="button" size="sm" variant="ghost" disabled={!canManageTenant(role) || !!selected.verified} onClick={() => void runAction(selected, "verify")}><ShieldCheck className="h-4 w-4" /> Verifikasi</Button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-900" htmlFor="tenant-note">Catatan admin</label>
                <textarea id="tenant-note" className="min-h-[120px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-400" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="Tambahkan catatan internal..." />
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
