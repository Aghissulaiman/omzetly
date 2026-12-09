"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
} from "@/components/ui";
import { redirectToLogin } from "@/lib/api/proxy";
import { initials, roleLabel } from "@/lib/format";
import { ThemeSettings } from "./theme-settings";

type SessionUser = {
  displayName: string;
  tenantName: string;
  role: string;
  email?: string;
};

type SessionState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: SessionUser };

type TenantRow = {
  id?: string;
  name?: string;
  legal_name?: string | null;
  business_type?: string | null;
  timezone?: string | null;
  currency?: string | null;
  status?: string | null;
};

type TenantForm = {
  name: string;
  legalName: string;
  businessType: string;
  timezone: string;
  currency: string;
};

const BUSINESS_TYPES = [
  { value: "restaurant", label: "Restoran" },
  { value: "cafe", label: "Kafe / Coffee shop" },
  { value: "bakery", label: "Bakery" },
  { value: "retail", label: "Retail / Toko" },
  { value: "catering", label: "Katering" },
  { value: "other", label: "Lainnya" },
];

const TIMEZONES = [
  { value: "Asia/Jakarta", label: "WIB (Asia/Jakarta)" },
  { value: "Asia/Makassar", label: "WITA (Asia/Makassar)" },
  { value: "Asia/Jayapura", label: "WIT (Asia/Jayapura)" },
];

const CURRENCIES = [
  { value: "IDR", label: "IDR — Rupiah" },
  { value: "USD", label: "USD — US Dollar" },
  { value: "SGD", label: "SGD — Singapore Dollar" },
  { value: "MYR", label: "MYR — Ringgit" },
];

const emptyForm: TenantForm = {
  name: "",
  legalName: "",
  businessType: "",
  timezone: "Asia/Jakarta",
  currency: "IDR",
};

function toForm(tenant: TenantRow): TenantForm {
  return {
    name: tenant.name ?? "",
    legalName: tenant.legal_name ?? "",
    businessType: tenant.business_type ?? "",
    timezone: tenant.timezone ?? "Asia/Jakarta",
    currency: tenant.currency ?? "IDR",
  };
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    redirectToLogin();
    throw new Error("Sesi berakhir. Silakan masuk kembali.");
  }

  const payload = (await res.json().catch(() => null)) as
    | { success?: boolean; data?: T; error?: { message?: string } }
    | null;

  if (!res.ok || payload?.success === false) {
    throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  }

  return (payload?.data ?? payload) as T;
}

function AccountCard({ user }: { user: SessionUser }) {
  return (
    <Card id="akun" className="scroll-mt-24 overflow-hidden">
      <div className="relative border-b border-slate-100 bg-gradient-to-br from-brand-50 via-white to-white px-5 py-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-brand-100/70 blur-3xl" />
        <div className="relative flex items-start gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-lg font-semibold text-white shadow-sm">
            {initials(user.displayName || "Omzetly")}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl font-semibold text-slate-950">
                {user.displayName || "—"}
              </h2>
              <Badge tone="info">{roleLabel(user.role)}</Badge>
            </div>
            <p className="mt-1 truncate text-sm text-slate-600">
              {user.email ?? "Email belum tersedia"}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {user.tenantName}
            </p>
          </div>
        </div>
      </div>
      <CardContent>
        <p className="text-xs leading-relaxed text-slate-500">
          Profil akun mengikuti sesi login Anda. Untuk mengganti nama tampilan
          atau email, hubungi owner workspace. Untuk mengatur anggota tim dan
          izin peran, gunakan tautan cepat di bawah.
        </p>
      </CardContent>
    </Card>
  );
}

export function SettingsView() {
  const [session, setSession] = useState<SessionState>({ status: "loading" });
  const [tenant, setTenant] = useState<TenantRow | null>(null);
  const [form, setForm] = useState<TenantForm>(emptyForm);
  const [loadingTenant, setLoadingTenant] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "warning"; message: string } | null>(
    null,
  );

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const res = await fetch("/api/auth/session", {
          credentials: "include",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          authenticated?: boolean;
          user?: SessionUser;
        } | null;

        if (!active) return;
        if (res.ok && data?.authenticated && data.user) {
          setSession({ status: "authenticated", user: data.user });
        } else {
          setSession({ status: "anonymous" });
        }
      } catch {
        if (active) setSession({ status: "anonymous" });
      }
    }

    void loadSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadTenant() {
      try {
        const data = await apiRequest<TenantRow>("/api/backend/tenants/me");
        if (!active) return;
        setTenant(data);
        setForm(toForm(data));
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Gagal memuat data usaha.");
      } finally {
        if (active) setLoadingTenant(false);
      }
    }

    void loadTenant();
    return () => {
      active = false;
    };
  }, []);

  function update<K extends keyof TenantForm>(key: K, value: TenantForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    if (form.name.trim().length < 2) {
      setNotice({ tone: "warning", message: "Nama usaha minimal 2 karakter." });
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const payload = {
        name: form.name.trim(),
        legalName: form.legalName.trim(),
        businessType: form.businessType.trim(),
        timezone: form.timezone,
        currency: form.currency,
      };
      const data = await apiRequest<TenantRow>("/api/backend/tenants/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setTenant(data);
      setForm(toForm(data));
      setNotice({ tone: "success", message: "Pengaturan usaha berhasil disimpan." });
    } catch (err) {
      setNotice({
        tone: "warning",
        message: err instanceof Error ? err.message : "Gagal menyimpan pengaturan.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Pengaturan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola akun dan informasi usaha Anda di satu tempat.
          </p>
        </div>
        <ButtonLink href="/home" variant="secondary" size="sm">
          Kembali ke dashboard
        </ButtonLink>
      </div>

      {session.status === "authenticated" ? (
        <AccountCard user={session.user} />
      ) : (
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">
              {session.status === "loading" ? "Memuat profil akun..." : "Belum masuk."}
            </p>
          </CardContent>
        </Card>
      )}

      <ThemeSettings />

      <Card>
        <CardHeader>
          <CardTitle>Informasi usaha</CardTitle>
          <CardDescription>
            Data ini dipakai pada laporan, struk, dan preferensi mata uang.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {loadingTenant ? (
              <p className="text-sm text-slate-500">Memuat data usaha...</p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="tenant-name">Nama usaha</Label>
                    <Input
                      id="tenant-name"
                      value={form.name}
                      onChange={(event) => update("name", event.target.value)}
                      placeholder="Contoh: Kopi Omzetly"
                      required
                      minLength={2}
                      maxLength={120}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tenant-legal">Nama legal (opsional)</Label>
                    <Input
                      id="tenant-legal"
                      value={form.legalName}
                      onChange={(event) => update("legalName", event.target.value)}
                      placeholder="PT / CV / usaha perorangan"
                      maxLength={160}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tenant-type">Jenis usaha</Label>
                    <Select
                      id="tenant-type"
                      value={form.businessType}
                      onChange={(event) => update("businessType", event.target.value)}
                    >
                      <option value="">Pilih jenis usaha</option>
                      {BUSINESS_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tenant-timezone">Zona waktu</Label>
                    <Select
                      id="tenant-timezone"
                      value={form.timezone}
                      onChange={(event) => update("timezone", event.target.value)}
                    >
                      {TIMEZONES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tenant-currency">Mata uang</Label>
                    <Select
                      id="tenant-currency"
                      value={form.currency}
                      onChange={(event) => update("currency", event.target.value)}
                    >
                      {CURRENCIES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {tenant?.id ? (
                  <p className="rounded-xl bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-400">
                    ID usaha: {tenant.id}
                  </p>
                ) : null}

                {error ? (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </p>
                ) : null}

                {notice ? (
                  <p
                    className={
                      notice.tone === "success"
                        ? "rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
                        : "rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700"
                    }
                  >
                    {notice.message}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-500">
                    Perubahan langsung tersimpan ke server.
                  </p>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Menyimpan..." : "Simpan pengaturan"}
                  </Button>
                </div>
              </>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tautan cepat</CardTitle>
          <CardDescription>
            Kelola profil, anggota tim, dan izin peran workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <ButtonLink
              href={"/modules/tenants-me" as never}
              variant="secondary"
              className="justify-start"
            >
              Profil usaha
            </ButtonLink>
            <ButtonLink
              href={"/modules/tenants-members" as never}
              variant="secondary"
              className="justify-start"
            >
              Anggota tim
            </ButtonLink>
            <ButtonLink
              href={"/modules/branches" as never}
              variant="secondary"
              className="justify-start"
            >
              Cabang
            </ButtonLink>
            <ButtonLink href="/roles" variant="secondary" className="justify-start">
              Izin peran
            </ButtonLink>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
