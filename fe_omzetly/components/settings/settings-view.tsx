"use client";

import { useEffect, useState } from "react";
import { Palette, Settings2, SlidersHorizontal } from "lucide-react";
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

type TabKey = "platform" | "plans" | "theme";

type PlatformConfig = {
  platformName: string;
  supportEmail: string;
  defaultTimezone: string;
  defaultCurrency: string;
  maintenanceMode: boolean;
  allowRegistration: boolean;
};

type ApiPlan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price_monthly: number;
  duration_days: number;
  features: string[] | null;
  is_active: boolean;
  is_featured: boolean;
  sort_order: number;
};

type PlanConfig = {
  id: string;
  code: string;
  name: string;
  description: string;
  priceMonthly: number;
  durationDays: number;
  features: string[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
};

function mapPlan(row: ApiPlan): PlanConfig {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description ?? "",
    priceMonthly: row.price_monthly,
    durationDays: row.duration_days,
    features: Array.isArray(row.features) ? row.features : [],
    isActive: row.is_active,
    isFeatured: row.is_featured,
    sortOrder: row.sort_order,
  };
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    cache: "no-store",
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
  if (!res.ok || payload?.success === false) {
    throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  }
  return payload?.data as T;
}

export function SettingsView() {
  const [tab, setTab] = useState<TabKey>("platform");
  const [platform, setPlatform] = useState<PlatformConfig | null>(null);
  const [plans, setPlans] = useState<PlanConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [settings, planRows] = await Promise.all([
        api<{ platform: PlatformConfig | null }>("/api/backend/platform/settings"),
        api<ApiPlan[]>("/api/backend/platform/billing/plans"),
      ]);
      if (!settings.platform) {
        throw new Error("Konfigurasi platform belum tersedia di backend.");
      }
      setPlatform(settings.platform);
      setPlans(planRows.map(mapPlan));
    } catch (e) {
      setPlatform(null);
      setPlans([]);
      setError(e instanceof Error ? e.message : "Gagal memuat pengaturan platform.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Muat data awal dari backend.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function savePlatform() {
    if (!platform) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await api("/api/backend/platform/settings/platform", {
        method: "PUT",
        body: JSON.stringify(platform),
      });
      setNotice("Konfigurasi platform disimpan.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan konfigurasi platform.");
    } finally {
      setSaving(false);
    }
  }

  async function savePlans() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await Promise.all(
        plans.map((plan) =>
          api(`/api/backend/platform/billing/plans/${encodeURIComponent(plan.id)}`, {
            method: "PATCH",
            body: JSON.stringify({
              name: plan.name,
              description: plan.description || null,
              priceMonthly: plan.priceMonthly,
              durationDays: plan.durationDays,
              features: plan.features,
              isActive: plan.isActive,
              isFeatured: plan.isFeatured,
              sortOrder: plan.sortOrder,
            }),
          }),
        ),
      );
      setNotice("Konfigurasi paket disimpan.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan konfigurasi paket.");
    } finally {
      setSaving(false);
    }
  }

  function updatePlan(id: string, patch: Partial<PlanConfig>) {
    setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  const tabs: { key: TabKey; label: string; icon: typeof Settings2 }[] = [
    { key: "platform", label: "Konfigurasi platform", icon: SlidersHorizontal },
    { key: "plans", label: "Paket", icon: Settings2 },
    { key: "theme", label: "Tema tampilan", icon: Palette },
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Keamanan & Audit</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Pengaturan platform</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">Kelola konfigurasi platform admin dan paket langganan dari data backend.</p>
      </div>

      {loading ? (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">Memuat pengaturan…</div>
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
            <CardDescription>Pengaturan umum yang tersimpan di database platform.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {platform ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="platform-name">Nama platform</Label>
                    <Input id="platform-name" value={platform.platformName} onChange={(e) => setPlatform((p) => (p ? { ...p, platformName: e.target.value } : p))} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="support-email">Email support</Label>
                    <Input id="support-email" type="email" value={platform.supportEmail} onChange={(e) => setPlatform((p) => (p ? { ...p, supportEmail: e.target.value } : p))} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="default-timezone">Timezone default</Label>
                    <select id="default-timezone" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={platform.defaultTimezone} onChange={(e) => setPlatform((p) => (p ? { ...p, defaultTimezone: e.target.value } : p))}>
                      <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                      <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                      <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="default-currency">Mata uang default</Label>
                    <select id="default-currency" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={platform.defaultCurrency} onChange={(e) => setPlatform((p) => (p ? { ...p, defaultCurrency: e.target.value } : p))}>
                      <option value="IDR">IDR - Rupiah</option>
                      <option value="USD">USD - US Dollar</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
                    <input type="checkbox" className="mt-1 h-4 w-4" checked={platform.allowRegistration} onChange={(e) => setPlatform((p) => (p ? { ...p, allowRegistration: e.target.checked } : p))} />
                    <div>
                      <p className="text-sm font-medium text-slate-900">Izinkan registrasi baru</p>
                      <p className="mt-0.5 text-xs text-slate-500">Pengguna baru dapat mendaftar workspace/tenant.</p>
                    </div>
                  </label>
                  <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
                    <input type="checkbox" className="mt-1 h-4 w-4" checked={platform.maintenanceMode} onChange={(e) => setPlatform((p) => (p ? { ...p, maintenanceMode: e.target.checked } : p))} />
                    <div>
                      <p className="text-sm font-medium text-slate-900">Mode maintenance</p>
                      <p className="mt-0.5 text-xs text-slate-500">Batasi akses pengguna saat pemeliharaan platform.</p>
                    </div>
                  </label>
                </div>

                <div className="flex justify-end">
                  <Button type="button" onClick={() => void savePlatform()} disabled={saving}>{saving ? "Menyimpan..." : "Simpan konfigurasi"}</Button>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                Konfigurasi platform belum tersedia. Muat ulang halaman untuk mencoba lagi.
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {tab === "plans" ? (
        <Card>
          <CardHeader>
            <CardTitle>Konfigurasi paket</CardTitle>
            <CardDescription>Paket diambil langsung dari billing backend.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {plans.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                Belum ada paket langganan di database.
              </div>
            ) : (
              plans.map((plan) => (
                <div key={plan.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-base font-semibold text-slate-900">{plan.name}</p>
                        <Badge tone={plan.isActive ? "success" : "neutral"}>{plan.isActive ? "Aktif" : "Nonaktif"}</Badge>
                        <Badge tone="info">{plan.code.toUpperCase()}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">{plan.description || "Tanpa deskripsi"}</p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" className="h-4 w-4" checked={plan.isActive} onChange={(e) => updatePlan(plan.id, { isActive: e.target.checked })} />
                      Paket aktif
                    </label>
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor={`plan-name-${plan.id}`}>Nama paket</Label>
                      <Input id={`plan-name-${plan.id}`} value={plan.name} onChange={(e) => updatePlan(plan.id, { name: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`plan-price-${plan.id}`}>Harga bulanan (IDR)</Label>
                      <Input id={`plan-price-${plan.id}`} type="number" min={0} value={plan.priceMonthly} onChange={(e) => updatePlan(plan.id, { priceMonthly: Number(e.target.value || 0) })} />
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    <Label htmlFor={`plan-desc-${plan.id}`}>Deskripsi</Label>
                    <Input id={`plan-desc-${plan.id}`} value={plan.description} onChange={(e) => updatePlan(plan.id, { description: e.target.value })} />
                  </div>
                </div>
              ))
            )}
            <div className="flex justify-end">
              <Button type="button" onClick={() => void savePlans()} disabled={saving || plans.length === 0}>{saving ? "Menyimpan..." : "Simpan paket"}</Button>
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
