"use client";

import Link from "next/link";
import type { Route } from "next";
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  KeyRound,
  LogIn,
  Mail,
  ShieldCheck,
  ShieldOff,
  User,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/format";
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

function AccountDetailContent() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const [user, setUser] = useState<ApiUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setUser(await api<ApiUserDetail>(`/api/backend/platform/accounts/users/${encodeURIComponent(id)}`));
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
