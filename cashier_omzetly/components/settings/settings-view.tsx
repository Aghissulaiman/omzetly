"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Eye,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import {
  clearQrisSettings,
  getQrisSettings,
  setQrisSettings,
  type QrisSettings,
} from "@/lib/payment-settings";
import { MembersSection } from "./members-section";
import { RolesSection } from "./roles-section";
import { ThemeSettings } from "./theme-settings";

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

type SectionId =
  | "profil-usaha"
  | "anggota"
  | "keanggotaan"
  | "peran"
  | "preferensi";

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

const SECTIONS: { id: SectionId; label: string; description: string }[] = [
  {
    id: "profil-usaha",
    label: "Profil usaha",
    description: "Data usaha dan preferensi workspace.",
  },
  {
    id: "anggota",
    label: "Anggota",
    description: "Anggota tim yang punya akses.",
  },
  {
    id: "keanggotaan",
    label: "Keanggotaan",
    description: "Paket fitur dan langganan.",
  },
  {
    id: "peran",
    label: "Izin peran",
    description: "Role dan hak akses.",
  },
  {
    id: "preferensi",
    label: "Preferensi",
    description: "Tema, kasir, dan pembayaran.",
  },
];

const emptyForm: TenantForm = {
  name: "",
  legalName: "",
  businessType: "",
  timezone: "Asia/Jakarta",
  currency: "IDR",
  planTier: "lite",
};

const emptyQris: QrisSettings = {
  image: "",
  merchant: "",
  updatedAt: null,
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
        <ButtonLink href={"/profile" as never} variant="secondary" size="sm">
          Lihat profil
        </ButtonLink>
      </CardContent>
    </Card>
  );
}

function QuickLinksAside({
  tenant,
  form,
}: {
  tenant: TenantRow | null;
  form: TenantForm;
}) {
  return (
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
            <ButtonLink href="/home" variant="secondary" className="justify-start">
              POS / Kasir
            </ButtonLink>
            <ButtonLink href="/sales" variant="secondary" className="justify-start">
              Riwayat penjualan
            </ButtonLink>
            <ButtonLink
              href="/products"
              variant="secondary"
              className="justify-start"
            >
              Produk
            </ButtonLink>
            <ButtonLink href="/stock" variant="secondary" className="justify-start">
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
              <dd className="font-medium text-slate-900">{form.currency}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Zona waktu</dt>
              <dd className="font-medium text-slate-900">{form.timezone}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </aside>
  );
}

// ============================================================
// SettingsView
// ============================================================
export function SettingsView() {
  const router = useRouter();
  const [section, setSection] = useState<SectionId>("profil-usaha");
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
  const [qris, setQris] = useState<QrisSettings>(emptyQris);
  const [qrisUrlDraft, setQrisUrlDraft] = useState("");
  const [qrisError, setQrisError] = useState<string | null>(null);
  const [qrisNotice, setQrisNotice] = useState<string | null>(null);
  const [qrisRemoveOpen, setQrisRemoveOpen] = useState(false);
  const qrisInputRef = useRef<HTMLInputElement>(null);

  // Preferensi lokal (barcode + QRIS) — hanya dijalankan di client.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBarcodeEnabled(getCashierBarcodeEnabled());
      setQris(getQrisSettings());

      // Dukungan tautan langsung, mis. /settings?section=preferensi dari
      // halaman pembayaran.
      const requested = new URLSearchParams(window.location.search).get(
        "section",
      );
      if (requested && SECTIONS.some((item) => item.id === requested)) {
        setSection(requested as SectionId);
      }
    }, 0);
    return () => window.clearTimeout(timer);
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

  function handleQrisFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setQrisError("Berkas QRIS harus berupa gambar (PNG/JPG).");
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      setQrisError("Ukuran gambar maksimal 1,5 MB agar tetap ringan.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setQris((current) => ({
        ...current,
        image: String(reader.result ?? ""),
      }));
      setQrisError(null);
      setQrisNotice(null);
    };
    reader.onerror = () => setQrisError("Gagal membaca berkas gambar.");
    reader.readAsDataURL(file);
  }

  function useQrisUrl() {
    const url = qrisUrlDraft.trim();
    if (!/^https?:\/\//i.test(url)) {
      setQrisError("URL gambar harus diawali http:// atau https://.");
      return;
    }
    setQris((current) => ({ ...current, image: url }));
    setQrisError(null);
    setQrisNotice(null);
  }

  function saveQris() {
    if (!qris.image) {
      setQrisError("Unggah gambar QRIS terlebih dahulu.");
      return;
    }
    try {
      setQrisSettings({ image: qris.image, merchant: qris.merchant });
      setQrisNotice(
        "QRIS disimpan. Gambar akan muncul di halaman pembayaran pelanggan.",
      );
      setQrisError(null);
    } catch {
      setQrisError(
        "Gagal menyimpan QRIS. Coba gunakan gambar yang lebih kecil.",
      );
    }
  }

  function removeQris() {
    clearQrisSettings();
    setQris(emptyQris);
    setQrisUrlDraft("");
    setQrisError(null);
    setQrisNotice("QRIS dihapus. Halaman pembayaran kembali memakai barcode.");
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
            Kelola profil usaha, anggota, keanggotaan, izin peran, dan
            preferensi kasir.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={"/profile" as never} variant="secondary" size="sm">
            Lihat profil
          </ButtonLink>
          <ButtonLink href="/home" variant="secondary" size="sm">
            Kembali ke kasir
          </ButtonLink>
        </div>
      </div>

      {/* ==================== SECTION MENU ==================== */}
      <Card>
        <CardContent className="p-2">
          <div
            role="tablist"
            aria-label="Menu pengaturan"
            className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {SECTIONS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSection(item.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-brand-600 text-white shadow-sm shadow-brand-600/20"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <p className="px-3 pb-1 pt-2 text-xs text-slate-500">
            {SECTIONS.find((item) => item.id === section)?.description}
          </p>
        </CardContent>
      </Card>

      {/* ==================== PROFIL USAHA ==================== */}
      {section === "profil-usaha" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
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

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-slate-500" />
                  Informasi usaha
                </CardTitle>
                <CardDescription>
                  Data ini dipakai pada struk dan preferensi mata uang.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-5">
                  {loadingTenant ? (
                    <p className="text-sm text-slate-500">
                      Memuat data usaha...
                    </p>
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

          <QuickLinksAside tenant={tenant} form={form} />
        </div>
      ) : null}

      {/* ==================== ANGGOTA ==================== */}
      {section === "anggota" ? <MembersSection /> : null}

      {/* ==================== KEANGGOTAAN ==================== */}
      {section === "keanggotaan" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Card>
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
                  Langganan aktif:{" "}
                  <span className="font-medium text-slate-700">
                    {subscription?.active
                      ? subscription.plan?.name ?? "Aktif"
                      : "Belum aktif"}
                  </span>
                </p>
                <ButtonLink href="/subscription" variant="secondary" size="sm">
                  Kelola langganan
                </ButtonLink>
              </div>
            </CardContent>
          </Card>

          <QuickLinksAside tenant={tenant} form={form} />
        </div>
      ) : null}

      {/* ==================== IZIN PERAN ==================== */}
      {section === "peran" ? (
        form.planTier === "advance" ? (
          <RolesSection />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-slate-500" />
                Izin peran tersedia di paket ADVANCE
              </CardTitle>
              <CardDescription>
                Aktifkan paket ADVANCE untuk membuat role khusus dan mengatur
                izin akses anggota.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button type="button" onClick={() => setSection("keanggotaan")}>
                Buka keanggotaan
              </Button>
            </CardContent>
          </Card>
        )
      ) : null}

      {/* ==================== PREFERENSI ==================== */}
      {section === "preferensi" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-6">
            <ThemeSettings />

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
                      Jika aktif, fitur scan/input barcode muncul di halaman
                      Kasir untuk menambah produk cepat. Jika nonaktif, tampilan
                      kembali ke daftar produk biasa.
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

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-slate-500" />
                  Pembayaran QRIS
                </CardTitle>
                <CardDescription>
                  Unggah gambar QRIS usaha. Gambar ini tampil di halaman
                  pembayaran saat pelanggan memilih E-Wallet / QRIS.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <input
                  ref={qrisInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleQrisFile}
                />

                {qris.image ? (
                  <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-start">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qris.image}
                      alt="Pratinjau QRIS usaha"
                      className="h-40 w-40 rounded-lg bg-white object-contain p-2 ring-1 ring-slate-200"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-sm font-medium text-slate-900">
                        Pratinjau QRIS
                      </p>
                      <p className="text-xs leading-5 text-slate-500">
                        Pastikan gambar tajam dan dapat dipindai. Pelanggan akan
                        memindai QRIS ini dari halaman pembayaran.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => qrisInputRef.current?.click()}
                        >
                          Ganti gambar
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-rose-600 hover:bg-rose-50"
                          onClick={() => setQrisRemoveOpen(true)}
                        >
                          Hapus
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => qrisInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40"
                  >
                    <Wallet className="h-6 w-6 text-slate-400" />
                    <span className="text-sm font-medium text-slate-700">
                      Unggah gambar QRIS
                    </span>
                    <span className="text-xs text-slate-500">
                      PNG, JPG, atau WEBP · maksimal 1,5 MB
                    </span>
                  </button>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="qris-merchant">Nama merchant (opsional)</Label>
                    <Input
                      id="qris-merchant"
                      value={qris.merchant}
                      onChange={(event) => {
                        setQris((current) => ({
                          ...current,
                          merchant: event.target.value,
                        }));
                        setQrisNotice(null);
                      }}
                      placeholder="Contoh: Kopi Omzetly"
                      maxLength={80}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qris-url">Atau tempel URL gambar</Label>
                    <div className="flex gap-2">
                      <Input
                        id="qris-url"
                        value={qrisUrlDraft}
                        onChange={(event) => setQrisUrlDraft(event.target.value)}
                        placeholder="https://..."
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="shrink-0"
                        onClick={useQrisUrl}
                      >
                        Pakai
                      </Button>
                    </div>
                  </div>
                </div>

                {qrisError ? (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {qrisError}
                  </p>
                ) : null}
                {qrisNotice ? (
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                    {qrisNotice}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-500">
                    Tersimpan di perangkat ini. Unggah ulang jika berganti
                    perangkat.
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => qrisInputRef.current?.click()}
                    >
                      Pilih gambar
                    </Button>
                    <Button type="button" onClick={saveQris}>
                      Simpan QRIS
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <QuickLinksAside tenant={tenant} form={form} />
        </div>
      ) : null}

      <ConfirmDialog
        open={qrisRemoveOpen}
        title="Hapus gambar QRIS?"
        description="Gambar QRIS yang tersimpan di perangkat ini akan dihapus dan halaman pembayaran kembali memakai barcode."
        confirmLabel="Ya, hapus"
        onConfirm={() => {
          removeQris();
          setQrisRemoveOpen(false);
        }}
        onCancel={() => setQrisRemoveOpen(false)}
      />
    </div>
  );
}
