"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Select } from "@/components/ui";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatDateTime } from "@/lib/format";

type PlatformRole = "superadmin" | "admin" | "support" | "finance";

type AdminRow = {
  user_id: string;
  email: string;
  display_name: string | null;
  status: string;
  last_login_at: string | null;
  created_at: string;
  role: string;
  admin_since: string;
};

type RolesPayload = { admins: AdminRow[]; roles: PlatformRole[] };

type CurrentAdmin = { id: string; platformRole?: string };

const ROLE_LABEL: Record<PlatformRole, string> = {
  superadmin: "Superadmin",
  admin: "Admin",
  support: "Support",
  finance: "Finance",
};

const ROLE_DESCRIPTION: Record<PlatformRole, string> = {
  superadmin: "Akses penuh termasuk mengubah peran admin platform.",
  admin: "Mengelola akun, tenant, tiket, dan pengumuman.",
  support: "Menangani tiket dan melihat data akun.",
  finance: "Mengelola billing, paket, dan invoice.",
};

function isPlatformRole(value: string): value is PlatformRole {
  return value === "superadmin" || value === "admin" || value === "support" || value === "finance";
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (res.status === 401) {
    redirectToLogin();
    throw new Error("Sesi sudah berakhir. Silakan masuk kembali.");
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

export default function RolesPage() {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [roles, setRoles] = useState<PlatformRole[]>([]);
  const [current, setCurrent] = useState<CurrentAdmin | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<PlatformRole>("admin");

  const canManage = current?.platformRole === "superadmin";

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [payload, me] = await Promise.all([
        api<RolesPayload>("/api/backend/platform/roles"),
        api<{ admin: CurrentAdmin }>("/api/backend/platform"),
      ]);
      setAdmins(payload.admins);
      setRoles(payload.roles);
      setCurrent(me.admin);
    } catch (e) {
      setAdmins([]);
      setRoles([]);
      setError(e instanceof Error ? e.message : "Gagal memuat data peran admin.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Muat data awal dari backend.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function updateRole(userId: string, nextRole: PlatformRole) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/backend/platform/roles/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole }),
      });
      setAdmins((prev) => prev.map((row) => (row.user_id === userId ? { ...row, role: nextRole } : row)));
      setNotice("Peran admin diperbarui.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah peran admin.");
    } finally {
      setSaving(false);
    }
  }

  async function addAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await api("/api/backend/platform/roles", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), role }),
      });
      setEmail("");
      setNotice("Akses admin platform diberikan.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memberikan akses admin.");
    } finally {
      setSaving(false);
    }
  }

  async function removeAdmin(row: AdminRow) {
    if (!confirm(`Cabut akses admin platform untuk ${row.email}?`)) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/backend/platform/roles/${encodeURIComponent(row.user_id)}`, { method: "DELETE" });
      setAdmins((prev) => prev.filter((item) => item.user_id !== row.user_id));
      setNotice("Akses admin platform dicabut.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mencabut akses admin.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Akun</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Peran admin platform</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Kelola akun yang memiliki akses ke console admin Omzetly beserta perannya.
        </p>
      </div>

      {loading ? (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">Memuat peran admin…</div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>
      ) : null}
      {!loading && !canManage ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Anda dapat melihat daftar admin, tetapi hanya superadmin yang bisa mengubah peran.
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card>
          <CardHeader>
            <CardTitle>Beri akses admin</CardTitle>
            <CardDescription>Tambahkan akun Omzetly yang sudah terdaftar sebagai admin platform.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={addAdmin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="admin-email">Email akun</Label>
                <Input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@omzetly.id"
                  disabled={!canManage}
                  required
                />
                <p className="text-xs text-slate-500">Akun harus sudah ada di tabel pengguna. Superadmin tidak bisa membuat akun baru dari sini.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin-role">Peran</Label>
                <Select
                  id="admin-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as PlatformRole)}
                  disabled={!canManage}
                >
                  {(roles.length ? roles : (Object.keys(ROLE_LABEL) as PlatformRole[])).map((value) => (
                    <option key={value} value={value}>{ROLE_LABEL[value]}</option>
                  ))}
                </Select>
                <p className="text-xs text-slate-500">{ROLE_DESCRIPTION[role]}</p>
              </div>
              <Button type="submit" disabled={!canManage || saving || !email.trim()}>
                {saving ? "Menyimpan..." : "Beri akses admin"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Admin platform</CardTitle>
            <CardDescription>{admins.length} akun memiliki akses console admin.</CardDescription>
          </CardHeader>
          <CardContent>
            {admins.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                Belum ada akun admin platform yang tercatat.
              </div>
            ) : (
              <div className="space-y-3">
                {admins.map((row) => {
                  const currentRole: PlatformRole = isPlatformRole(row.role) ? row.role : "admin";
                  return (
                    <div key={row.user_id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">{row.display_name || row.email}</p>
                          <p className="text-sm text-slate-500">{row.email}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            Admin sejak {formatDateTime(row.admin_since)} · Terakhir login{" "}
                            {row.last_login_at ? formatDateTime(row.last_login_at) : "belum pernah"}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Select
                            value={currentRole}
                            onChange={(e) => void updateRole(row.user_id, e.target.value as PlatformRole)}
                            disabled={!canManage || saving}
                            aria-label={`Peran ${row.email}`}
                          >
                            {(roles.length ? roles : (Object.keys(ROLE_LABEL) as PlatformRole[])).map((value) => (
                              <option key={value} value={value}>{ROLE_LABEL[value]}</option>
                            ))}
                          </Select>
                          <Button type="button" variant="ghost" size="sm" disabled={!canManage || saving} onClick={() => void removeAdmin(row)}>
                            Cabut
                          </Button>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">{ROLE_DESCRIPTION[currentRole]}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
