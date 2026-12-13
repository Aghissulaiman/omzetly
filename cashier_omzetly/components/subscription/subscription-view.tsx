"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Clock3,
  CreditCard,
  LoaderCircle,
  RefreshCw,
  Sparkles,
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  subscriptionApi,
  type CheckoutResult,
  type CurrentSubscription,
  type SubscriptionPlan,
} from "@/lib/api/subscription";
import { formatCurrency, formatDate } from "@/lib/format";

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

function statusTone(
  status: string,
  active: boolean,
): "success" | "warning" | "danger" | "info" | "neutral" {
  if (active) return "success";
  if (status === "pending") return "warning";
  if (status === "expired" || status === "past_due") return "danger";
  return "neutral";
}

function PlanCard({
  plan,
  current,
  selected,
  busy,
  onSelect,
}: {
  plan: SubscriptionPlan;
  current: CurrentSubscription;
  selected: boolean;
  busy: boolean;
  onSelect: (planId: string) => void;
}) {
  const isCurrent = current.plan?.id === plan.id;
  return (
    <div
      className={[
        "rounded-2xl border p-4 transition",
        selected
          ? "border-brand-300 bg-brand-50/40 shadow-sm"
          : "border-slate-200 bg-white",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-950">
              {plan.name}
            </h3>
            {plan.isFeatured ? <Badge tone="info">Populer</Badge> : null}
            {isCurrent ? <Badge tone="neutral">Paket saat ini</Badge> : null}
          </div>
          {plan.description ? (
            <p className="mt-1 text-sm text-slate-500">{plan.description}</p>
          ) : null}
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-slate-950">
            {formatCurrency(plan.priceMonthly)}
          </p>
          <p className="text-xs text-slate-500">/{plan.durationDays} hari</p>
        </div>
      </div>

      {plan.features.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {plan.features.map((feature) => (
            <li
              key={feature}
              className="flex items-start gap-2 text-sm text-slate-600"
            >
              <CheckCircle2
                size={16}
                className="mt-0.5 shrink-0 text-emerald-500"
              />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-4">
        <Button
          type="button"
          variant={selected ? "primary" : "secondary"}
          className="w-full"
          disabled={busy || current.active}
          onClick={() => onSelect(plan.id)}
        >
          {current.active
            ? "Tersedia saat masa aktif berakhir"
            : isCurrent
              ? "Pilih paket ini"
              : "Pilih paket ini"}
        </Button>
      </div>
    </div>
  );
}

export function SubscriptionView() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "success" | "warning";
    message: string;
  } | null>(null);

  async function load() {
    try {
      const [plans, current] = await Promise.all([
        subscriptionApi<SubscriptionPlan[]>("/api/backend/subscriptions/plans"),
        subscriptionApi<CurrentSubscription>(
          "/api/backend/subscriptions/current",
        ),
      ]);
      setState({ kind: "ready", plans, current });
    } catch (error) {
      setState({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "Gagal memuat data langganan.",
      });
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCheckout(planId: string) {
    setBusyPlanId(planId);
    setNotice(null);
    try {
      const data = await subscriptionApi<CheckoutResult>(
        "/api/backend/subscriptions/checkout",
        {
          method: "POST",
          body: JSON.stringify({ planId }),
        },
      );

      if (data.free || data.active) {
        setNotice({
          tone: "success",
          message: "Langganan berhasil diaktifkan.",
        });
        await load();
        return;
      }

      if (data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }

      setNotice({
        tone: "warning",
        message: "Link pembayaran tidak tersedia. Coba lagi.",
      });
    } catch (error) {
      setNotice({
        tone: "warning",
        message:
          error instanceof Error ? error.message : "Gagal memulai pembayaran.",
      });
    } finally {
      setBusyPlanId(null);
    }
  }

  async function handleCheckStatus() {
    if (state.kind !== "ready" || !state.current.orderId) return;
    setChecking(true);
    setNotice(null);
    try {
      const current = await subscriptionApi<CurrentSubscription>(
        "/api/backend/subscriptions/checkout/status",
        {
          method: "POST",
          body: JSON.stringify({ orderId: state.current.orderId }),
        },
      );
      setState((prev) => (prev.kind === "ready" ? { ...prev, current } : prev));
      setNotice({
        tone: current.active ? "success" : "warning",
        message: current.active
          ? "Pembayaran terkonfirmasi. Langganan aktif."
          : "Pembayaran belum diterima. Jika sudah membayar, tunggu sebentar lalu cek lagi.",
      });
    } catch (error) {
      setNotice({
        tone: "warning",
        message:
          error instanceof Error
            ? error.message
            : "Gagal memeriksa status pembayaran.",
      });
    } finally {
      setChecking(false);
    }
  }

  async function handleCancelPending() {
    setChecking(true);
    setNotice(null);
    try {
      await subscriptionApi("/api/backend/subscriptions/cancel", {
        method: "POST",
      });
      await load();
      setNotice({ tone: "success", message: "Transaksi pending dibatalkan." });
    } catch (error) {
      setNotice({
        tone: "warning",
        message:
          error instanceof Error
            ? error.message
            : "Gagal membatalkan transaksi.",
      });
    } finally {
      setChecking(false);
    }
  }

  if (state.kind === "loading") {
    return (
      <div className="mx-auto flex w-full max-w-5xl items-center justify-center py-20 text-slate-500">
        <LoaderCircle className="mr-2 h-5 w-5 animate-spin" />
        Memuat data langganan...
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <Card>
          <CardContent className="py-10 text-center">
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
          </CardContent>
        </Card>
      </div>
    );
  }

  const { current, plans } = state;
  const active = current.active;
  const pending = current.pending;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Langganan
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola paket, masa berlaku, dan perpanjangan langganan kasir Anda.
          </p>
        </div>
        <ButtonLink href="/settings" variant="secondary" size="sm">
          Kembali ke pengaturan
        </ButtonLink>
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

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="overflow-hidden">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>Status langganan</CardTitle>
              <Badge tone={statusTone(current.status, active)}>
                {statusLabel(current.status, active)}
              </Badge>
            </div>
            <CardDescription>
              Informasi paket dan masa berlaku langganan Anda saat ini.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Paket saat ini
                  </p>
                  <p className="mt-1 text-xl font-semibold text-slate-950">
                    {current.plan?.name ?? "Belum ada paket"}
                  </p>
                  {current.plan?.description ? (
                    <p className="mt-1 text-sm text-slate-500">
                      {current.plan.description}
                    </p>
                  ) : null}
                </div>
                <div className="rounded-xl bg-white p-2 text-brand-600 shadow-sm ring-1 ring-slate-200">
                  <Sparkles size={20} />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-slate-500">
                  <CalendarClock size={16} />
                  <span className="text-xs font-medium uppercase tracking-wide">
                    Masa berlaku sampai
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-950">
                  {current.currentPeriodEnd
                    ? formatDate(current.currentPeriodEnd)
                    : "Belum aktif"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-slate-500">
                  <Clock3 size={16} />
                  <span className="text-xs font-medium uppercase tracking-wide">
                    Sisa waktu
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-950">
                  {typeof current.daysRemaining === "number"
                    ? `${current.daysRemaining} hari`
                    : "—"}
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Harga
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-950">
                  {current.priceAmount
                    ? formatCurrency(current.priceAmount)
                    : current.plan
                      ? formatCurrency(current.plan.priceMonthly)
                      : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Durasi paket
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-950">
                  {current.periodDays ?? current.plan?.durationDays ?? "—"} hari
                </p>
              </div>
            </div>

            {pending ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start gap-3">
                  <CreditCard className="mt-0.5 h-5 w-5 text-amber-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-amber-900">
                      Pembayaran menunggu diselesaikan
                    </p>
                    <p className="mt-1 text-sm text-amber-800">
                      {current.plan?.name ?? "Paket"} ·{" "}
                      {formatCurrency(
                        current.priceAmount ?? current.plan?.priceMonthly ?? 0,
                      )}
                    </p>
                    {current.orderId ? (
                      <p className="mt-1 break-all text-xs text-amber-700">
                        No. transaksi: {current.orderId}
                      </p>
                    ) : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {current.redirectUrl ? (
                        <a
                          href={current.redirectUrl}
                          className="inline-flex h-9 items-center justify-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
                        >
                          Lanjutkan pembayaran
                        </a>
                      ) : null}
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleCheckStatus}
                        disabled={checking || !current.orderId}
                      >
                        {checking ? (
                          <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <RefreshCw className="mr-2 h-4 w-4" />
                        )}
                        Cek status
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setCancelOpen(true)}
                        disabled={checking}
                      >
                        Batalkan transaksi
                      </Button>
                    </div>
                    <p className="mt-3 text-xs text-amber-700">
                      Jika Anda sudah membayar, tunggu beberapa saat lalu cek
                      status. Pada local dev, webhook Midtrans tidak masuk
                      otomatis.
                    </p>
                  </div>
                </div>
              </div>
            ) : active ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-start gap-3">
                  <BadgeCheck className="mt-0.5 h-5 w-5 text-emerald-600" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-900">
                      Langganan aktif
                    </p>
                    <p className="mt-1 text-sm text-emerald-800">
                      Kasir Anda bisa digunakan sampai{" "}
                      {current.currentPeriodEnd
                        ? formatDate(current.currentPeriodEnd)
                        : "masa berlaku berakhir"}
                      . Perpanjangan atau ganti paket bisa dilakukan setelah
                      masa aktif berakhir.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                Langganan belum aktif. Pilih paket di bawah untuk mengaktifkan
                atau memperpanjang langganan.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Perpanjang / ganti paket</CardTitle>
            <CardDescription>
              Pilih paket untuk memperpanjang masa berlaku atau mengganti paket
              langganan.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {plans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                current={current}
                selected={current.plan?.id === plan.id}
                busy={busyPlanId === plan.id}
                onSelect={handleCheckout}
              />
            ))}
            {plans.length === 0 ? (
              <p className="text-sm text-slate-500">
                Belum ada paket yang tersedia.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="text-xs text-slate-500">
        Butuh bantuan? Hubungi admin workspace Anda.{" "}
        <Link
          href="/settings"
          className="font-medium text-brand-700 hover:underline"
        >
          Kembali ke pengaturan
        </Link>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="Batalkan transaksi pending?"
        description="Transaksi pembayaran yang belum selesai akan dibatalkan. Anda bisa memilih paket dan memulai pembayaran lagi kapan saja."
        confirmLabel="Ya, batalkan"
        loading={checking}
        onConfirm={() => {
          setCancelOpen(false);
          void handleCancelPending();
        }}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
