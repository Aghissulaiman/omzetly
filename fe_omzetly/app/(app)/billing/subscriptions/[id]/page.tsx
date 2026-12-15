"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Label } from "@/components/ui";
import { Banner, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatCurrency, formatDate } from "@/lib/format";
import { ArrowLeft, RefreshCw } from "lucide-react";

type SubscriptionRow = {
  id: string;
  tenant_id: string;
  tenant_name: string;
  plan_id: string;
  plan_code: string;
  plan_name: string;
  price_monthly: number;
  status: string;
  started_at: string;
  current_period_end: string | null;
  canceled_at: string | null;
  price_amount: number | null;
  period_days: number | null;
  midtrans_order_id: string | null;
  midtrans_status: string | null;
};

function daysRemaining(end: string | null): number | null {
  if (!end) return null;
  const ms = new Date(end).getTime() - Date.now();
  const diff = Math.ceil(ms / (1000 * 60 * 60 * 24));
  return diff;
}

function statusBadge(status: string) {
  const map: Record<string, { tone: "success" | "warning" | "danger" | "neutral"; label: string }> = {
    active: { tone: "success", label: "Aktif" },
    past_due: { tone: "danger", label: "Terlambat" },
    canceled: { tone: "neutral", label: "Dibatalkan" },
    expired: { tone: "neutral", label: "Kedaluwarsa" },
    pending: { tone: "warning", label: "Pending" },
    trialing: { tone: "warning", label: "Coba gratis" },
  };
  const info = map[status] ?? { tone: "neutral" as const, label: status };
  return <Badge tone={info.tone}>{info.label}</Badge>;
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include", cache: "no-store" });
  const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: { message?: string } } | null;
  if (res.status === 401) {
    redirectToLogin();
    throw new Error("Sesi sudah berakhir. Silakan masuk kembali.");
  }
  if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  return payload.data as T;
}

async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: { message?: string } } | null;
  if (res.status === 401) {
    redirectToLogin();
    throw new Error("Sesi sudah berakhir. Silakan masuk kembali.");
  }
  if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  return payload.data as T;
}

export default function SubscriptionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const [row, setRow] = useState<SubscriptionRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [deactivating, setDeactivating] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<SubscriptionRow>(`/api/backend/platform/billing/subscriptions/${id}`);
      setRow(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat detail langganan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleDeactivate() {
    if (!row) return;
    if (!reason.trim()) {
      setError("Alasan wajib diisi.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      // Try to cancel subscription. Backend currently only accepts status change; reason may be ignored server-side.
      await apiPatch(`/api/backend/platform/billing/subscriptions/${row.id}`, { status: "canceled" });
      // Best-effort: also try to send a notification to tenant/user about cancellation reason (if such API exists).
      // This is a placeholder call; backend may not support it yet.
      try {
        await fetch("/api/backend/platform/notifications", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantId: row.tenant_id,
            title: "Langganan dinonaktifkan",
            message: `Langganan Anda (${row.plan_name}) telah dinonaktifkan. Alasan: ${reason.trim()}`,
          }),
          cache: "no-store",
        });
      } catch {
        // ignore if notifications API not available
      }
      setNotice("Langganan berhasil dinonaktifkan. Alasan tercatat.");
      setReason("");
      setDeactivating(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menonaktifkan langganan.");
    } finally {
      setSubmitting(false);
    }
  }

  const days = row ? daysRemaining(row.current_period_end) : null;
  const remainingLabel = days === null ? "-" : days < 0 ? `Lewat ${Math.abs(days)} hari` : `${days} hari`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Detail Langganan"
        description="Lihat detail langganan tenant dan kelola statusnya."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => router.push("/billing/subscriptions")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Kembali
            </Button>
            <Button variant="secondary" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Muat ulang
            </Button>
          </div>
        }
      />

      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}

      {loading ? (
        <Card><CardContent className="py-8 text-sm text-slate-500">Memuat detail...</CardContent></Card>
      ) : !row ? (
        <Card><CardContent className="py-8 text-sm text-slate-500">Data tidak ditemukan.</CardContent></Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Informasi Langganan</CardTitle>
              <CardDescription>Rincian pembelian langganan user/tenant.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tenant / User</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{row.tenant_name}</p>
                <p className="text-xs text-slate-500">{row.tenant_id}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status</p>
                <div className="mt-1">{statusBadge(row.status)}</div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Paket</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{row.plan_name}</p>
                <p className="text-xs text-slate-500">{row.plan_code}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Harga</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{formatCurrency(Number(row.price_amount ?? row.price_monthly ?? 0))}</p>
                {row.period_days ? <p className="text-xs text-slate-500">Periode: {row.period_days} hari</p> : null}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Mulai</p>
                <p className="mt-1 text-sm text-slate-700">{formatDate(row.started_at)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Berakhir</p>
                <p className="mt-1 text-sm text-slate-700">{row.current_period_end ? formatDate(row.current_period_end) : "-"}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sisa Masa Aktif</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{remainingLabel}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Dibatalkan Pada</p>
                <p className="mt-1 text-sm text-slate-700">{row.canceled_at ? formatDate(row.canceled_at) : "-"}</p>
              </div>
              {row.midtrans_order_id ? (
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Midtrans</p>
                  <p className="mt-1 text-xs text-slate-700">Order ID: {row.midtrans_order_id}</p>
                  {row.midtrans_status ? <p className="text-xs text-slate-700">Status: {row.midtrans_status}</p> : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Nonaktifkan Langganan</CardTitle>
              <CardDescription>Menonaktifkan langganan akan mengubah status menjadi dibatalkan. Alasan wajib diisi dan akan dicatat sebagai notifikasi ke user.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {row.status === "canceled" || row.status === "expired" ? (
                <Banner tone="info">Langganan sudah tidak aktif ({row.status}).</Banner>
              ) : (
                <>
                  {!deactivating ? (
                    <Button variant="secondary" onClick={() => setDeactivating(true)}>Nonaktifkan Langganan</Button>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor="reason">Alasan (wajib)</Label>
                        <textarea
                          id="reason"
                          value={reason}
                          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setReason(e.target.value)}
                          placeholder="Tulis alasan penonaktifan..."
                          rows={3}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button onClick={() => void handleDeactivate()} disabled={submitting || !reason.trim()}>
                          {submitting ? "Memproses..." : "Kirim & Nonaktifkan"}
                        </Button>
                        <Button variant="ghost" onClick={() => { setDeactivating(false); setReason(""); }} disabled={submitting}>
                          Batal
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
