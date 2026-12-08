"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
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
import { formatCurrency, formatDate } from "@/lib/format";
import { Clock3, Plus, ReceiptText, RefreshCw } from "lucide-react";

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
  createdAt: string;
  updatedAt: string;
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
};

type InvoiceRow = {
  id: string;
  number: string;
  tenantName: string;
  planName: string | null;
  planCode: string | null;
  amount: number;
  status: string;
  issuedAt: string;
  dueAt: string | null;
  paidAt: string | null;
  midtransOrderId: string | null;
};

type SubscriptionRow = {
  id: string;
  tenantName: string;
  planName: string;
  priceAmount: number | null;
  status: string;
  startedAt: string;
  currentPeriodEnd: string | null;
  daysRemaining: number | null;
};

type BillingSummary = {
  mrr: number;
  arr: number;
  activeSubscriptions: number;
  trialingSubscriptions: number;
  pastDueSubscriptions: number;
  canceledSubscriptions: number;
  pendingSubscriptions: number;
  expiredSubscriptions: number;
  paidRevenue: number;
  outstanding: number;
  unpaidInvoices: number;
  paidInvoices: number;
  revenue: Array<{ month: string; revenue: number; invoices: number }>;
  plans: BillingPlan[];
  invoiceStatus: Record<string, { count: number; amount: number }>;
};

function statusBadge(status: string) {
  const map: Record<
    string,
    { tone: "success" | "warning" | "danger" | "neutral"; label: string }
  > = {
    paid: { tone: "success", label: "Lunas" },
    unpaid: { tone: "warning", label: "Belum dibayar" },
    void: { tone: "neutral", label: "Dibatalkan" },
    refunded: { tone: "danger", label: "Dikembalikan" },
    draft: { tone: "neutral", label: "Draft" },
    active: { tone: "success", label: "Aktif" },
    past_due: { tone: "danger", label: "Terlambat" },
    canceled: { tone: "neutral", label: "Dibatalkan" },
    expired: { tone: "neutral", label: "Kedaluwarsa" },
    pending: { tone: "warning", label: "Pending" },
    trialing: { tone: "warning", label: "Coba gratis" },
  };
  const info = map[status] ?? { tone: "neutral", label: status };
  return <Badge tone={info.tone}>{info.label}</Badge>;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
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

export default function BillingPage() {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({
    code: "",
    name: "",
    description: "",
    priceMonthly: "",
    durationDays: "30",
    features: [],
    isActive: true,
    isFeatured: false,
    sortOrder: "0",
  });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [summ, planList, invoiceList, subList] = await Promise.all([
        api<BillingSummary>("/api/backend/billing/summary"),
        api<BillingPlan[]>("/api/backend/billing/plans"),
        api<InvoiceRow[]>("/api/backend/billing/invoices?limit=100"),
        api<SubscriptionRow[]>("/api/backend/billing/subscriptions?limit=100"),
      ]);
      setSummary(summ);
      setPlans(planList ?? []);
      setInvoices(invoiceList ?? []);
      setSubscriptions(subList ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data billing.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void load().then(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  function resetForm() {
    setForm({
      code: "",
      name: "",
      description: "",
      priceMonthly: "",
      durationDays: "30",
      features: [],
      isActive: true,
      isFeatured: false,
      sortOrder: "0",
    });
    setEditingId(null);
  }

  function startEdit(plan: BillingPlan) {
    setEditingId(plan.id);
    setForm({
      code: plan.code,
      name: plan.name,
      description: plan.description ?? "",
      priceMonthly: String(plan.priceMonthly),
      durationDays: String(plan.durationDays),
      features: Array.isArray(plan.features) ? plan.features : [],
      isActive: plan.isActive,
      isFeatured: plan.isFeatured,
      sortOrder: String(plan.sortOrder),
    });
    setNotice(null);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
        features: form.features.filter((f: string) => f.trim()),
        isActive: form.isActive,
        isFeatured: form.isFeatured,
        sortOrder: Math.max(0, Math.round(Number(form.sortOrder) || 0)),
      };

      if (editingId) {
        await api(`/api/backend/billing/plans/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        setNotice("Paket berhasil diperbarui.");
      } else {
        await api("/api/backend/billing/plans", {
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
    setError(null);
    try {
      await api(`/api/backend/billing/plans/${plan.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !plan.isActive }),
      });
      setNotice(
        `Paket ${plan.name} ${!plan.isActive ? "diaktifkan" : "dinonaktifkan"}.`,
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah status paket.");
    }
  }

  const activePlanCount = useMemo(
    () => plans.filter((p) => p.isActive).length,
    [plans],
  );

  const mrr = summary?.mrr ?? 0;
  const paidRevenue = summary?.paidRevenue ?? 0;
  const outstanding = summary?.outstanding ?? 0;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
          Langganan & Keuangan
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Paket & invoice
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Pantau pendapatan langganan, kelola paket, invoice, dan riwayat
          pembayaran.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      {/* Kartu ringkasan */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Pendapatan bulanan
            </p>
            <p className="mt-1 text-2xl font-bold text-brand-700">
              {formatCurrency(mrr)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              MRR dari langganan aktif
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Pendapatan tahunan
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {formatCurrency(summary?.arr ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500">MRR × 12</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Langganan aktif
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {summary?.activeSubscriptions ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary?.trialingSubscriptions ?? 0} coba gratis
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Tertunggak
            </p>
            <p className="mt-1 text-2xl font-bold text-amber-700">
              {formatCurrency(outstanding)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Belum dibayar + dibatalkan
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Paket aktif
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {activePlanCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Dari {plans.length} paket
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        {/* Daftar invoice */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-slate-500" />
                <CardTitle>Invoice terbaru</CardTitle>
              </div>
              <Badge tone="neutral">{invoices.length} invoice</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-slate-500">Memuat...</p>
            ) : invoices.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada invoice.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-3">Invoice</th>
                      <th className="py-2 pr-3">Tenant</th>
                      <th className="py-2 pr-3">Paket</th>
                      <th className="py-2 pr-3 text-right">Jumlah</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">
                          {inv.number}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {inv.tenantName}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {inv.planName ?? "-"}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-medium">
                          {formatCurrency(inv.amount)}
                        </td>
                        <td className="py-2.5 pr-3">
                          {statusBadge(inv.status)}
                        </td>
                        <td className="py-2.5 text-right text-slate-500">
                          {formatDate(inv.issuedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Manajemen paket */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle>
                    {editingId ? "Edit paket" : "Buat paket baru"}
                  </CardTitle>
                  <CardDescription>
                    {editingId
                      ? "Perbarui kode, nama, harga, dan status paket ini."
                      : "Key memakai huruf kecil, angka, underscore, atau strip."}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Batal
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="plan-code">Kode paket</Label>
                    <Input
                      id="plan-code"
                      value={form.code}
                      onChange={(e) =>
                        setForm((c) => ({ ...c, code: e.target.value }))
                      }
                      placeholder="mis. pro_trial"
                      disabled={!!editingId}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-name">Nama paket</Label>
                    <Input
                      id="plan-name"
                      value={form.name}
                      onChange={(e) =>
                        setForm((c) => ({ ...c, name: e.target.value }))
                      }
                      placeholder="mis. Pro Trial"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-desc">Deskripsi (opsional)</Label>
                    <Input
                      id="plan-desc"
                      value={form.description}
                      onChange={(e) =>
                        setForm((c) => ({ ...c, description: e.target.value }))
                      }
                      placeholder="Deskripsi singkat paket"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-price">Harga</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-500">
                        Rp
                      </span>
                      <Input
                        id="plan-price"
                        type="number"
                        min="0"
                        step="1000"
                        value={form.priceMonthly}
                        onChange={(e) =>
                          setForm((c) => ({
                            ...c,
                            priceMonthly: e.target.value,
                          }))
                        }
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
                      onChange={(e) =>
                        setForm((c) => ({ ...c, durationDays: e.target.value }))
                      }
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
                      onChange={(e) =>
                        setForm((c) => ({ ...c, sortOrder: e.target.value }))
                      }
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-features">Fitur (pisahkan koma)</Label>
                    <Input
                      id="plan-features"
                      value={form.features.join(", ")}
                      onChange={(e) =>
                        setForm((c) => ({
                          ...c,
                          features: e.target.value
                            .split(",")
                            .map((f) => f.trim())
                            .filter(Boolean),
                        }))
                      }
                      placeholder="mis. Multi cabang, Laporan lengkap"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 items-end">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm((c) => ({ ...c, isActive: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-brand-600"
                    />
                    <span className="text-sm text-slate-700">
                      Aktifkan paket
                    </span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) =>
                        setForm((c) => ({ ...c, isFeatured: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-brand-600"
                    />
                    <span className="text-sm text-slate-700">
                      Tandai populer
                    </span>
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <Button type="submit" disabled={saving}>
                    {saving
                      ? "Menyimpan..."
                      : editingId
                        ? "Simpan perubahan"
                        : "Buat paket"}
                  </Button>
                  {editingId && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={resetForm}
                      disabled={saving}
                    >
                      Batal
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Daftar paket</CardTitle>
              <CardDescription>
                Kelola paket langganan yang tersedia untuk tenant.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-slate-500">Memuat...</p>
              ) : plans.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada paket.</p>
              ) : (
                <div className="space-y-3">
                  {plans.map((plan) => (
                    <div
                      key={plan.id}
                      className={`rounded-xl border p-4 transition ${
                        plan.isActive
                          ? "border-slate-200 bg-white"
                          : "border-slate-100 bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-slate-900">
                              {plan.name}
                            </p>
                            <Badge tone={plan.isFeatured ? "info" : "neutral"}>
                              {plan.code}
                            </Badge>
                            {plan.isFeatured && (
                              <Badge tone="info">Populer</Badge>
                            )}
                            {!plan.isActive && (
                              <Badge tone="danger">Nonaktif</Badge>
                            )}
                          </div>
                          {plan.description ? (
                            <p className="mt-1 text-sm text-slate-600">
                              {plan.description}
                            </p>
                          ) : null}
                          <p className="mt-2 text-xs text-slate-500">
                            {plan.subscriberCount} pelanggan · berlaku{" "}
                            {plan.durationDays} hari
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xl font-bold text-slate-900">
                            {plan.priceMonthly <= 0
                              ? "Gratis"
                              : formatCurrency(plan.priceMonthly)}
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => void startEdit(plan)}
                              disabled={saving}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleToggleActive(plan)}
                              disabled={saving}
                            >
                              {plan.isActive ? "Nonaktifkan" : "Aktifkan"}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Langganan tenant */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-slate-500" />
            <CardTitle>Langganan tenant</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat...</p>
          ) : subscriptions.length === 0 ? (
            <p className="text-sm text-slate-500">
              Belum ada langganan tenant.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Tenant</th>
                    <th className="py-2 pr-3">Paket</th>
                    <th className="py-2 pr-3 text-right">Jumlah</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Aktif sampai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subscriptions.map((sub) => (
                    <tr key={sub.id}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {sub.tenantName}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {sub.planName}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium">
                        {sub.priceAmount === null
                          ? "-"
                          : formatCurrency(sub.priceAmount)}
                      </td>
                      <td className="py-2.5 pr-3">{statusBadge(sub.status)}</td>
                      <td className="py-2.5 text-right text-slate-500">
                        {sub.currentPeriodEnd
                          ? formatDate(sub.currentPeriodEnd)
                          : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
