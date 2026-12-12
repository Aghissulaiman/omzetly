"use client";

import { useEffect, useState } from "react";
import { Flag, Palette, Settings2, Shield, SlidersHorizontal } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@/components/ui";
import { redirectToLogin } from "@/lib/api/proxy";
import { ThemeSettings } from "./theme-settings";

type TabKey = "platform" | "plans" | "flags" | "theme";

type PlatformConfig = {
  platformName: string;
  supportEmail: string;
  defaultTimezone: string;
  defaultCurrency: string;
  maintenanceMode: boolean;
  allowRegistration: boolean;
};

type PlanConfig = {
  code: "lite" | "advance";
  name: string;
  priceMonthly: number;
  description: string;
  isActive: boolean;
};

type FeatureFlag = {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
};

const DEFAULT_PLATFORM: PlatformConfig = {
  platformName: "Omzetly",
  supportEmail: "support@omzetly.id",
  defaultTimezone: "Asia/Jakarta",
  defaultCurrency: "IDR",
  maintenanceMode: false,
  allowRegistration: true,
};

const DEFAULT_PLANS: PlanConfig[] = [
  { code: "lite", name: "Lite", priceMonthly: 49000, description: "Paket dasar untuk operasional kasir dan stok sederhana.", isActive: true },
  { code: "advance", name: "Advance", priceMonthly: 149000, description: "Paket lengkap untuk operasional, laporan, dan traceability.", isActive: true },
];

const DEFAULT_FLAGS: FeatureFlag[] = [
  { key: "reports_v2", label: "Reports v2", description: "Tampilan laporan baru untuk admin dan owner.", enabled: true },
  { key: "ticket_thread", label: "Ticket thread", description: "Thread balasan dan catatan internal pada tiket support.", enabled: true },
  { key: "announcement_scheduler", label: "Announcement scheduler", description: "Jadwalkan pengumuman massal ke audiens tertentu.", enabled: true },
  { key: "tenant_impersonation", label: "Tenant impersonation", description: "Izinkan admin support login sebagai user untuk investigasi.", enabled: false },
  { key: "maintenance_banner", label: "Maintenance banner", description: "Tampilkan banner maintenance ke seluruh pengguna.", enabled: false },
];

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, cache: "no-store", headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  if (res.status === 401) { redirectToLogin(); throw new Error("Sesi berakhir."); }
  const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: { message?: string } } | null;
  if (!res.ok || payload?.success === false) throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  return (payload?.data ?? (payload as unknown as T)) as T;
}

export function SettingsView() {
  const [tab, setTab] = useState<TabKey>("platform");
  const [platform, setPlatform] = useState<PlatformConfig>(DEFAULT_PLATFORM);
  const [plans, setPlans] = useState<PlanConfig[]>(DEFAULT_PLANS);
  const [flags, setFlags] = useState<FeatureFlag[]>(DEFAULT_FLAGS);
  const [source, setSource] = useState<"demo" | "api">("demo");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const data = await api<{ platform?: PlatformConfig; plans?: PlanConfig[]; flags?: FeatureFlag[] }>("/api/backend/admin/settings");
        if (!active) return;
        if (data.platform) setPlatform({ ...DEFAULT_PLATFORM, ...data.platform });
        if (Array.isArray(data.plans) && data.plans.length) setPlans(data.plans);
        if (Array.isArray(data.flags) && data.flags.length) setFlags(data.flags);
        setSource("api");
      } catch {
        // Gunakan default lokal bila endpoint belum tersedia.
      }
    })();
    return () => { active = false; };
  }, []);

  async function savePlatform() {
    setSaving(true); setError(null); setNotice(null);
    try {
      await api("/api/backend/admin/settings/platform", { method: "PUT", body: JSON.stringify(platform) });
      setNotice("Konfigurasi platform disimpan.");
      setSource("api");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan konfigurasi platform.");
    } finally { setSaving(false); }
  }

  async function savePlans() {
    setSaving(true); setError(null); setNotice(null);
    try {
      await api("/api/backend/admin/settings/plans", { method: "PUT", body: JSON.stringify({ plans }) });
      setNotice("Konfigurasi paket disimpan.");
      setSource("api");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan konfigurasi paket.");
    } finally { setSaving(false); }
  }

  async function saveFlags() {
    setSaving(true); setError(null); setNotice(null);
    try {
      await api("/api/backend/admin/settings/feature-flags", { method: "PUT", body: JSON.stringify({ flags }) });
      setNotice("Feature flags disimpan.");
      setSource("api");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan feature flags.");
    } finally { setSaving(false); }
  }

  function updatePlan(code: PlanConfig["code"], patch: Partial<PlanConfig>) {
    setPlans((prev) => prev.map((p) => (p.code === code ? { ...p, ...patch } : p)));
  }
  function toggleFlag(key: string) {
    setFlags((prev) => prev.map((f) => (f.key === key ? { ...f, enabled: !f.enabled } : f)));
  }

  const tabs: { key: TabKey; label: string; icon: typeof Settings2 }[] = [
    { key: "platform", label: "Konfigurasi platform", icon: SlidersHorizontal },
    { key: "plans", label: "Paket", icon: Settings2 },
    { key: "flags", label: "Feature flags", icon: Flag },
    { key: "theme", label: "Tema tampilan", icon: Palette },
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Keamanan & Audit</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Pengaturan platform</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">Kelola konfigurasi platform admin, paket langganan, dan feature flags.</p>
      </div>

      {source === "demo" ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Menampilkan konfigurasi default lokal karena endpoint settings admin belum terhubung. Perubahan akan dicoba disimpan ke backend saat tombol simpan ditekan.
        </div>
      ) : null}
      {notice ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div> : null}
      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button key={t.key} type="button" onClick={() => setTab(t.key)} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${active ? "bg-brand-600 text-white shadow-sm" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "platform" ? (
        <Card>
          <CardHeader>
            <CardTitle>Konfigurasi platform</CardTitle>
            <CardDescription>Pengaturan umum yang berlaku untuk console admin dan perilaku platform.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="platform-name">Nama platform</Label>
                <Input id="platform-name" value={platform.platformName} onChange={(e) => setPlatform((p) => ({ ...p, platformName: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="support-email">Email support</Label>
                <Input id="support-email" type="email" value={platform.supportEmail} onChange={(e) => setPlatform((p) => ({ ...p, supportEmail: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="default-timezone">Timezone default</Label>
                <select id="default-timezone" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={platform.defaultTimezone} onChange={(e) => setPlatform((p) => ({ ...p, defaultTimezone: e.target.value }))}>
                  <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                  <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                  <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="default-currency">Mata uang default</Label>
                <select id="default-currency" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={platform.defaultCurrency} onChange={(e) => setPlatform((p) => ({ ...p, defaultCurrency: e.target.value }))}>
                  <option value="IDR">IDR - Rupiah</option>
                  <option value="USD">USD - US Dollar</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
                <input type="checkbox" className="mt-1 h-4 w-4" checked={platform.allowRegistration} onChange={(e) => setPlatform((p) => ({ ...p, allowRegistration: e.target.checked }))} />
                <div>
                  <p className="text-sm font-medium text-slate-900">Izinkan registrasi baru</p>
                  <p className="mt-0.5 text-xs text-slate-500">Pengguna baru dapat mendaftar workspace/tenant.</p>
                </div>
              </label>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
                <input type="checkbox" className="mt-1 h-4 w-4" checked={platform.maintenanceMode} onChange={(e) => setPlatform((p) => ({ ...p, maintenanceMode: e.target.checked }))} />
                <div>
                  <p className="text-sm font-medium text-slate-900">Mode maintenance</p>
                  <p className="mt-0.5 text-xs text-slate-500">Batasi akses pengguna saat pemeliharaan platform.</p>
                </div>
              </label>
            </div>

            <div className="flex justify-end">
              <Button type="button" onClick={() => void savePlatform()} disabled={saving}>{saving ? "Menyimpan..." : "Simpan konfigurasi"}</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === "plans" ? (
        <Card>
          <CardHeader>
            <CardTitle>Konfigurasi paket</CardTitle>
            <CardDescription>Atur paket yang tersedia untuk tenant. Perubahan harga/detail paket sebaiknya tersinkron dengan billing backend.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {plans.map((plan) => (
              <div key={plan.code} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-base font-semibold text-slate-900">{plan.name}</p>
                      <Badge tone={plan.isActive ? "success" : "neutral"}>{plan.isActive ? "Aktif" : "Nonaktif"}</Badge>
                      <Badge tone="info">{plan.code.toUpperCase()}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">{plan.description}</p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" className="h-4 w-4" checked={plan.isActive} onChange={(e) => updatePlan(plan.code, { isActive: e.target.checked })} />
                    Paket aktif
                  </label>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor={`plan-name-${plan.code}`}>Nama paket</Label>
                    <Input id={`plan-name-${plan.code}`} value={plan.name} onChange={(e) => updatePlan(plan.code, { name: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`plan-price-${plan.code}`}>Harga bulanan (IDR)</Label>
                    <Input id={`plan-price-${plan.code}`} type="number" min={0} value={plan.priceMonthly} onChange={(e) => updatePlan(plan.code, { priceMonthly: Number(e.target.value || 0) })} />
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <Label htmlFor={`plan-desc-${plan.code}`}>Deskripsi</Label>
                  <Input id={`plan-desc-${plan.code}`} value={plan.description} onChange={(e) => updatePlan(plan.code, { description: e.target.value })} />
                </div>
              </div>
            ))}
            <div className="flex justify-end">
              <Button type="button" onClick={() => void savePlans()} disabled={saving}>{saving ? "Menyimpan..." : "Simpan paket"}</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === "flags" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Shield className="h-4 w-4" /> Feature flags</CardTitle>
            <CardDescription>Nyalakan/matikan fitur platform secara bertahap. Gunakan dengan hati-hati karena berdampak ke pengguna.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {flags.map((flag) => (
              <div key={flag.key} className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{flag.label}</p>
                    <Badge tone={flag.enabled ? "success" : "neutral"}>{flag.enabled ? "ON" : "OFF"}</Badge>
                    <span className="font-mono text-[11px] text-slate-400">{flag.key}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{flag.description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={flag.enabled}
                  aria-label={`Toggle ${flag.label}`}
                  onClick={() => toggleFlag(flag.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${flag.enabled ? "bg-brand-600" : "bg-slate-300"}`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition ${flag.enabled ? "translate-x-5" : "translate-x-1"}`} />
                </button>
              </div>
            ))}
            <div className="flex justify-end pt-2">
              <Button type="button" onClick={() => void saveFlags()} disabled={saving}>{saving ? "Menyimpan..." : "Simpan feature flags"}</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === "theme" ? (
        <div className="space-y-4">
          <ThemeSettings />
          <p className="text-xs text-slate-500">
            Pengaturan tema disimpan di perangkat ini dan langsung berlaku di
            seluruh halaman console admin.
          </p>
        </div>
      ) : null}
    </div>
  );
}
