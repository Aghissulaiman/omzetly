"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  ReceiptText,
  RefreshCw,
  XCircle,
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
} from "@/components/ui";
import { subscriptionApi, type PaymentHistoryItem } from "@/lib/api/subscription";
import { formatCurrency, formatDate } from "@/lib/format";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; items: PaymentHistoryItem[] }
  | { kind: "error"; message: string };

function statusMeta(status: string): { label: string; tone: "success" | "warning" | "danger" | "neutral" | "info" } {
  switch (status) {
    case "paid":
      return { label: "Berhasil", tone: "success" };
    case "unpaid":
      return { label: "Menunggu pembayaran", tone: "warning" };
    case "void":
      return { label: "Dibatalkan / diganti", tone: "neutral" };
    case "refunded":
      return { label: "Refund", tone: "danger" };
    default:
      return { label: status || "Tidak diketahui", tone: "neutral" };
  }
}

function StatusIcon({ status }: { status: string }) {
  if (status === "paid") return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
  if (status === "unpaid") return <Clock3 className="h-4 w-4 text-amber-600" />;
  if (status === "refunded") return <XCircle className="h-4 w-4 text-rose-600" />;
  return <ReceiptText className="h-4 w-4 text-slate-500" />;
}

export function SubscriptionHistoryView() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "warning"; message: string } | null>(null);

  async function load() {
    try {
      const items = await subscriptionApi<PaymentHistoryItem[]>("/api/backend/subscriptions/history");
      setState({ kind: "ready", items });
    } catch (error) {
      setState({
        kind: "error",
        message: error instanceof Error ? error.message : "Gagal memuat riwayat pembayaran.",
      });
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCheckStatus(orderId: string, rowId: string) {
    setCheckingId(rowId);
    setNotice(null);
    try {
      const current = await subscriptionApi<{ active: boolean; status: string }>(
        "/api/backend/subscriptions/checkout/status",
        { method: "POST", body: JSON.stringify({ orderId }) },
      );
      setNotice({
        tone: current.active ? "success" : "warning",
        message: current.active
          ? "Pembayaran terkonfirmasi. Langganan aktif."
          : "Pembayaran belum diterima. Jika sudah membayar, tunggu sebentar lalu cek lagi.",
      });
      await load();
    } catch (error) {
      setNotice({
        tone: "warning",
        message: error instanceof Error ? error.message : "Gagal memeriksa status pembayaran.",
      });
    } finally {
      setCheckingId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2">
            <ButtonLink href="/subscription" variant="ghost" size="sm" className="-ml-2">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Kembali ke langganan
            </ButtonLink>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Riwayat pembayaran</h1>
          <p className="mt-1 text-sm text-slate-500">
            Lihat status transaksi dan riwayat pembayaran langganan Anda.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setState({ kind: "loading" });
            void load();
          }}
          disabled={state.kind === "loading"}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${state.kind === "loading" ? "animate-spin" : ""}`} />
          Muat ulang
        </Button>
      </div>

      {notice ? (
        <div
          className={[
            "rounded-xl border px-4 py-3 text-sm",
            notice.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-amber-200 bg-amber-50 text-amber-800",
          ].join(" ")}
        >
          {notice.message}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Transaksi</CardTitle>
          <CardDescription>Daftar transaksi pembayaran langganan terbaru.</CardDescription>
        </CardHeader>
        <CardContent>
          {state.kind === "loading" ? (
            <div className="flex items-center justify-center py-12 text-slate-500">
              <LoaderCircle className="mr-2 h-5 w-5 animate-spin" />
              Memuat riwayat pembayaran...
            </div>
          ) : state.kind === "error" ? (
            <div className="py-10 text-center">
              <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
              <p className="mt-3 text-sm text-slate-600">{state.message}</p>
              <Button
                className="mt-4"
                onClick={() => {
                  setState({ kind: "loading" });
                  void load();
                }}
              >
                Coba lagi
              </Button>
            </div>
          ) : state.items.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Belum ada riwayat pembayaran.
            </div>
          ) : (
            <div className="space-y-3">
              {state.items.map((item) => {
                const meta = statusMeta(item.status);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusIcon status={item.status} />
                        <p className="text-sm font-semibold text-slate-950">
                          {item.planName ?? "Langganan"}
                          {item.periodDays ? (
                            <span className="font-normal text-slate-500"> · {item.periodDays} hari</span>
                          ) : null}
                        </p>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </div>
                      <p className="text-sm text-slate-700">{formatCurrency(item.amount)}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>No. invoice: {item.invoiceNumber}</span>
                        {item.orderId ? <span className="break-all">Order: {item.orderId}</span> : null}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>Dibuat: {formatDate(item.createdAt)}</span>
                        {item.paidAt ? <span>Dibayar: {formatDate(item.paidAt)}</span> : null}
                        {item.activatedAt && item.expiresAt ? (
                          <span>
                            Masa aktif: {formatDate(item.activatedAt)} – {formatDate(item.expiresAt)}
                          </span>
                        ) : null}
                      </div>
                      {item.midtransStatus ? (
                        <p className="text-[11px] text-slate-400">Status gateway: {item.midtransStatus}</p>
                      ) : null}
                    </div>

                    {item.status === "unpaid" && item.orderId ? (
                      <div className="shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => handleCheckStatus(item.orderId!, item.id)}
                          disabled={checkingId === item.id}
                        >
                          {checkingId === item.id ? (
                            <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <RefreshCw className="mr-2 h-4 w-4" />
                          )}
                          Cek status
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-slate-500">
        Jika pembayaran sudah berhasil tetapi status belum berubah, gunakan tombol &quot;Cek status&quot; pada transaksi yang masih menunggu.
      </p>
    </div>
  );
}
