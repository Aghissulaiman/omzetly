"use client";

import Link from "next/link";
import type { Route } from "next";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  KeyRound,
  LogIn,
  Mail,
  ShieldCheck,
  ShieldOff,
  Trash2,
  User,
  UserCog,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, Select } from "@/components/ui";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { redirectToLogin } from "@/lib/api/proxy";

type Membership = {
  tenant_id: string;
  tenant_name: string;
  tenant_status: string;
  role: string;
  status: string;
  joined_at: string;
  created_at: string;
};

type LoginEvent = {
  id: number;
  tenant_id: string | null;
  context: string;
  occurred_at: string;
  ip_address: string | null;
};

type UserTicket = {
  id: string;
  subject: string;
  category: string | null;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
};

type ApiUserDetail = {
  id: string;
  email: string;
  display_name: string | null;
  status: string;
  last_login_at: string | null;
  created_at: string;
  is_platform_admin: boolean;
  platform_role: string | null;
  memberships: Membership[];
  loginEvents: LoginEvent[];
  tickets: UserTicket[];
};

function statusLabel(value: string) {
  if (value === "active") return "Aktif";
  if (value === "disabled") return "Suspend";
  if (value === "invited") return "Diundang";
  return value;
}

function statusTone(value: string) {
  if (value === "active") return "success" as const;
  if (value === "disabled") return "danger" as const;
  return "neutral" as const;
}

const PLATFORM_ROLES = ["superadmin", "admin", "support", "finance"] as const;
type PlatformRole = (typeof PLATFORM_ROLES)[number];

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    cache: "no-store",
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (res.status === 401) {
    redirectToLogin();
    throw new Error("Sesi berakhir.");
  }
  const payload = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string };
  } | null;
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  }
  return payload.data as T;
}


type SubRow = {
  id: string; tenant_id: string; tenant_name: string; plan_id: string; plan_code: string; plan_name: string;
  price_monthly: number; status: string; started_at: string; current_period_end: string | null; canceled_at: string | null;
  price_amount: number | null; period_days: number | null;
};
type PlanRow = { id: string; code: string; name: string; price_monthly: number; duration_days: number; is_active: boolean };

function subTone(status: string) {
  if (status === "active") return "success" as const;
  if (status === "trialing" || status === "pending") return "warning" as const;
  if (status === "past_due") return "danger" as const;
  return "neutral" as const;
}
function subLabel(status: string) {
  const m: Record<string,string> = { active:"Aktif", trialing:"Coba gratis", pending:"Pending", past_due:"Terlambat", canceled:"Dibatalkan", expired:"Kedaluwarsa" };
  return m[status] ?? status;
}
function daysLeft(end: string | null) {
  if (!end) return null;
  return Math.ceil((new Date(end).getTime() - Date.now()) / (1000*60*60*24));
}

function SubscriptionManager({ tenants }: { tenants: { id: string; name: string }[] }) {
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // assign form
  const [tenantId, setTenantId] = useState(tenants[0]?.id ?? "");
  const [planId, setPlanId] = useState("");
  const [periodDays, setPeriodDays] = useState("30");
  const [assignReason, setAssignReason] = useState("");
  // per-row reason / days
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [daysMap, setDaysMap] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true); setError(null);
    try {
      const planRes = await fetch('/api/backend/platform/billing/plans', { credentials: 'include', cache: 'no-store' });
      const planPayload = await planRes.json().catch(() => null) as any;
      if (planRes.status === 401) { redirectToLogin(); return; }
      const planRows = Array.isArray(planPayload?.data) ? planPayload.data : (Array.isArray(planPayload) ? planPayload : []);
      setPlans(planRows.map((p: any) => ({ id: p.id, code: p.code, name: p.name, price_monthly: Number(p.price_monthly ?? p.priceMonthly ?? 0), duration_days: Number(p.duration_days ?? p.durationDays ?? 30), is_active: Boolean(p.is_active ?? p.isActive ?? true) })));
      const all: SubRow[] = [];
      for (const t of tenants) {
        const res = await fetch(`/api/backend/platform/billing/subscriptions?tenantId=${encodeURIComponent(t.id)}&limit=100`, { credentials: 'include', cache: 'no-store' });
        const payload = await res.json().catch(() => null) as any;
        if (res.status === 401) { redirectToLogin(); return; }
        if (res.ok && payload?.success && Array.isArray(payload.data)) all.push(...payload.data);
      }
      // dedupe by id
      const uniq = Array.from(new Map(all.map(s => [s.id, s])).values());
      uniq.sort((a,b) => String(b.started_at).localeCompare(String(a.started_at)));
      setSubs(uniq);
      if (!planId && planRows[0]?.id) setPlanId(String(planRows[0].id));
      if (!tenantId && tenants[0]?.id) setTenantId(tenants[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat langganan.');
    } finally { setLoading(false); }
  }

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tenants.map(t=>t.id).join(',')]);

  function setReason(id: string, v: string) { setReasonMap((m) => ({ ...m, [id]: v })); }
  function setDays(id: string, v: string) { setDaysMap((m) => ({ ...m, [id]: v })); }

  async function assign() {
    const reason = assignReason.trim();
    if (!tenantId) { setError('Pilih tenant.'); return; }
    if (!planId) { setError('Pilih paket langganan.'); return; }
    if (!reason) { setError('Alasan pemberian langganan wajib diisi.'); return; }
    const days = Number(periodDays);
    if (!Number.isFinite(days) || days <= 0) { setError('Jumlah hari harus lebih dari 0.'); return; }
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await fetch('/api/backend/platform/billing/subscriptions', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, planId, periodDays: days, reason, status: 'active' }),
      });
      const payload = await res.json().catch(() => null) as any;
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Gagal memberi langganan (${res.status})`);
      setNotice('Langganan berhasil diberikan.');
      // kirim notifikasi ke tenant (best-effort)
      fetch('/api/backend/platform/notifications', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ tenantId, title: 'Langganan diberikan', message: `Admin memberikan langganan (${days} hari). Alasan: ${reason}`, type: 'subscription' }) }).catch(() => null);
      setAssignReason('');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal memberi langganan.'); }
    finally { setBusy(false); }
  }

  async function deactivate(sub: SubRow) {
    const reason = (reasonMap[sub.id] ?? '').trim();
    if (!reason) { setError('Alasan nonaktifkan wajib diisi.'); return; }
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await fetch(`/api/backend/platform/billing/subscriptions/${encodeURIComponent(sub.id)}`, {
        method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'canceled', reason }),
      });
      const payload = await res.json().catch(() => null) as any;
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Gagal menonaktifkan (${res.status})`);
      setNotice('Langganan dinonaktifkan.');
      fetch('/api/backend/platform/notifications', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ tenantId: sub.tenant_id, title: 'Langganan dinonaktifkan', message: `Langganan ${sub.plan_name} dinonaktifkan oleh admin. Alasan: ${reason}`, type: 'subscription' }) }).catch(() => null);
      setReason(sub.id, '');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal menonaktifkan langganan.'); }
    finally { setBusy(false); }
  }

  async function activate(sub: SubRow) {
    const reason = (reasonMap[sub.id] ?? '').trim();
    if (!reason) { setError('Alasan aktifkan kembali wajib diisi.'); return; }
    const days = Number(daysMap[sub.id] || sub.period_days || 30);
    if (!Number.isFinite(days) || days <= 0) { setError('Jumlah hari harus lebih dari 0.'); return; }
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await fetch(`/api/backend/platform/billing/subscriptions/${encodeURIComponent(sub.id)}`, {
        method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'active', reason, periodDays: days }),
      });
      const payload = await res.json().catch(() => null) as any;
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Gagal mengaktifkan (${res.status})`);
      setNotice('Langganan berhasil diaktifkan kembali.');
      fetch('/api/backend/platform/notifications', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ tenantId: sub.tenant_id, title: 'Langganan diaktifkan kembali', message: `Langganan ${sub.plan_name} diaktifkan kembali (${days} hari). Alasan: ${reason}`, type: 'subscription' }) }).catch(() => null);
      setReason(sub.id, '');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal mengaktifkan langganan.'); }
    finally { setBusy(false); }
  }

  async function removeSub(sub: SubRow) {
    const reason = (reasonMap[sub.id] ?? '').trim();
    if (!reason) { setError('Alasan hapus wajib diisi.'); return; }
    if (!confirm(`Hapus langganan ${sub.plan_name} untuk ${sub.tenant_name}?`)) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await fetch(`/api/backend/platform/billing/subscriptions/${encodeURIComponent(sub.id)}`, {
        method: 'DELETE', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const payload = await res.json().catch(() => null) as any;
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Gagal menghapus (${res.status})`);
      setNotice('Langganan dihapus.');
      fetch('/api/backend/platform/notifications', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ tenantId: sub.tenant_id, title: 'Langganan dihapus', message: `Langganan ${sub.plan_name} dihapus oleh admin. Alasan: ${reason}`, type: 'subscription' }) }).catch(() => null);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal menghapus langganan.'); }
    finally { setBusy(false); }
  }

  const activePlan = plans.find(p => p.id === planId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Langganan Tenant</CardTitle>
        <p className="mt-1 text-sm text-slate-500">Lihat masa aktif, nonaktifkan/aktifkan kembali/hapus, atau beri langganan baru. Semua aksi wajib alasan.</p>
      </CardHeader>
      <CardContent className="space-y-5">
        {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
        {notice ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div> : null}

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-slate-900">Beri langganan</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Tenant</span>
              <Select value={tenantId} onChange={(e) => setTenantId(e.target.value)} disabled={tenants.length <= 1}>
                {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Paket</span>
              <Select value={planId} onChange={(e) => setPlanId(e.target.value)}>
                <option value="">Pilih paket...</option>
                {plans.filter(p => p.is_active).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.code}) - {formatCurrency(p.price_monthly)}</option>)}
              </Select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Masa aktif (hari)</span>
              <Input type="number" min={1} max={3660} value={periodDays} onChange={(e) => setPeriodDays(e.target.value)} />
              <span className="mt-1 block text-[11px] text-slate-500">Default paket: {activePlan?.duration_days ?? '-'} hari</span>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Alasan (wajib)</span>
              <Input value={assignReason} onChange={(e) => setAssignReason(e.target.value)} placeholder="Contoh: kompensasi / approval manual / promo" />
            </label>
          </div>
          <div className="mt-3">
            <Button type="button" onClick={() => void assign()} disabled={busy || loading}>{busy ? 'Memproses...' : 'Beri langganan'}</Button>
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-900">Daftar langganan</p>
          {loading ? <p className="mt-2 text-sm text-slate-500">Memuat langganan...</p> : subs.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Belum ada langganan untuk tenant ini.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {subs.map((s) => {
                const d = daysLeft(s.current_period_end);
                const dLabel = d === null ? '-' : d < 0 ? `Lewat ${Math.abs(d)} hari` : `${d} hari lagi`;
                const dTone = d === null ? 'text-slate-500' : d < 0 ? 'text-rose-600' : d <= 7 ? 'text-amber-600' : 'text-emerald-600';
                const reason = reasonMap[s.id] ?? '';
                const daysVal = daysMap[s.id] ?? String(s.period_days ?? 30);
                const canAct = s.status === 'active' || s.status === 'trialing' || s.status === 'past_due' || s.status === 'pending';
                return (
                  <div key={s.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-slate-900">{s.plan_name}</p>
                          <Badge tone="neutral">{s.plan_code}</Badge>
                          <Badge tone={subTone(s.status)}>{subLabel(s.status)}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{s.tenant_name} · Mulai {formatDate(s.started_at)} · Berakhir {s.current_period_end ? formatDate(s.current_period_end) : '-'} · <span className={dTone}>{dLabel}</span></p>
                        <p className="mt-1 text-xs text-slate-500">Harga: {formatCurrency(Number(s.price_amount ?? s.price_monthly ?? 0))} · Periode: {s.period_days ?? '-'} hari</p>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_140px_auto_auto_auto] sm:items-end">
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Alasan (wajib untuk aksi)</span>
                        <Input value={reason} onChange={(e) => setReason(s.id, e.target.value)} placeholder="Tulis alasan..." />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-600">Hari (aktifkan)</span>
                        <Input type="number" min={1} max={3660} value={daysVal} onChange={(e) => setDays(s.id, e.target.value)} />
                      </label>
                      {canAct ? (
                        <Button type="button" variant="secondary" disabled={busy} onClick={() => void deactivate(s)}>Nonaktifkan</Button>
                      ) : (
                        <Button type="button" disabled={busy} onClick={() => void activate(s)}>Aktifkan kembali</Button>
                      )}
                      <Button type="button" variant="danger" disabled={busy} onClick={() => void removeSub(s)}>Hapus</Button>
                    </div>
                    {!canAct ? <p className="mt-2 text-[11px] text-slate-500">Langganan nonaktif/berakhir. Isi alasan + jumlah hari lalu klik “Aktifkan kembali”.</p> : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function AccountDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = typeof params?.id === "string" ? params.id : "";
  const [user, setUser] = useState<ApiUserDetail | null>(null);
  const [role, setRole] = useState<PlatformRole>("admin");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const detail = await api<ApiUserDetail>(`/api/backend/platform/accounts/users/${encodeURIComponent(id)}`);
      setUser(detail);
      setRole(
        PLATFORM_ROLES.includes(detail.platform_role as PlatformRole)
          ? (detail.platform_role as PlatformRole)
          : "admin",
      );
    } catch (e) {
      setUser(null);
      setError(e instanceof Error ? e.message : "Gagal memuat detail akun.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Muat data awal dari backend.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function toggleStatus() {
    if (!user) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const next = user.status === "disabled" ? "active" : "disabled";
    try {
      await api(`/api/backend/platform/accounts/users/${encodeURIComponent(user.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      setUser((current) => (current ? { ...current, status: next } : current));
      setNotice(next === "disabled" ? `Akun ${user.email} disuspend.` : `Akun ${user.email} diaktifkan kembali.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah status akun.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!user) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api<{ temporaryPassword: string }>(
        `/api/backend/platform/accounts/users/${encodeURIComponent(user.id)}/reset-password`,
        { method: "POST" },
      );
      setNotice(`Password sementara untuk ${user.email}: ${result.temporaryPassword}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mereset password.");
    } finally {
      setBusy(false);
    }
  }

  async function changeRole() {
    if (!user || role === user.platform_role) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const isExistingAdmin = user.is_platform_admin;
      await api(isExistingAdmin ? `/api/backend/platform/roles/${encodeURIComponent(user.id)}` : "/api/backend/platform/roles", {
        method: isExistingAdmin ? "PATCH" : "POST",
        body: JSON.stringify(isExistingAdmin ? { role } : { email: user.email, role }),
      });
      setUser((current) =>
        current ? { ...current, is_platform_admin: true, platform_role: role } : current,
      );
      setNotice(`Role ${user.email} diubah menjadi ${role}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah role akun.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteUser() {
    if (!user) return;
    if (!confirm(`Hapus akun ${user.email}? Tindakan ini tidak bisa dibatalkan.`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/backend/platform/accounts/users/${encodeURIComponent(user.id)}`, {
        method: "DELETE",
      });
      router.push("/accounts" as Route);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus akun.");
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Memuat detail akun…</div>;
  }

  if (!user) {
    return (
      <div className="space-y-4">
        <Link href={"/accounts" as Route} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke daftar user
        </Link>
        {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
        <Card>
          <CardContent className="pt-5">
            <EmptyState icon={<User className="h-6 w-6" />} title="User tidak ditemukan" description="Akun yang Anda cari tidak tersedia." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const primaryMembership = user.memberships[0] ?? null;
  const business = primaryMembership?.tenant_name ?? "—";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href={"/accounts" as Route} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Kembali ke daftar user
          </Link>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Detail akun</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{user.display_name || user.email}</h1>
          <p className="mt-2 text-sm text-slate-600">{user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user.is_platform_admin ? <Badge tone="info">Admin platform</Badge> : null}
          <Badge tone={statusTone(user.status)}>{statusLabel(user.status)}</Badge>
        </div>
      </div>

      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <Card>
          <CardHeader>
            <CardTitle>Profil pengguna</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <User className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Nama</p>
                <p className="font-medium text-slate-900">{user.display_name || "—"}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-medium text-slate-900">{user.email}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Building2 className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Tenant utama</p>
                <p className="font-medium text-slate-900">{business}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CalendarDays className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Bergabung</p>
                <p className="font-medium text-slate-900">{formatDate(user.created_at)}</p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Login terakhir</p>
              <p className="mt-1 font-semibold text-slate-900">
                {user.last_login_at ? formatDateTime(user.last_login_at) : "Belum pernah"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Aksi admin</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">
              Semua aksi di bawah langsung dikirim ke backend dan dicatat pada audit log platform.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-slate-900">
                  <KeyRound className="h-4 w-4 text-slate-500" />
                  <p className="font-medium">Reset password</p>
                </div>
                <p className="mt-2 text-sm text-slate-600">Buat password sementara baru untuk pengguna ini.</p>
                <Button type="button" variant="secondary" size="sm" className="mt-4" disabled={busy} onClick={() => void resetPassword()}>
                  <KeyRound className="h-4 w-4" /> Reset password
                </Button>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-slate-900">
                  <LogIn className="h-4 w-4 text-slate-500" />
                  <p className="font-medium">Riwayat login</p>
                </div>
                <p className="mt-2 text-sm text-slate-600">{user.loginEvents.length} event login tercatat.</p>
                <p className="mt-4 text-xs text-slate-500">
                  {user.loginEvents[0] ? formatDateTime(user.loginEvents[0].occurred_at) : "Belum ada event login."}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-2 text-slate-900">
                <UserCog className="h-4 w-4 text-slate-500" />
                <p className="font-medium">Role admin platform</p>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {user.is_platform_admin
                  ? `Role saat ini: ${user.platform_role ?? "admin"}.`
                  : "Akun ini belum menjadi admin platform. Pilih role untuk memberi akses."}
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <Select value={role} onChange={(event) => setRole(event.target.value as PlatformRole)} disabled={busy}>
                  {PLATFORM_ROLES.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </Select>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy || role === user.platform_role}
                  onClick={() => void changeRole()}
                >
                  <UserCog className="h-4 w-4" /> Simpan role
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
              <div className="flex items-center gap-2 text-slate-900">
                <Trash2 className="h-4 w-4 text-rose-600" />
                <p className="font-medium">Hapus akun</p>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Akun, keanggotaan, sesi, dan akses admin akan dihapus permanen.
              </p>
              <Button type="button" variant="danger" size="sm" className="mt-4" disabled={busy} onClick={() => void deleteUser()}>
                <Trash2 className="h-4 w-4" /> Hapus akun
              </Button>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
              <div className="flex items-center gap-2 text-slate-900">
                {user.status === "disabled" ? <ShieldCheck className="h-4 w-4 text-emerald-600" /> : <ShieldOff className="h-4 w-4 text-rose-600" />}
                <p className="font-medium">{user.status === "disabled" ? "Aktifkan akun" : "Suspend akun"}</p>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {user.status === "disabled"
                  ? "Akun akan diaktifkan kembali dan dapat login seperti biasa."
                  : "Akun akan dinonaktifkan sementara dan tidak bisa login sampai diaktifkan kembali."}
              </p>
              <Button type="button" variant={user.status === "disabled" ? "primary" : "danger"} size="sm" className="mt-4" disabled={busy} onClick={() => void toggleStatus()}>
                {user.status === "disabled" ? <ShieldCheck className="h-4 w-4" /> : <ShieldOff className="h-4 w-4" />}
                {user.status === "disabled" ? "Aktifkan akun" : "Suspend akun"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <SubscriptionManager tenants={user.memberships.map((m) => ({ id: m.tenant_id, name: m.tenant_name }))} />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Keanggotaan tenant</CardTitle>
          </CardHeader>
          <CardContent>
            {user.memberships.length === 0 ? (
              <p className="text-sm text-slate-500">User belum tergabung di tenant mana pun.</p>
            ) : (
              <div className="space-y-2">
                {user.memberships.map((membership) => (
                  <div key={`${membership.tenant_id}-${membership.role}`} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{membership.tenant_name}</p>
                      <Badge tone="neutral">{membership.role}</Badge>
                      <Badge tone={statusTone(membership.status)}>{statusLabel(membership.status)}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">Bergabung {formatDate(membership.joined_at || membership.created_at)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tiket terakhir</CardTitle>
          </CardHeader>
          <CardContent>
            {user.tickets.length === 0 ? (
              <p className="text-sm text-slate-500">Tidak ada tiket support untuk user ini.</p>
            ) : (
              <div className="space-y-2">
                {user.tickets.map((ticket) => (
                  <div key={ticket.id} className="rounded-xl border border-slate-200 p-3">
                    <p className="text-sm font-semibold text-slate-900">{ticket.subject}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {ticket.category || "Umum"} · {statusLabel(ticket.status)} · {formatDateTime(ticket.updated_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function AccountDetailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Memuat detail akun...</div>}>
      <AccountDetailContent />
    </Suspense>
  );
}
