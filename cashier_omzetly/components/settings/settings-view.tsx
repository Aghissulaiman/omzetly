"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Eye, Palette, ScanBarcode, Sparkles } from "lucide-react";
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
import { apiGet, apiSend } from "@/lib/api/browser";
import {
  getCashierBarcodeEnabled,
  setCashierBarcodeEnabled,
} from "@/lib/cashier-settings";
import {
  subscriptionApi,
  type CurrentSubscription,
} from "@/lib/api/subscription";
import { initials, roleLabel } from "@/lib/format";

// ============================================================
// Types
// ============================================================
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
  plan_tier?: string | null;
};

type TenantForm = {
  name: string;
  legalName: string;
  businessType: string;
  timezone: string;
  currency: string;
  planTier: "lite" | "advance";
};

type ThemeValue = "light" | "dark" | "system";

// ============================================================
// Constants
// ============================================================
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

const THEME_OPTIONS: { value: ThemeValue; label: string }[] = [
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
  { value: "system", label: "Ikuti sistem" },
];

const THEME_STORAGE_KEY = "omzetly-theme";

const emptyForm: TenantForm = {
  name: "",
  legalName: "",
  businessType: "",
  timezone: "Asia/Jakarta",
  currency: "IDR",
  planTier: "lite",
};

// ============================================================
// Helpers
// ============================================================
function toForm(tenant: TenantRow): TenantForm {
  return {
    name: tenant.name ?? "",
    legalName: tenant.legal_name ?? "",
    businessType: tenant.business_type ?? "",
    timezone: tenant.timezone ?? "Asia/Jakarta",
    currency: tenant.currency ?? "IDR",
    planTier: tenant.plan_tier === "advance" ? "advance" : "lite",
  };
}

function readStoredTheme(): ThemeValue {
  if (typeof window === "undefined") return "system";
  try {
    const v = window.localStorage.getItem(THEME_STORAGE_KEY);
    return v === "light" || v === "dark" || v === "system" ? v : "system";
  } catch {
    return "system";
  }
}

function applyTheme(value: ThemeValue) {
  if (typeof document === "undefined") return;
  const resolved =
    value === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : value;
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.dataset.theme = resolved;
}

function persistTheme(value: ThemeValue) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, value);
  } catch {
    /* ignore quota / private mode */
  }
  applyTheme(value);
}

// ============================================================
// Small building blocks
// ============================================================
function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-600">
      {children}
    </p>
  );
}

function AccountCard({
  user,
  subscription,
}: {
  user: SessionUser;
  subscription: CurrentSubscription | null;
}) {
  const planName = subscription?.plan?.name;
  const active = subscription?.active === true;
  const pending = subscription?.pending === true;

  return (
    <Card className="overflow-hidden">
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
              {active ? (
                <Badge tone="success">
                  Langganan Aktif{planName ? ` · ${planName}` : ""}
                </Badge>
              ) : pending ? (
                <Badge tone="warning">Menunggu Pembayaran</Badge>
              ) : subscription ? (
                <Badge tone="neutral">Langganan Tidak Aktif</Badge>
              ) : null}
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
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-relaxed text-slate-500">
          Profil akun mengikuti sesi login kasir. Data usaha di bawah dipakai
          untuk menyimpan preferensi workspace.
        </p>
        <ButtonLink href="/subscription" variant="secondary" size="sm">
          Kelola langganan
        </ButtonLink>
      </CardContent>
    </Card>
  );
}

// ============================================================
// SettingsView
// ============================================================
export function SettingsView() {
  const router = useRouter();
  const [session, setSession] = useState<SessionState>({ status: "loading" });
  const [subscription, setSubscription] = useState<CurrentSubscription | null>(
    null,
  );
  const [tenant, setTenant] = useState<TenantRow | null>(null);
  const [form, setForm] = useState<TenantForm>(emptyForm);
  const [loadingTenant, setLoadingTenant] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: "success" | "warning";
    message: string;
  } | null>(null);
  const [barcodeEnabled, setBarcodeEnabled] = useState(false);
  const [theme, setTheme] = useState<ThemeValue>("system");

  // Preferensi lokal (barcode + tema) — hanya dijalankan di client.
  useEffect(() => {
    setBarcodeEnabled(getCashierBarcodeEnabled());
    const initialTheme = readStoredTheme();
    setTheme(initialTheme);
    applyTheme(initialTheme);
  }, []);

  // Sesi user.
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

  // Langganan (informational).
  useEffect(() => {
    let active = true;

    async function loadSubscription() {
      try {
        const current = await subscriptionApi<CurrentSubscription>(
          "/api/backend/subscriptions/current",
        );
        if (active) setSubscription(current);
      } catch {
        // Badge langganan bersifat informatif; biarkan halaman tetap bisa dipakai.
      }
    }

    void loadSubscription();
    return () => {
      active = false;
    };
  }, []);

  // Profil tenant.
  useEffect(() => {
    let active = true;

    async function loadTenant() {
      try {
        const envelope = await apiGet<TenantRow>("/tenants/me");
        if (!active) return;
        setTenant(envelope.data);
        setForm(toForm(envelope.data));
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Gagal memuat data usaha.",
        );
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

  function handleThemeChange(next: ThemeValue) {
    setTheme(next);
    persistTheme(next);
  }

  async function handlePlanTierChange(next: "lite" | "advance") {
    if (savingPlan || next === form.planTier) return;
    setSavingPlan(true);
    setError(null);
    setNotice(null);
    try {
      const envelope = await apiSend<TenantRow>("/tenants/me", "PATCH", {
        planTier: next,
      });
      setTenant(envelope.data);
      setForm(toForm(envelope.data));
      setNotice({
        tone: "success",
        message:
          next === "advance"
            ? "Paket ADVANCE aktif. Menu lengkap sekarang tersedia."
            : "Paket LITE aktif. Menu lanjutan disembunyikan.",
      });
      // Refresh the server layout so the sidebar and route guards pick up the
      // new tier immediately.
      router.refresh();
    } catch (cause) {
      setNotice({
        tone: "warning",
        message:
          cause instanceof Error
            ? cause.message
            : "Gagal mengubah paket keanggotaan.",
      });
    } finally {
      setSavingPlan(false);
    }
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
      const envelope = await apiSend<TenantRow>("/tenants/me", "PATCH", {
        name: form.name.trim(),
        legalName: form.legalName.trim(),
        businessType: form.businessType.trim(),
        timezone: form.timezone,
        currency: form.currency,
        planTier: form.planTier,
      });
      setTenant(envelope.data);
      setForm(toForm(envelope.data));
      setNotice({
        tone: "success",
        message: "Pengaturan usaha berhasil disimpan.",
      });
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "warning",
        message:
          err instanceof Error ? err.message : "Gagal menyimpan pengaturan.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* ==================== HEADER ==================== */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <SectionHeading>Pengaturan</SectionHeading>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Akun &amp; Usaha
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola profil akun, preferensi kasir, dan informasi usaha Anda.
          </p>
        </div>
        <ButtonLink href="/home" variant="secondary" size="sm">
          Kembali ke kasir
        </ButtonLink>
      </div>

      {/* ==================== GRID ==================== */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* ---------- MAIN COLUMN ---------- */}
        <div className="space-y-6">
          {session.status === "authenticated" ? (
            <AccountCard user={session.user} subscription={subscription} />
          ) : (
            <Card>
              <CardContent>
                <p className="text-sm text-slate-500">
                  {session.status === "loading"
                    ? "Memuat profil akun..."
                    : "Belum masuk."}
                </p>
              </CardContent>
            </Card>
          )}

          {/* ---------- KEANGGOTAAN / PAKET FITUR ---------- */}
          <Card id="keanggotaan" className="scroll-mt-24">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-slate-500" />
                Keanggotaan &amp; paket fitur
              </CardTitle>
              <CardDescription>
                Pilih tingkat fitur yang tampil di aplikasi kasir. Perubahan
                langsung diterapkan ke menu setelah disimpan.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      value: "lite" as const,
                      title: "LITE",
                      description:
                        "Kasir, produk & barcode, stok sederhana, biaya, arus kas, forecast, dan laporan inti.",
                    },
                    {
                      value: "advance" as const,
                      title: "ADVANCE",
                      description:
                        "Semua modul LITE plus resep, pembelian, multi cabang, traceability, margin, valuasi, dan audit.",
                    },
                  ] as const
                ).map((option) => {
                  const active = form.planTier === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => void handlePlanTierChange(option.value)}
                      disabled={savingPlan}
                      aria-pressed={active}
                      className={`rounded-xl border p-4 text-left transition ${
                        active
                          ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500/30"
                          : "border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {option.title}
                        </span>
                        {active ? (
                          <Badge tone="success">Aktif</Badge>
                        ) : savingPlan ? (
                          <span className="text-[11px] text-slate-400">
                            Menyimpan…
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-brand-700">
                            Pilih
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-5 text-slate-600">
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs leading-5 text-slate-500">
                Paket ini mengatur menu yang tersedia, terpisah dari tagihan
                langganan. Anda dapat berpindah paket kapan saja.
              </p>
            </CardContent>
          </Card>

          {/* ---------- TEMA (dropdown) ---------- */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-slate-500" />
                Tema tampilan
              </CardTitle>
              <CardDescription>
                Pilih tampilan terang, gelap, atau mengikuti pengaturan
                perangkat.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    Mode tema
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Berlaku di seluruh aplikasi kasir.
                  </p>
                </div>
                <div className="w-full sm:w-56">
                  <Select
                    aria-label="Pilih tema tampilan"
                    value={theme}
                    onChange={(event) =>
                      handleThemeChange(event.target.value as ThemeValue)
                    }
                  >
                    {THEME_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ---------- PENGATURAN KASIR ---------- */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ScanBarcode className="h-4 w-4 text-slate-500" />
                Pengaturan Kasir
              </CardTitle>
              <CardDescription>
                Atur fitur yang tampil di halaman kasir.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    Scan barcode produk
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Jika aktif, fitur scan/input barcode muncul di halaman Kasir
                    untuk menambah produk cepat. Jika nonaktif, tampilan kembali
                    ke daftar produk biasa.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={barcodeEnabled}
                  onClick={() => {
                    const next = !barcodeEnabled;
                    setBarcodeEnabled(next);
                    setCashierBarcodeEnabled(next);
                  }}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition shadow-inner focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
                    barcodeEnabled ? "bg-brand-600" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                      barcodeEnabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </CardContent>
          </Card>

          {/* ---------- INFORMASI USAHA ---------- */}
          <Card>
            <CardHeader>
              <CardTitle>Informasi usaha</CardTitle>
              <CardDescription>
                Data ini dipakai pada struk dan preferensi mata uang.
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
                        <Label htmlFor="cashier-tenant-name">Nama usaha</Label>
                        <Input
                          id="cashier-tenant-name"
                          value={form.name}
                          onChange={(event) =>
                            update("name", event.target.value)
                          }
                          placeholder="Contoh: Kopi Omzetly"
                          required
                          minLength={2}
                          maxLength={120}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="cashier-tenant-legal">
                          Nama legal (opsional)
                        </Label>
                        <Input
                          id="cashier-tenant-legal"
                          value={form.legalName}
                          onChange={(event) =>
                            update("legalName", event.target.value)
                          }
                          placeholder="PT / CV / usaha perorangan"
                          maxLength={160}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="cashier-tenant-type">Jenis usaha</Label>
                        <Select
                          id="cashier-tenant-type"
                          value={form.businessType}
                          onChange={(event) =>
                            update("businessType", event.target.value)
                          }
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
                        <Label htmlFor="cashier-tenant-timezone">
                          Zona waktu
                        </Label>
                        <Select
                          id="cashier-tenant-timezone"
                          value={form.timezone}
                          onChange={(event) =>
                            update("timezone", event.target.value)
                          }
                        >
                          {TIMEZONES.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="cashier-tenant-currency">
                          Mata uang
                        </Label>
                        <Select
                          id="cashier-tenant-currency"
                          value={form.currency}
                          onChange={(event) =>
                            update("currency", event.target.value)
                          }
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
        </div>

        {/* ---------- ASIDE ---------- */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Tautan cepat</CardTitle>
              <CardDescription>
                Akses cepat ke halaman yang sering dipakai.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2">
                <ButtonLink
                  href="/home"
                  variant="secondary"
                  className="justify-start"
                >
                  POS / Kasir
                </ButtonLink>
                <ButtonLink
                  href="/sales"
                  variant="secondary"
                  className="justify-start"
                >
                  Riwayat penjualan
                </ButtonLink>
                <ButtonLink
                  href="/products"
                  variant="secondary"
                  className="justify-start"
                >
                  Produk
                </ButtonLink>
                <ButtonLink
                  href="/stock"
                  variant="secondary"
                  className="justify-start"
                >
                  Bahan &amp; stok
                </ButtonLink>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-slate-500" />
                Ringkasan
              </CardTitle>
              <CardDescription>
                Data yang ditampilkan mengikuti sesi aktif.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Tenant</dt>
                  <dd className="truncate font-medium text-slate-900">
                    {tenant?.name ?? "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Paket fitur</dt>
                  <dd className="font-medium uppercase text-slate-900">
                    {form.planTier}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Mata uang</dt>
                  <dd className="font-medium text-slate-900">
                    {form.currency}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Zona waktu</dt>
                  <dd className="font-medium text-slate-900">
                    {form.timezone}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Tema</dt>
                  <dd className="font-medium text-slate-900">
                    {THEME_OPTIONS.find((o) => o.value === theme)?.label ??
                      "Ikuti sistem"}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
