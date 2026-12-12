"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Select,
} from "@/components/ui";
import { Banner, KpiCard, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatCurrency, formatDate } from "@/lib/format";
import { Clock3, Eye, ReceiptText, RefreshCw, X } from "lucide-react";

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

type ApiPlan = {
  id: string; code: string; name: string; description: string | null;
  price_monthly: number; duration_days: number; features: string[] | null;
  is_active: boolean; is_featured: boolean; sort_order: number;
  subscriber_count?: number; created_at: string; updated_at: string;
};
type ApiInvoice = {
  id: string; number: string; tenant_name: string; plan_name: string | null; plan_code?: string | null;
  amount: number; status: string; issued_at: string; due_at: string | null; paid_at: string | null;
  midtrans_order_id: string | null;
};
type ApiSubscription = {
  id: string; tenant_name: string; plan_name: string; price_amount: number | null;
  status: string; started_at: string; current_period_end: string | null;
};

function mapPlan(row: ApiPlan): BillingPlan {
  return {
    id: row.id, code: row.code, name: row.name, description: row.description,
    priceMonthly: Number(row.price_monthly ?? 0), durationDays: Number(row.duration_days ?? 30),
    features: Array.isArray(row.features) ? row.features : [],
    isActive: !!row.is_active, isFeatured: !!row.is_featured, sortOrder: Number(row.sort_order ?? 0),
    subscriberCount: Number(row.subscriber_count ?? 0), createdAt: row.created_at, updatedAt: row.updated_at,
  };
}
function mapInvoice(row: ApiInvoice): InvoiceRow {
  return {
    id: row.id, number: row.number, tenantName: row.tenant_name, planName: row.plan_name ?? null,
    planCode: row.plan_code ?? null, amount: Number(row.amount ?? 0), status: row.status,
    issuedAt: row.issued_at, dueAt: row.due_at, paidAt: row.paid_at, midtransOrderId: row.midtrans_order_id,
  };
}
function mapSubscription(row: ApiSubscription): SubscriptionRow {
  const end = row.current_period_end ? new Date(row.current_period_end).getTime() : NaN;
  const daysRemaining = Number.isFinite(end) ? Math.ceil((end - Date.now()) / 86_400_000) : null;
  return {
    id: row.id, tenantName: row.tenant_name, planName: row.plan_name,
    priceAmount: row.price_amount == null ? null : Number(row.price_amount),
    status: row.status, startedAt: row.started_at, currentPeriodEnd: row.current_period_end, daysRemaining,
  };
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
  const [role, setRole] = useState<AdminRole>("admin");
  const [invoiceStatus, setInvoiceStatus] = useState<string>("all");
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRow | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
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
        api<BillingSummary>("/api/backend/platform/billing/summary"),
        api<ApiPlan[]>("/api/backend/platform/billing/plans"),
        api<ApiInvoice[]>("/api/backend/platform/billing/invoices?limit=100"),
        api<ApiSubscription[]>("/api/backend/platform/billing/subscriptions?limit=100"),
      ]);
      setSummary(summ);
      setPlans((planList ?? []).map(mapPlan));
      setInvoices((invoiceList ?? []).map(mapInvoice));
      setSubscriptions((subList ?? []).map(mapSubscription));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data billing.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store", credentials: "include" });
        const data = (await res.json().catch(() => null)) as { user?: { role?: string } } | null;
        if (active && data?.user?.role) setRole(toAdminRole(data.user.role));
      } catch { /* fallback */ }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    void load();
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
    setError(null);
    try {
      await api(`/api/backend/platform/billing/plans/${plan.id}`, {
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

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => invoiceStatus === "all" || inv.status === invoiceStatus);
  }, [invoices, invoiceStatus]);

  async function runInvoiceAction(invoice: InvoiceRow, action: "mark_paid" | "void" | "refund") {
    if (!canManageBilling(role)) {
      setError("Aksi invoice hanya tersedia untuk role superadmin/finance.");
      return;
    }
    const nextStatus = action === "mark_paid" ? "paid" : action === "refund" ? "refunded" : "void";
    setActionBusy(`${action}:${invoice.id}`);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/backend/platform/billing/invoices/${invoice.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(`Invoice ${invoice.number} berhasil diproses (${action.replace("_", " ")}).`);
      await load();
      setSelectedInvoice((cur) => (cur && cur.id === invoice.id ? { ...cur, status: nextStatus } : cur));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memproses aksi invoice.");
    } finally {
      setActionBusy(null);
    }
  }

  const mrr = summary?.mrr ?? 0;
  const paidRevenue = summary?.paidRevenue ?? 0;
  const outstanding = summary?.outstanding ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Langganan & keuangan"
        title="Paket & invoice"
        description="Pantau pendapatan langganan, kelola paket, invoice, dan riwayat pembayaran."
        actions={
          <Button type="button" variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        }
      />

      {error && <Banner tone="danger">{error}</Banner>}
      {notice && <Banner tone="success">{notice}</Banner>}

      {/* Kartu ringkasan */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Pendapatan bulanan"
          value={formatCurrency(mrr)}
          hint="MRR dari langganan aktif"
          tone="brand"
        />
        <KpiCard
          label="Pendapatan tahunan"
          value={formatCurrency(summary?.arr ?? 0)}
          hint="MRR × 12"
          tone="violet"
        />
        <KpiCard
          label="Langganan aktif"
          value={summary?.activeSubscriptions ?? 0}
          hint={`${summary?.trialingSubscriptions ?? 0} coba gratis`}
          tone="emerald"
        />
        <KpiCard
          label="Tertunggak"
          value={formatCurrency(outstanding)}
          hint="Belum dibayar + dibatalkan"
          tone="amber"
        />
        <KpiCard
          label="Paket aktif"
          value={activePlanCount}
          hint={`Dari ${plans.length} paket`}
          tone="sky"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_0.8fr]">
        {/* Daftar invoice */}
        <Card>
          <CardHeader className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-slate-500" />
                <CardTitle>Invoice terbaru</CardTitle>
              </div>
              <Badge tone="neutral">{filteredInvoices.length} invoice</Badge>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Select
                className="sm:w-56"
                value={invoiceStatus}
                onChange={(e) => setInvoiceStatus(e.target.value)}
                aria-label="Filter status invoice"
              >
                <option value="all">Semua status</option>
                <option value="paid">Lunas</option>
                <option value="unpaid">Belum dibayar</option>
                <option value="pending">Pending</option>
                <option value="void">Dibatalkan</option>
                <option value="refunded">Dikembalikan</option>
                <option value="draft">Draft</option>
              </Select>
              {!canManageBilling(role) ? (
                <p className="text-xs text-slate-500">Aksi refund/void/mark paid butuh role superadmin/finance.</p>
              ) : null}
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-slate-500">Memuat...</p>
            ) : filteredInvoices.length === 0 ? (
              <EmptyState icon={<ReceiptText className="h-6 w-6" />} title="Invoice tidak ditemukan" description="Coba ubah filter status." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-3 pr-3">Invoice</th>
                      <th className="py-3 pr-3">Tenant</th>
                      <th className="py-3 pr-3">Paket</th>
                      <th className="py-3 pr-3 text-right">Jumlah</th>
                      <th className="py-3 pr-3">Status</th>
                      <th className="py-3 pr-3">Tanggal</th>
                      <th className="py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 pr-3 font-medium text-slate-900">
                          {inv.number}
                        </td>
                        <td className="py-3.5 pr-3 text-slate-600">
                          {inv.tenantName}
                        </td>
                        <td className="py-3.5 pr-3 text-slate-600">
                          {inv.planName ?? "-"}
                        </td>
                        <td className="py-3.5 pr-3 text-right font-medium">
                          {formatCurrency(inv.amount)}
                        </td>
                        <td className="py-3.5 pr-3">
                          {statusBadge(inv.status)}
                        </td>
                        <td className="py-3.5 pr-3 text-slate-500">
                          {formatDate(inv.issuedAt)}
                        </td>
                        <td className="py-3.5 text-right">
                          <button type="button" onClick={() => setSelectedInvoice(inv)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                            <Eye className="h-3.5 w-3.5" /> Detail
                          </button>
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
        <div className="space-y-5">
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

      {selectedInvoice ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-label="Detail invoice">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">Detail invoice</p>
                <p className="mt-1 text-sm text-slate-500">{selectedInvoice.number}</p>
              </div>
              <button type="button" onClick={() => setSelectedInvoice(null)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Tutup">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 px-5 py-4">
              <div className="flex flex-wrap gap-2">{statusBadge(selectedInvoice.status)}{selectedInvoice.planName ? <Badge tone="info">{selectedInvoice.planName}</Badge> : null}</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tenant</p><p className="mt-1 text-sm text-slate-900">{selectedInvoice.tenantName}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Jumlah</p><p className="mt-1 text-sm font-semibold text-slate-900">{formatCurrency(selectedInvoice.amount)}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Diterbitkan</p><p className="mt-1 text-sm text-slate-700">{formatDate(selectedInvoice.issuedAt)}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Jatuh tempo</p><p className="mt-1 text-sm text-slate-700">{selectedInvoice.dueAt ? formatDate(selectedInvoice.dueAt) : "-"}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Dibayar</p><p className="mt-1 text-sm text-slate-700">{selectedInvoice.paidAt ? formatDate(selectedInvoice.paidAt) : "-"}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Midtrans Order ID</p><p className="mt-1 break-all font-mono text-xs text-slate-600">{selectedInvoice.midtransOrderId ?? "-"}</p></div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Aksi admin</p>
                <p className="mt-1 text-xs text-slate-500">Guard UI: hanya superadmin/finance. Backend tetap wajib validasi role.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" size="sm" disabled={!canManageBilling(role) || actionBusy !== null || selectedInvoice.status === "paid"} onClick={() => void runInvoiceAction(selectedInvoice, "mark_paid")}>
                    {actionBusy === `mark_paid:${selectedInvoice.id}` ? "Memproses..." : "Mark paid"}
                  </Button>
                  <Button type="button" size="sm" variant="secondary" disabled={!canManageBilling(role) || actionBusy !== null || selectedInvoice.status === "void"} onClick={() => void runInvoiceAction(selectedInvoice, "void")}>
                    {actionBusy === `void:${selectedInvoice.id}` ? "Memproses..." : "Void"}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" disabled={!canManageBilling(role) || actionBusy !== null || selectedInvoice.status === "refunded"} onClick={() => void runInvoiceAction(selectedInvoice, "refund")}>
                    {actionBusy === `refund:${selectedInvoice.id}` ? "Memproses..." : "Refund"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
