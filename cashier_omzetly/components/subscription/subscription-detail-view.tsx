"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  CreditCard,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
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
} from "@/components/ui";
import { formatCurrency } from "@/lib/format";
import {
  subscriptionApi,
  type CheckoutResult,
  type CurrentSubscription,
  type SubscriptionPlan,
} from "@/lib/api/subscription";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; plans: SubscriptionPlan[]; current: CurrentSubscription }
  | { kind: "error"; message: string };

function statusLabel(status: string, active: boolean) {
  if (active) return "Aktif";
  switch (status) {
    case "pending":
      return "Menunggu pembayaran";
    case "expired":
      return "Kedaluwarsa";
    case "canceled":
      return "Dibatalkan";
    case "past_due":
      return "Menunggak";
    default:
      return status || "Tidak aktif";
  }
}

export function SubscriptionDetailView() {
  const searchParams = useSearchParams();
  const planId = searchParams.get("planId") ?? "";
  const [selectedPlanId, setSelectedPlanId] = useState<string>(planId);
  const paid = searchParams.get("paid") === "1";
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "warning" | "error"; message: string } | null>(null);
  const autoCheckedRef = useRef(false);
  const paidCheckedRef = useRef(false);
  const retryTimersRef = useRef<number[]>([]);

  async function load(showError = true) {
    try {
      const [plans, current] = await Promise.all([
        subscriptionApi<SubscriptionPlan[]>("/api/backend/subscriptions/plans/for-me"),
        subscriptionApi<CurrentSubscription>("/api/backend/subscriptions/current"),
      ]);
      setState({ kind: "ready", plans, current });
      return current;
    } catch (error) {
      if (showError) {
        setState({
          kind: "error",
          message: error instanceof Error ? error.message : "Gagal memuat detail paket.",
        });
      }
      return null;
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state.kind !== "ready") return;
    if (state.plans.some((item) => item.id === selectedPlanId)) return;
    const fallback = state.plans.find((item) => item.isFeatured) ?? state.plans[0];
    if (fallback) setSelectedPlanId(fallback.id);
  }, [state, selectedPlanId]);

  const plan = useMemo(() => {
    if (state.kind !== "ready") return null;
    return state.plans.find((p) => p.id === selectedPlanId)
      ?? state.plans.find((p) => p.isFeatured)
      ?? state.plans[0]
      ?? null;
  }, [state, selectedPlanId]);

  async function runCheck(targetOrderId: string, attempt = 0): Promise<boolean> {
    setChecking(true);
    setNotice(null);
    try {
      const data = await subscriptionApi<CurrentSubscription>("/api/backend/subscriptions/checkout/status", {
        method: "POST",
        body: JSON.stringify({ orderId: targetOrderId }),
      });
      setState((prev) => (prev.kind === "ready" ? { ...prev, current: data } : prev));
      if (data.active && !data.pending) {
        setNotice({ tone: "success", message: "Pembayaran berhasil. Langganan aktif." });
        await load(false);
        return true;
      }
      // Webhook Midtrans bisa terlambat: coba ulang beberapa kali.
      if (attempt < 2) {
        const timer = window.setTimeout(
          () => void runCheck(targetOrderId, attempt + 1),
          2500 * (attempt + 1),
        );
        retryTimersRef.current.push(timer);
        return false;
      }
      setNotice({ tone: "warning", message: "Pembayaran masih menunggu konfirmasi Midtrans. Klik cek status lagi dalam beberapa saat." });
      return false;
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Gagal memeriksa status pembayaran." });
      return false;
    } finally {
      setChecking(false);
    }
  }

  function handleCheckStatus(orderId?: string | null) {
    const targetOrderId = orderId ?? (state.kind === "ready" ? state.current.orderId : null);
    if (!targetOrderId || checking) return;
    void runCheck(targetOrderId);
  }

  useEffect(() => {
    return () => {
      retryTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      retryTimersRef.current = [];
    };
  }, []);

  // Kembali dari Midtrans: sinkronkan status tanpa perlu klik manual.
  useEffect(() => {
    if (!paid || state.kind !== "ready" || paidCheckedRef.current) return;
    paidCheckedRef.current = true;
    const current = state.current;
    if (current.active && !current.pending) {
      setNotice({ tone: "success", message: "Pembayaran berhasil. Langganan aktif." });
      return;
    }
    if (current.orderId) {
      void runCheck(current.orderId);
      return;
    }
    setNotice({ tone: "warning", message: "Nomor transaksi tidak ditemukan. Hubungi admin jika pembayaran sudah berhasil." });
    // Status check hanya perlu dijalankan sekali saat kembali dari pembayaran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paid, state.kind, state.kind === "ready" ? state.current.orderId : null]);

  useEffect(() => {
    if (state.kind !== "ready") return;
    const current = state.current;
    if (!current.pending || !current.orderId) return;
    if (autoCheckedRef.current) return;

    const timer = window.setTimeout(() => {
      if (autoCheckedRef.current) return;
      autoCheckedRef.current = true;
      void handleCheckStatus(current.orderId);
    }, 3000);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.kind, state.kind === "ready" ? state.current.pending : false, state.kind === "ready" ? state.current.orderId : null]);

  function selectPlan(id: string) {
    setSelectedPlanId(id);
    const params = new URLSearchParams(window.location.search);
    params.set("planId", id);
    params.delete("paid");
    window.history.replaceState(window.history.state, "", `/subscription/detail?${params.toString()}`);
  }

  async function handleCheckout() {
    if (!plan || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const data = await subscriptionApi<CheckoutResult>("/api/backend/subscriptions/checkout", {
        method: "POST",
        body: JSON.stringify({
          planId: plan.id,
          returnTo: (() => {
            const params = new URLSearchParams(window.location.search);
            params.delete("paid");
            const query = params.toString();
            return `/subscription/detail${query ? `?${query}` : ""}`;
          })(),
        }),
      });

      if (data.free || data.active) {
        setNotice({ tone: "success", message: "Langganan berhasil diaktifkan." });
        await load(false);
        return;
      }

      if (data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }

      const pending = Boolean((data as CheckoutResult & { pending?: boolean }).pending);
      if (pending) {
        setNotice({
          tone: "warning",
          message: "Transaksi pembayaran sudah dibuat. Selesaikan pembayaran Anda, lalu status akan diperbarui otomatis.",
        });
        return;
      }

      setNotice({ tone: "error", message: "Tautan pembayaran tidak tersedia. Silakan coba lagi." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Gagal memproses langganan." });
    } finally {
      setBusy(false);
    }
  }

  if (state.kind === "loading") {
    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-6">
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-500">
          <LoaderCircle size={24} className="animate-spin text-blue-500" />
          <p className="text-sm">Memuat detail pembayaran...</p>
        </div>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-6">
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-sm font-semibold text-slate-800">Gagal memuat detail paket</p>
            <p className="mt-1 text-xs text-slate-500">{state.message}</p>
            <Button type="button" className="mt-4" onClick={() => window.location.reload()}>Coba lagi</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const current = state.current;
  const isCurrentActive = Boolean(current.active && plan && current.plan?.id === plan.id);

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => window.location.assign("/home")}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          aria-label="Kembali"
        >
          <ArrowLeft size={16} />
        </button>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">Langganan</p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Detail pembayaran</h1>
        </div>
      </div>

      {paid && !current.pending && current.active ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-emerald-900">Pembayaran selesai</p>
            <p className="mt-0.5 text-xs text-emerald-800">
              Langganan Anda sudah aktif. Silakan kembali ke halaman langganan untuk melihat detail paket.
            </p>
          </div>
          <ButtonLink href="/subscription" variant="secondary" size="sm">
            Kembali ke langganan
          </ButtonLink>
        </div>
      ) : null}

      {current.pending ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-medium">Ada pembayaran yang masih menunggu konfirmasi.</p>
              <p className="mt-0.5 text-xs text-amber-700">
                {current.plan?.name ? `Paket: ${current.plan.name}. ` : ""}
                {current.orderId ? `Order: ${current.orderId}. ` : ""}
                Jika sudah bayar, klik cek status untuk sinkronisasi.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {current.redirectUrl ? (
                <button
                  type="button"
                  onClick={() => window.location.assign(current.redirectUrl!)}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-blue-500 px-3 text-[11px] font-semibold text-white hover:bg-blue-600"
                >
                  Lanjutkan pembayaran
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => { autoCheckedRef.current = true; void handleCheckStatus(); }}
                disabled={checking || !current.orderId}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw size={13} className={checking ? "animate-spin" : undefined} />
                {checking ? "Mengecek..." : "Cek status"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {state.plans.length > 1 ? (
        <Card>
          <CardHeader>
            <CardTitle>Pilih paket</CardTitle>
            <CardDescription>
              Semua paket yang tersedia untuk akun Anda. Pilih salah satu,
              lalu lanjutkan pembayaran.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {state.plans.map((item) => {
              const active = item.id === plan?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectPlan(item.id)}
                  aria-pressed={active}
                  className={`flex flex-col items-start gap-1 rounded-xl border px-4 py-3 text-left transition ${
                    active
                      ? "border-emerald-300 bg-emerald-50"
                      : "border-slate-200 bg-white hover:border-brand-300 hover:bg-brand-50/50"
                  }`}
                >
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                    {item.name}
                    {item.isFeatured ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                        <Sparkles size={10} /> Populer
                      </span>
                    ) : null}
                    {active ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                        Dipilih
                      </span>
                    ) : null}
                  </span>
                  <span className="text-xs text-slate-500">
                    {item.priceMonthly <= 0 ? "Gratis" : formatCurrency(item.priceMonthly)} / {item.durationDays} hari
                  </span>
                </button>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  {plan?.name ?? "Paket langganan"}
                  {plan?.isFeatured ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                      <Sparkles size={10} /> Populer
                    </span>
                  ) : null}
                </CardTitle>
                <CardDescription>
                  {plan?.description || "Ringkasan paket yang Anda pilih."}
                </CardDescription>
              </div>
              {plan ? (
                <div className="text-right">
                  <p className="text-2xl font-bold text-slate-900">{plan.priceMonthly <= 0 ? "Gratis" : formatCurrency(plan.priceMonthly)}</p>
                  <p className="text-xs text-slate-500">/ {plan.durationDays} hari</p>
                </div>
              ) : null}
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Yang termasuk</p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {(plan?.features?.length ? plan.features : ["Akses fitur kasir Omzetly"]).map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-slate-700">
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-500" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status akun</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge tone={current.active ? "success" : current.pending ? "warning" : "neutral"}>
                  {statusLabel(current.status, current.active)}
                </Badge>
                {current.plan?.name ? <span className="text-xs text-slate-500">Paket saat ini: {current.plan.name}</span> : null}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ringkasan</CardTitle>
            <CardDescription>Periksa paket sebelum melanjutkan pembayaran.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Paket</span>
                <span className="font-medium text-slate-900">{plan?.name ?? "-"}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Durasi</span>
                <span className="font-medium text-slate-900">{plan ? `${plan.durationDays} hari` : "-"}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Harga</span>
                <span className="font-semibold text-slate-900">
                  {plan ? (plan.priceMonthly <= 0 ? "Gratis" : formatCurrency(plan.priceMonthly)) : "-"}
                </span>
              </div>
              <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-medium text-slate-700">Total</span>
                <span className="text-lg font-bold text-slate-900">
                  {plan ? (plan.priceMonthly <= 0 ? "Gratis" : formatCurrency(plan.priceMonthly)) : "-"}
                </span>
              </div>
            </div>

            <div className="space-y-2 text-[11px] text-slate-500">
              <p className="flex items-start gap-2"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-600" /><span>Pembayaran diproses aman melalui Midtrans.</span></p>
              <p className="flex items-start gap-2"><Clock3 size={14} className="mt-0.5 shrink-0 text-blue-600" /><span>Langganan aktif setelah pembayaran terkonfirmasi.</span></p>
              <p className="flex items-start gap-2"><Wallet size={14} className="mt-0.5 shrink-0 text-slate-500" /><span>Anda akan diarahkan ke halaman pembayaran saat melanjutkan.</span></p>
            </div>

            {notice ? (
              <div
                className={[
                  "rounded-lg border px-3 py-2.5 text-xs",
                  notice.tone === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : notice.tone === "warning"
                      ? "border-amber-200 bg-amber-50 text-amber-700"
                      : "border-red-200 bg-red-50 text-red-700",
                ].join(" ")}
              >
                {notice.message}
              </div>
            ) : null}

            <Button
              type="button"
              className="w-full"
              disabled={!plan || busy || isCurrentActive}
              onClick={() => void handleCheckout()}
            >
              {busy ? (
                <><LoaderCircle size={15} className="animate-spin" />Menyiapkan pembayaran...</>
              ) : isCurrentActive ? (
                <><BadgeCheck size={15} />Paket ini sudah aktif</>
              ) : (
                <><CreditCard size={15} />Lanjutkan pembayaran</>
              )}
            </Button>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                type="button"
                variant="secondary"
                disabled={checking || !current.orderId}
                onClick={() => { autoCheckedRef.current = true; void handleCheckStatus(); }}
              >
                {checking ? <LoaderCircle size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                {checking ? "Mengecek..." : "Cek status"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => window.location.assign("/home")}>
                Kembali
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
