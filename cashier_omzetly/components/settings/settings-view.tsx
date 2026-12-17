"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import {
  Eye,
  Loader2,
  ScanBarcode,
  ShieldCheck,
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
} from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiGet } from "@/lib/api/browser";
import {
  getCashierBarcodeEnabled,
  setCashierBarcodeEnabled,
} from "@/lib/cashier-settings";
import {
  subscriptionApi,
  type CurrentSubscription,
} from "@/lib/api/subscription";
import {
  hasFeatureAccess,
  hasFeatureCatalog,
} from "@/components/layout/nav-config";
import { initials, roleLabel } from "@/lib/format";
import {
  clearQrisSettings,
  getQrisSettings,
  QRIS_STORAGE_BUCKET,
  setQrisSettings,
  type QrisSettings,
} from "@/lib/payment-settings";
import { supabase } from "@/lib/supabase/client";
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

// ============================================================
// Constants
// ============================================================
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
      <CardContent>
        <p className="text-xs leading-relaxed text-slate-500">
          Profil akun mengikuti sesi login kasir yang sedang aktif.
        </p>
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dt className="text-slate-500">Tenant</dt>
              <dd className="truncate font-medium text-slate-900">
                {tenant?.name ?? "—"}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dt className="text-slate-500">Paket fitur</dt>
              <dd className="font-medium uppercase text-slate-900">
                {form.planTier}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dt className="text-slate-500">Mata uang</dt>
              <dd className="font-medium text-slate-900">{form.currency}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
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
  const [session, setSession] = useState<SessionState>({ status: "loading" });
  const [subscription, setSubscription] = useState<CurrentSubscription | null>(
    null,
  );
  const [tenant, setTenant] = useState<TenantRow | null>(null);
  const [form, setForm] = useState<TenantForm>(emptyForm);
  const [barcodeEnabled, setBarcodeEnabled] = useState(false);
  const [qris, setQris] = useState<QrisSettings>(emptyQris);
  const [qrisUrlDraft, setQrisUrlDraft] = useState("");
  const [qrisError, setQrisError] = useState<string | null>(null);
  const [qrisNotice, setQrisNotice] = useState<string | null>(null);
  const [qrisRemoveOpen, setQrisRemoveOpen] = useState(false);
  const [qrisUploading, setQrisUploading] = useState(false);
  const qrisInputRef = useRef<HTMLInputElement>(null);

  // Preferensi lokal (barcode + QRIS) — hanya dijalankan di client.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBarcodeEnabled(getCashierBarcodeEnabled());
      setQris(getQrisSettings());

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
      } catch {
        // Ringkasan bersifat informatif; biarkan halaman tetap bisa dipakai.
      }
    }

    void loadTenant();
    return () => {
      active = false;
    };
  }, []);

  async function handleQrisFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setQrisError("Berkas QRIS harus berupa gambar (PNG/JPG/WEBP).");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setQrisError("Ukuran gambar maksimal 3 MB.");
      return;
    }
    setQrisError(null);
    setQrisNotice("Mengunggah QRIS ke penyimpanan...");
    setQrisUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `qris/${Date.now()}-${safeName}`;
      const { error: uploadErr } = await supabase.storage
        .from(QRIS_STORAGE_BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type || "image/png" });
      if (uploadErr) {
        throw new Error(uploadErr.message || "Gagal mengunggah gambar.");
      }
      const { data: pub } = supabase.storage.from(QRIS_STORAGE_BUCKET).getPublicUrl(path);
      const publicUrl = pub?.publicUrl?.trim();
      if (!publicUrl) throw new Error("Gagal mendapatkan link gambar QRIS.");
      setQris((current) => ({ ...current, image: publicUrl }));
      try {
        setQrisSettings({ image: publicUrl, merchant: qris.merchant });
        setQrisNotice("QRIS berhasil diunggah dan disimpan. Muncul di halaman Kasir saat bayar (E-Wallet/QRIS).");
      } catch {
        setQrisNotice("Gambar terunggah. Tekan \"Simpan QRIS\" untuk menyimpan pengaturan.");
      }
    } catch (err) {
      setQrisNotice(null);
      setQrisError(err instanceof Error ? err.message : "Gagal mengunggah QRIS.");
    } finally {
      setQrisUploading(false);
    }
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
        "QRIS disimpan. Gambar akan muncul di halaman pembayaran/kasir saat pilih E-Wallet/QRIS.",
      );
      setQrisError(null);
    } catch (e) {
      setQrisError(e instanceof Error ? e.message : "Gagal menyimpan QRIS. Coba gambar lebih kecil.");
    }
  }

  function removeQris() {
    clearQrisSettings();
    setQris(emptyQris);
    setQrisUrlDraft("");
    setQrisError(null);
    setQrisNotice("QRIS dihapus. Saat pembayaran E-Wallet akan tampil barcode/default lagi.");
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* ==================== HEADER ==================== */}
      <div className="min-w-0">
        <SectionHeading>Pengaturan</SectionHeading>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
          Akun &amp; Usaha
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Kelola anggota, izin peran, dan preferensi kasir dalam satu halaman.
        </p>
      </div>

      {/* ==================== AKUN ==================== */}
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

      {/* ==================== ANGGOTA ==================== */}
      <MembersSection />

      {/* ==================== IZIN PERAN ==================== */}
      {hasFeatureCatalog(subscription?.plan?.features)
        ? hasFeatureAccess(subscription?.plan?.features, "Izin peran")
        : form.planTier === "advance" ? (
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
            <ButtonLink href={"/subscription" as never} variant="secondary">
              Lihat paket keanggotaan
            </ButtonLink>
          </CardContent>
        </Card>
      )}

      {/* ==================== PREFERENSI ==================== */}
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
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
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
                  Unggah foto/gambar QRIS usaha (disimpan ke penyimpanan aman). Gambar ini muncul besar di halaman Kasir saat metode bayar <b>E-Wallet/QRIS</b> dan pembeli bisa scan.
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
                      className="mx-auto h-56 w-56 rounded-xl bg-white object-contain p-3 ring-1 ring-slate-200 sm:mx-0"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-sm font-medium text-slate-900">
                        Pratinjau QRIS
                      </p>
                      <p className="text-xs leading-5 text-slate-500">
                        Gambar ini akan tampil besar di halaman Kasir (Checkout) saat pilihan bayar <b>E-Wallet/QRIS</b>, supaya pembeli mudah scan.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={qrisUploading}
                          onClick={() => qrisInputRef.current?.click()}
                        >
                          {qrisUploading ? "Mengunggah..." : "Ganti gambar"}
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
                    disabled={qrisUploading}
                    onClick={() => qrisInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40 disabled:opacity-60"
                  >
                    {qrisUploading ? (
                      <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                    ) : (
                      <Wallet className="h-6 w-6 text-slate-400" />
                    )}
                    <span className="text-sm font-medium text-slate-700">
                      {qrisUploading ? "Mengunggah ke penyimpanan..." : "Unggah gambar QRIS"}
                    </span>
                    <span className="text-xs text-slate-500">
                      PNG, JPG, atau WEBP · maks 3 MB (disimpan ke Supabase Storage)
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
                    Setelah diunggah, gambar disimpan di Supabase Storage dan link-nya tersimpan di perangkat (per browser). Nama merchant juga tersimpan di sini.
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={qrisUploading}
                      onClick={() => qrisInputRef.current?.click()}
                    >
                      Pilih gambar
                    </Button>
                    <Button type="button" onClick={saveQris} disabled={qrisUploading}>
                      Simpan QRIS
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

        <QuickLinksAside tenant={tenant} form={form} />
      </div>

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
