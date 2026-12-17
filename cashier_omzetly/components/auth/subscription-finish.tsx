"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  RefreshCw,
  XCircle,
} from "lucide-react";
import {
  SubscriptionApiError,
  subscriptionApi,
  type CurrentSubscription,
} from "@/lib/api/subscription";
import { formatDate } from "@/lib/format";
import { AuthStepIndicator } from "./step-indicator";

type FinishState =
  | { kind: "loading" }
  | { kind: "success"; subscription: CurrentSubscription }
  | { kind: "pending"; subscription: CurrentSubscription }
  | { kind: "error"; message: string };

type SubscriptionFinishProps = {
  orderId?: string | string[] | undefined;
  returnTo?: string | string[] | undefined;
};

export function SubscriptionFinish({ orderId, returnTo }: SubscriptionFinishProps) {
  const router = useRouter();
  const normalizedOrderId = Array.isArray(orderId)
    ? orderId[0]
    : (orderId ?? "");
  const rawReturnTo = Array.isArray(returnTo) ? returnTo[0] : returnTo;
  const normalizedReturnTo =
    rawReturnTo && rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//")
      ? rawReturnTo
      : null;
  const destination = normalizedReturnTo
    ? `${normalizedReturnTo}${normalizedReturnTo.includes("?") ? "&" : "?"}paid=1`
    : "/login?paid=1";
  const backHref = normalizedReturnTo ?? "/subscription";

  const [state, setState] = useState<FinishState>({ kind: "loading" });
  const [checking, setChecking] = useState(false);

  async function checkStatus(id: string) {
    if (!id) {
      setState({
        kind: "error",
        message: "Nomor transaksi tidak ditemukan pada tautan pembayaran.",
      });
      return;
    }

    setChecking(true);
    setState({ kind: "loading" });

    try {
      const data = await subscriptionApi<CurrentSubscription>(
        "/api/backend/subscriptions/checkout/status",
        {
          method: "POST",
          body: JSON.stringify({ orderId: id }),
        },
      );

      if (data.active) {
        setState({ kind: "success", subscription: data });
        return;
      }
      if (data.status === "pending") {
        setState({ kind: "pending", subscription: data });
        return;
      }
      setState({
        kind: "error",
        message:
          data.status === "canceled" || data.status === "expired"
            ? "Transaksi pembayaran sudah tidak aktif. Silakan pilih paket lagi untuk membuat pembayaran baru."
            : "Pembayaran belum berhasil diproses. Silakan coba lagi atau pilih paket kembali.",
      });
    } catch (err) {
      if (err instanceof SubscriptionApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setState({
        kind: "error",
        message:
          err instanceof Error
            ? err.message
            : "Gagal memeriksa status pembayaran.",
      });
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkStatus(normalizedOrderId);
    }, 0);
    return () => window.clearTimeout(timer);
    // The status check is idempotent; the order id is the only input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedOrderId]);

  useEffect(() => {
    if (state.kind !== "success") return;
    const timer = window.setTimeout(() => {
      window.location.assign(destination);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [state.kind, destination]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      {!normalizedReturnTo && <AuthStepIndicator step={4} label="Langganan" />}

      {state.kind === "loading" && (
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center text-slate-400">
          <LoaderCircle size={26} className="animate-spin text-blue-500" />
          <div>
            <p className="text-sm font-semibold text-slate-700">
              Memeriksa pembayaran
            </p>
            <p className="mt-1 text-[11px] leading-relaxed">
              Mohon tunggu sebentar, kami sedang memastikan status transaksi
              Anda.
            </p>
          </div>
        </div>
      )}

      {state.kind === "success" && (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500">
            <CheckCircle2 size={30} />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-900">
              Pembayaran berhasil
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Langganan {state.subscription.plan?.name ?? "Omzetly"} sudah
              aktif. Anda akan diarahkan kembali secara otomatis.
            </p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-left text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center justify-between gap-3 py-1">
              <span className="text-slate-400">Paket</span>
              <span className="font-semibold text-slate-800">
                {state.subscription.plan?.name ?? "-"}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 py-1">
              <span className="text-slate-400">Aktif sampai</span>
              <span className="font-semibold text-slate-800">
                {state.subscription.currentPeriodEnd
                  ? formatDate(state.subscription.currentPeriodEnd)
                  : "-"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.location.assign(destination)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600"
          >
            {normalizedReturnTo ? "Kembali ke langganan" : "Masuk ke kasir"}
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {state.kind === "pending" && (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-500">
            <Clock3 size={28} />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-900">
              Pembayaran sedang diproses
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Kami belum menerima konfirmasi pembayaran. Jika Anda sudah
              membayar, tunggu beberapa saat lalu periksa kembali.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void checkStatus(normalizedOrderId)}
              disabled={checking}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:opacity-60"
            >
              <RefreshCw
                size={14}
                className={checking ? "animate-spin" : undefined}
              />
              Cek status pembayaran
            </button>
            <Link
              href={backHref as Parameters<typeof Link>[0]["href"]}
              className="flex h-10 w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 transition hover:border-slate-300"
            >
              Kembali ke pilihan paket
            </Link>
          </div>
        </div>
      )}

      {state.kind === "error" && (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <XCircle size={28} />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-900">
              Pembayaran belum selesai
            </p>
            <div className="mt-2 flex gap-2 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2.5 text-left text-[11px] leading-relaxed text-rose-600">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <p>{state.message}</p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {normalizedOrderId && (
              <button
                type="button"
                onClick={() => void checkStatus(normalizedOrderId)}
                disabled={checking}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:opacity-60"
              >
                <RefreshCw
                  size={14}
                  className={checking ? "animate-spin" : undefined}
                />
                Coba periksa lagi
              </button>
            )}
            <Link
              href={backHref as Parameters<typeof Link>[0]["href"]}
              className="flex h-10 w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 transition hover:border-slate-300"
            >
              Kembali ke pilihan paket
            </Link>
          </div>
        </div>
      )}
    </motion.div>
  );
}
