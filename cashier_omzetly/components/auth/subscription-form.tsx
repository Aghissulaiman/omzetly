"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CreditCard,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
  XCircle,
} from "lucide-react";
import { readApiErrorMessage } from "@/lib/api/error";
import {
  SubscriptionApiError,
  subscriptionApi,
  type CancelCheckoutResult,
  type CheckoutResult,
  type CurrentSubscription,
  type SubscriptionPlan,
} from "@/lib/api/subscription";
import { formatCurrency } from "@/lib/format";
import { AuthStepIndicator } from "./step-indicator";

function planPrice(plan: SubscriptionPlan): string {
  return plan.priceMonthly <= 0 ? "Gratis" : formatCurrency(plan.priceMonthly);
}

export function SubscriptionForm() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [current, setCurrent] = useState<CurrentSubscription | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const sessionResponse = await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "include",
        });
        const session = (await sessionResponse.json().catch(() => null)) as {
          authenticated?: boolean;
          user?: { onboardingCompleted?: boolean };
        } | null;

        if (!active) return;
        if (!session?.authenticated) {
          router.replace("/register");
          return;
        }
        if (session.user?.onboardingCompleted === false) {
          router.replace("/register/onboarding");
          return;
        }

        const [planData, currentData] = await Promise.all([
          subscriptionApi<SubscriptionPlan[]>(
            "/api/backend/subscriptions/plans",
          ),
          subscriptionApi<CurrentSubscription>(
            "/api/backend/subscriptions/current",
          ),
        ]);

        if (!active) return;
        setPlans(planData);
        setCurrent(currentData);

        if (currentData.active) {
          router.replace("/home");
          return;
        }

        const defaultPlan =
          planData.find((plan) => plan.isFeatured) ?? planData[0];
        setSelectedId(defaultPlan?.id ?? "");
      } catch (err) {
        if (!active) return;
        if (err instanceof SubscriptionApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setError(
          err instanceof Error ? err.message : "Gagal memuat paket langganan.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [router]);

  async function refreshCurrent() {
    const data = await subscriptionApi<CurrentSubscription>(
      "/api/backend/subscriptions/current",
    );
    setCurrent(data);
    if (data.active) {
      router.replace("/home");
    }
    return data;
  }

  async function handleCheckout() {
    if (!selectedId || submitting) return;

    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const data = await subscriptionApi<CheckoutResult>(
        "/api/backend/subscriptions/checkout",
        {
          method: "POST",
          body: JSON.stringify({ planId: selectedId }),
        },
      );

      if (data.active) {
        router.replace("/home");
        return;
      }
      if (data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }
      setError("Tautan pembayaran tidak tersedia. Silakan coba lagi.");
    } catch (err) {
      if (err instanceof SubscriptionApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Gagal membuat transaksi pembayaran.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckStatus(orderId: string) {
    if (checking) return;

    setChecking(true);
    setError("");
    setNotice("");

    try {
      const data = await subscriptionApi<CurrentSubscription>(
        "/api/backend/subscriptions/checkout/status",
        {
          method: "POST",
          body: JSON.stringify({ orderId }),
        },
      );
      setCurrent(data);

      if (data.active) {
        router.replace("/home");
        return;
      }
      if (data.status === "pending") {
        setNotice(
          "Pembayaran belum diterima. Jika Anda sudah membayar, tunggu beberapa saat lalu cek lagi.",
        );
      } else if (data.status === "expired" || data.status === "canceled") {
        setNotice(
          "Transaksi sebelumnya tidak aktif. Silakan pilih paket untuk membuat pembayaran baru.",
        );
      } else {
        setNotice("Status pembayaran belum diperbarui. Silakan coba lagi.");
      }
    } catch (err) {
      if (err instanceof SubscriptionApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setError(
        err instanceof Error ? err.message : "Gagal memeriksa pembayaran.",
      );
    } finally {
      setChecking(false);
    }
  }

  async function handleCancelPayment() {
    if (cancelling) return;

    setCancelling(true);
    setError("");
    setNotice("");

    try {
      const data = await subscriptionApi<CancelCheckoutResult>(
        "/api/backend/subscriptions/cancel",
        { method: "POST" },
      );

      if (data.active) {
        setNotice(data.message ?? "Pembayaran sudah diterima.");
        await refreshCurrent();
        return;
      }

      await refreshCurrent();
      setNotice("Transaksi pembayaran dibatalkan. Silakan pilih paket.");
    } catch (err) {
      if (err instanceof SubscriptionApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Gagal membatalkan transaksi pembayaran.",
      );
    } finally {
      setCancelling(false);
    }
  }

  async function handleCancelRegistration() {
    if (cancelling) return;

    const confirmed = window.confirm(
      "Batalkan pendaftaran? Akun dan data usaha akan dihapus permanen. Transaksi pembayaran yang belum selesai juga akan dibatalkan.",
    );
    if (!confirmed) return;

    setCancelling(true);
    setError("");
    setNotice("");

    try {
      if (current?.pending && current.orderId) {
        const data = await subscriptionApi<CancelCheckoutResult>(
          "/api/backend/subscriptions/cancel",
          { method: "POST" },
        );
        if (data.active) {
          setNotice(data.message ?? "Pembayaran sudah diterima.");
          await refreshCurrent();
          return;
        }
      }

      const response = await fetch("/api/onboarding/cancel", {
        method: "POST",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.success) {
        throw new Error(
          readApiErrorMessage(payload, "Gagal membatalkan pendaftaran."),
        );
      }

      window.location.assign("/login?register=cancelled");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membatalkan pendaftaran.",
      );
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="space-y-5"
      >
        <AuthStepIndicator step={4} label="Langganan" />
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-400">
          <LoaderCircle size={24} className="animate-spin" />
          <p className="text-xs">Memuat paket langganan...</p>
        </div>
      </motion.div>
    );
  }

  const pending = current?.pending && current.redirectUrl ? current : null;
  const canPay = !pending && plans.length > 0 && Boolean(selectedId);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      <AuthStepIndicator step={4} label="Langganan" />

      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
        <div className="flex gap-3">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-blue-500" />
          <div>
            <p className="text-xs font-semibold text-slate-800">
              Aktifkan langganan
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              Pilih paket untuk mulai memakai kasir Omzetly. Pembayaran diproses
              aman melalui Midtrans.
            </p>
          </div>
        </div>
      </div>

      {current?.status === "expired" && (
        <div className="flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-700">
          <XCircle size={15} className="mt-0.5 shrink-0" />
          <p>
            Masa langganan sebelumnya sudah berakhir. Pilih paket untuk
            memperpanjang akses kasir.
          </p>
        </div>
      )}

      {pending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-start gap-3">
            <Timer size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-800">
                Pembayaran menunggu diselesaikan
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                {pending.plan?.name ?? "Paket langganan"} ·{" "}
                {pending.priceAmount === null
                  ? "-"
                  : formatCurrency(pending.priceAmount)}
              </p>
              {pending.orderId && (
                <p className="mt-1 break-all text-[10px] text-slate-400">
                  No. transaksi: {pending.orderId}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => window.location.assign(pending.redirectUrl!)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-500 px-3 text-[11px] font-semibold text-white transition hover:bg-blue-600"
                >
                  <CreditCard size={13} />
                  Lanjutkan pembayaran
                </button>
                <button
                  type="button"
                  onClick={() =>
                    pending.orderId
                      ? void handleCheckStatus(pending.orderId)
                      : undefined
                  }
                  disabled={checking || !pending.orderId}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-60"
                >
                  <RefreshCw
                    size={13}
                    className={checking ? "animate-spin" : undefined}
                  />
                  Cek status
                </button>
                <button
                  type="button"
                  onClick={() => void handleCancelPayment()}
                  disabled={cancelling}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-100 bg-white px-3 text-[11px] font-semibold text-rose-600 transition hover:border-rose-200 disabled:opacity-60"
                >
                  <XCircle size={13} />
                  Batalkan transaksi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {!pending && (
        <>
          <div className="space-y-3">
            {plans.length === 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-[11px] leading-relaxed text-amber-700">
                Belum ada paket langganan yang aktif. Hubungi admin Omzetly
                untuk mengaktifkan paket.
              </div>
            )}

            {plans.map((plan) => {
              const selected = plan.id === selectedId;
              return (
                <label
                  key={plan.id}
                  className={`block cursor-pointer rounded-xl border p-4 transition ${
                    selected
                      ? "border-blue-400 bg-blue-50/40 ring-2 ring-blue-100"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-blue-500 bg-blue-500 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {selected && <Check size={10} strokeWidth={3} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {plan.name}
                        </p>
                        {plan.isFeatured && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700">
                            <Sparkles size={9} />
                            Populer
                          </span>
                        )}
                      </div>
                      {plan.description && (
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                          {plan.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-baseline gap-1">
                        <span className="text-lg font-bold text-slate-900">
                          {planPrice(plan)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          / {plan.durationDays} hari
                        </span>
                      </div>
                      {plan.features.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {plan.features.slice(0, 6).map((feature) => (
                            <li
                              key={feature}
                              className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-600"
                            >
                              <Check
                                size={12}
                                className="mt-0.5 shrink-0 text-emerald-500"
                              />
                              {feature}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="subscription-plan"
                    value={plan.id}
                    checked={selected}
                    onChange={() => setSelectedId(plan.id)}
                    className="sr-only"
                  />
                </label>
              );
            })}
          </div>

          {plans.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCheckout()}
              disabled={!canPay || submitting || cancelling}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <LoaderCircle size={15} className="animate-spin" />
                  Menyiapkan pembayaran...
                </>
              ) : (
                <>
                  <LockKeyhole size={14} />
                  Bayar & aktifkan langganan
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          )}
        </>
      )}

      {error && (
        <div
          role="alert"
          className="flex gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-[11px] leading-relaxed text-red-600"
        >
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {notice && !error && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2.5 text-[11px] leading-relaxed text-blue-700">
          {notice}
        </div>
      )}

      <div className="space-y-3 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-500">
        <p>
          Ingin masuk dengan akun lain?{" "}
          <a
            href="/login"
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Masuk
          </a>
        </p>
        <button
          type="button"
          onClick={() => void handleCancelRegistration()}
          disabled={cancelling || submitting || checking}
          className="mx-auto block text-slate-400 transition hover:text-rose-600 disabled:opacity-60"
        >
          {cancelling ? "Membatalkan..." : "Batalkan pendaftaran"}
        </button>
      </div>
    </motion.div>
  );
}
