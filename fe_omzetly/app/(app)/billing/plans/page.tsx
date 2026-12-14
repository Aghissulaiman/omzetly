"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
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
import { Banner, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatCurrency } from "@/lib/format";
import { ArrowLeft, Check, Package, Plus, RefreshCw, ShieldCheck } from "lucide-react";

type BillingPlan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMonthly: number;
  durationDays: number;
  features: string[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
  subscriberCount: number;
  maxPurchasesPerTenant: number | null;
};

type FormState = {
  code: string;
  name: string;
  description: string;
  priceMonthly: string;
  durationDays: string;
  features: string[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: string;
  maxPurchasesPerTenant: string;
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
  subscriber_count?: number;
  max_purchases_per_tenant?: number | null;
};

type AdminRole = "superadmin" | "admin" | "support" | "finance" | "viewer";

function toAdminRole(value?: string | null): AdminRole {
  const v = (value ?? "").toLowerCase();
  if (v === "superadmin" || v === "super_admin" || v === "platform_admin") return "superadmin";
  if (v === "admin" || v === "owner") return "admin";
  if (v === "support" || v === "cs") return "support";
  if (v === "finance" || v === "billing") return "finance";
  if (v === "viewer" || v === "auditor") return "viewer";
  return "admin";
}

function canManageBilling(role: AdminRole) {
  return role === "superadmin" || role === "finance";
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    credentials: "include",
    cache: "no-store",
  });
  const payload = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string };
  } | null;
  if (res.status === 401) {
    redirectToLogin();
    throw new Error("Sesi sudah berakhir. Silakan masuk kembali.");
  }
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  }
  return payload.data as T;
}

function mapPlan(row: ApiPlan): BillingPlan {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    priceMonthly: Number(row.price_monthly ?? 0),
    durationDays: Number(row.duration_days ?? 30),
    features: Array.isArray(row.features) ? row.features : [],
    isActive: !!row.is_active,
    isFeatured: !!row.is_featured,
    sortOrder: Number(row.sort_order ?? 0),
    subscriberCount: Number(row.subscriber_count ?? 0),
    maxPurchasesPerTenant:
      row.max_purchases_per_tenant == null ? null : Number(row.max_purchases_per_tenant),
  };
}

const FEATURE_CATALOG: { id: string; group: string; items: string[] }[] = [
  { id: "utama", group: "Utama", items: ["Dashboard"] },
  {
    id: "kasir",
    group: "Kasir & Pesanan",
    items: ["Kasir", "Pesanan", "Reservasi", "Riwayat Penjualan", "Cek Stok Cepat"],
  },
  {
    id: "operasional",
    group: "Operasional & Inventori",
    items: ["Penerimaan barang", "Purchase order", "Saldo stok", "Mutasi stok", "Waste"],
  },
  {
    id: "master-data",
    group: "Master Data",
    items: [
      "Produk",
      "Kategori",
      "Resep",
      "Ingredient",
      "Satuan",
      "Konversi satuan",
      "Supplier",
      "Lokasi",
      "Cabang",
      "Stok menipis",
    ],
  },
  {
    id: "laporan",
    group: "Laporan & Analitik",
    items: [
      "Laporan Utama",
      "Omzet harian",
      "Produk terlaris",
      "Detail Penjualan",
      "Margin produk",
      "Valuasi stok",
      "Arus kas",
      "Biaya",
      "Kategori biaya",
      "Forecast",
      "Kalkulator",
      "Rekomendasi",
      "Audit log",
    ],
  },
  {
    id: "traceability",
    group: "Traceability",
    items: ["Batch", "Sertifikasi", "Komposisi batch", "QR token"],
  },
  {
    id: "toko",
    group: "Sistem & Pengaturan",
    items: ["Profil Toko", "Printer", "Chat"],
  },
  {
    id: "pengaturan",
    group: "Pengaturan",
    items: ["Profil usaha", "Anggota", "Keanggotaan", "Izin peran"],
  },
];


const emptyForm: FormState = {
  code: "",
  name: "",
  description: "",
  priceMonthly: "",
  durationDays: "30",
  features: [],
  isActive: true,
  isFeatured: false,
  sortOrder: "0",
  maxPurchasesPerTenant: "",
};
export default function BillingPlansPage() {
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [role, setRole] = useState<AdminRole>("admin");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const canManage = canManageBilling(role);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const planList = await api<ApiPlan[]>("/api/backend/platform/billing/plans");
      setPlans((planList ?? []).map(mapPlan));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat paket langganan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store", credentials: "include" });
        const data = (await res.json().catch(() => null)) as { user?: { role?: string; platformRole?: string } } | null;
        const sessionRole = data?.user?.platformRole ?? data?.user?.role;
        if (active && sessionRole) setRole(toAdminRole(sessionRole));
      } catch {
        /* fallback */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    // Muat daftar paket awal.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
    setOpenGroups({});
  }

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setOpenGroups({});
    setShowForm(true);
    setNotice(null);
    setError(null);
  }

  function startEdit(plan: BillingPlan) {
    setEditingId(plan.id);
    const features = Array.isArray(plan.features) ? plan.features : [];
    setForm({
      code: plan.code,
      name: plan.name,
      description: plan.description ?? "",
      priceMonthly: String(plan.priceMonthly),
      durationDays: String(plan.durationDays),
      features,
      isActive: plan.isActive,
      isFeatured: plan.isFeatured,
      sortOrder: String(plan.sortOrder),
      maxPurchasesPerTenant: plan.maxPurchasesPerTenant == null ? "" : String(plan.maxPurchasesPerTenant),
    });
    // Buka grup yang sudah punya fitur terpilih agar langsung terlihat.
    const open: Record<string, boolean> = {};
    for (const g of FEATURE_CATALOG) {
      if (g.items.some((f) => features.includes(f))) open[g.id] = true;
    }
    setOpenGroups(open);
    setShowForm(true);
    setNotice(null);
    setError(null);
  }

  function toggleFeature(feature: string) {
    setForm((cur) => {
      const exists = cur.features.includes(feature);
      return {
        ...cur,
        features: exists ? cur.features.filter((f) => f !== feature) : [...cur.features, feature],
      };
    });
  }

  function toggleGroup(groupId: string) {
    setOpenGroups((cur) => ({ ...cur, [groupId]: !cur[groupId] }));
  }

  function toggleGroupAll(items: string[], checked: boolean) {
    setForm((cur) => {
      const without = cur.features.filter((f) => !items.includes(f));
      return { ...cur, features: checked ? [...without, ...items] : without };
    });
  }



  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage) {
      setError("Hanya superadmin/finance yang bisa mengelola paket.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const body = {
        code: form.code.trim(),
        name: form.name.trim(),
        description: form.description.trim() || null,
        priceMonthly: Number(form.priceMonthly) || 0,
        durationDays: Math.max(1, Math.round(Number(form.durationDays) || 30)),
        features: form.features.filter((f) => f.trim()),
        isActive: form.isActive,
        isFeatured: form.isFeatured,
        sortOrder: Math.max(0, Math.round(Number(form.sortOrder) || 0)),
        maxPurchasesPerTenant:
          form.maxPurchasesPerTenant.trim() === ""
            ? null
            : Math.max(1, Math.round(Number(form.maxPurchasesPerTenant) || 1)),
      };

      if (editingId) {
        await api(`/api/backend/platform/billing/plans/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        setNotice("Paket berhasil diperbarui.");
      } else {
        await api("/api/backend/platform/billing/plans", {
          method: "POST",
          body: JSON.stringify(body),
        });
        setNotice("Paket berhasil dibuat.");
      }
      resetForm();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan paket.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(plan: BillingPlan) {
    if (!canManage) return;
    setError(null);
    try {
      await api(`/api/backend/platform/billing/plans/${plan.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !plan.isActive }),
      });
      setNotice(`Paket ${plan.name} ${!plan.isActive ? "diaktifkan" : "dinonaktifkan"}.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah status paket.");
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Langganan & keuangan"
        title="Detail paket langganan"
        description="Kelola paket langganan, harga, dan fitur/izin yang bisa diakses pada tiap paket."
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/billing"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" /> Kembali
            </Link>
            <Button type="button" variant="secondary" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button type="button" onClick={startCreate} disabled={!canManage}>
              <Plus className="h-4 w-4" /> Buat paket baru
            </Button>
          </div>
        }
      />

      {error && <Banner tone="danger">{error}</Banner>}
      {notice && <Banner tone="success">{notice}</Banner>}
      {!canManage ? (
        <Banner tone="warning">Mode lihat saja. Hanya superadmin/finance yang bisa membuat atau mengubah paket.</Banner>
      ) : null}

      {showForm ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>{editingId ? "Edit paket langganan" : "Buat paket langganan baru"}</CardTitle>
                <CardDescription>
                  Atur harga dan fitur/izin yang bisa dibuka oleh tenant pada paket ini.
                </CardDescription>
              </div>
              <Button type="button" variant="ghost" onClick={resetForm} disabled={saving}>
                Batal
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="plan-code">Kode paket</Label>
                  <Input
                    id="plan-code"
                    value={form.code}
                    onChange={(e) => setForm((c) => ({ ...c, code: e.target.value }))}
                    placeholder="mis. pro_monthly"
                    disabled={!!editingId}
                    required
                  />
                  <p className="text-xs text-slate-500">Huruf kecil, angka, underscore, atau strip.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-name">Nama paket</Label>
                  <Input
                    id="plan-name"
                    value={form.name}
                    onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))}
                    placeholder="mis. Pro"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-price">Harga (IDR)</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-500">Rp</span>
                    <Input
                      id="plan-price"
                      type="number"
                      min="0"
                      step="1000"
                      value={form.priceMonthly}
                      onChange={(e) => setForm((c) => ({ ...c, priceMonthly: e.target.value }))}
                      placeholder="149000"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-duration">Lama berlaku (hari)</Label>
                  <Input
                    id="plan-duration"
                    type="number"
                    min="1"
                    value={form.durationDays}
                    onChange={(e) => setForm((c) => ({ ...c, durationDays: e.target.value }))}
                    placeholder="30"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-sort">Urutan tampilan</Label>
                  <Input
                    id="plan-sort"
                    type="number"
                    min="0"
                    value={form.sortOrder}
                    onChange={(e) => setForm((c) => ({ ...c, sortOrder: e.target.value }))}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-max-purchases">Batas beli per akun</Label>
                  <Input
                    id="plan-max-purchases"
                    type="number"
                    min="1"
                    value={form.maxPurchasesPerTenant}
                    onChange={(e) => setForm((c) => ({ ...c, maxPurchasesPerTenant: e.target.value }))}
                    placeholder="Kosong = tanpa batas"
                  />
                  <p className="text-[11px] text-slate-500">Contoh: isi 1 agar paket (mis. Free) hanya bisa dibeli 1x per akun.</p>
                </div>
                <div className="space-y-2 sm:col-span-2 xl:col-span-1">
                  <Label htmlFor="plan-desc">Deskripsi (opsional)</Label>
                  <Input
                    id="plan-desc"
                    value={form.description}
                    onChange={(e) => setForm((c) => ({ ...c, description: e.target.value }))}
                    placeholder="Deskripsi singkat paket"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 text-brand-600" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Izin fitur paket (sesuai menu cashier)</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Pilih menu/fitur yang boleh dibuka pada paket ini. Klik nama grup (hamburger) untuk lihat isinya.
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {FEATURE_CATALOG.map((group) => {
                    const selectedCount = group.items.filter((f) => form.features.includes(f)).length;
                    const allSelected = selectedCount === group.items.length;
                    const isOpen = !!openGroups[group.id];
                    return (
                      <div key={group.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50">
                          <button
                            type="button"
                            onClick={() => toggleGroup(group.id)}
                            className="flex min-w-0 flex-1 items-center gap-3 py-1 text-left"
                            aria-expanded={isOpen}
                          >
                            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                              {/* ikon hamburger */}
                              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                <path d="M4 7h16M4 12h16M4 17h16" />
                              </svg>
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold text-slate-900">{group.group}</span>
                              <span className="block text-xs text-slate-500">
                                {selectedCount}/{group.items.length} fitur diizinkan
                              </span>
                            </span>
                            <svg
                              viewBox="0 0 24 24"
                              className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`}
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                            >
                              <path d="M6 9l6 6 6-6" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleGroupAll(group.items, !allSelected)}
                            className={`inline-flex shrink-0 items-center rounded-md border px-2 py-1 text-[11px] font-medium ${
                              allSelected
                                ? "border-brand-200 bg-brand-50 text-brand-700"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {allSelected ? "Lepas semua" : "Pilih semua"}
                          </button>
                        </div>

                        {isOpen ? (
                          <div className="border-t border-slate-100 bg-slate-50/50 px-3 py-3">
                            <div className="grid gap-2 sm:grid-cols-2">
                              {group.items.map((feature) => {
                                const checked = form.features.includes(feature);
                                return (
                                  <label key={feature} className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-white">
                                    <input
                                      type="checkbox"
                                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600"
                                      checked={checked}
                                      onChange={() => toggleFeature(feature)}
                                    />
                                    <span>{feature}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((c) => ({ ...c, isActive: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  <span className="text-sm text-slate-700">Aktifkan paket</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm((c) => ({ ...c, isFeatured: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  <span className="text-sm text-slate-700">Tandai populer</span>
                </label>
              </div>

              <div className="flex items-center gap-3">
                <Button type="submit" disabled={saving || !canManage}>
                  {saving ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Buat paket"}
                </Button>
                <Button type="button" variant="ghost" onClick={resetForm} disabled={saving}>
                  Batal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Daftar paket langganan</CardTitle>
              <CardDescription>Pilih paket untuk melihat detail atau mengedit harga dan fiturnya.</CardDescription>
            </div>
            <Badge tone="neutral">{plans.length} paket</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat...</p>
          ) : plans.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center">
              <Package className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-900">Belum ada paket langganan</p>
              <p className="mt-1 text-sm text-slate-500">Buat paket pertama agar tenant bisa berlangganan.</p>
              <div className="mt-4">
                <Button type="button" onClick={startCreate} disabled={!canManage}>
                  <Plus className="h-4 w-4" /> Buat paket baru
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-4 transition ${
                    plan.isActive ? "border-slate-200 bg-white" : "border-slate-100 bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">{plan.name}</p>
                        <Badge tone={plan.isFeatured ? "info" : "neutral"}>{plan.code}</Badge>
                        {plan.isFeatured ? <Badge tone="info">Populer</Badge> : null}
                        {!plan.isActive ? <Badge tone="danger">Nonaktif</Badge> : null}
                      </div>
                      {plan.description ? <p className="mt-1 text-sm text-slate-600">{plan.description}</p> : null}
                    </div>
                    <p className="shrink-0 text-lg font-bold text-slate-900">
                      {plan.priceMonthly <= 0 ? "Gratis" : formatCurrency(plan.priceMonthly)}
                    </p>
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    {plan.subscriberCount} pelanggan · berlaku {plan.durationDays} hari · {plan.maxPurchasesPerTenant == null ? "beli: tanpa batas" : `beli: maks ${plan.maxPurchasesPerTenant}x / akun`}
                  </p>

                  <div className="mt-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fitur / izin</p>
                    {plan.features.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">Belum ada fitur diatur.</p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {plan.features.map((feature) => (
                          <span
                            key={feature}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                          >
                            <Check className="h-3 w-3 text-emerald-600" />
                            {feature}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <Button type="button" variant="secondary" size="sm" onClick={() => startEdit(plan)} disabled={!canManage}>
                      Edit paket
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleToggleActive(plan)}
                      disabled={!canManage || saving}
                    >
                      {plan.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
