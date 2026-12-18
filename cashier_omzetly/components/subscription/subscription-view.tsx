"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

const FEATURE_GROUPS: { id: string; group: string; items: string[] }[] = [
  { id: "utama", group: "Utama", items: ["Dashboard"] },
  { id: "kasir", group: "Kasir & Pesanan", items: ["Kasir", "Pesanan", "Reservasi", "Riwayat Penjualan", "Cek Stok Cepat"] },
  { id: "operasional", group: "Operasional & Inventori", items: ["Penerimaan barang", "Purchase order", "Saldo stok", "Mutasi stok", "Waste"] },
  { id: "master-data", group: "Master Data", items: ["Produk", "Kategori", "Resep", "Bahan", "Satuan", "Konversi satuan", "Supplier", "Lokasi", "Cabang", "Stok menipis"] },
  { id: "laporan", group: "Laporan & Analitik", items: ["Laporan Utama", "Omzet harian", "Produk terlaris", "Detail Penjualan", "Margin produk", "Valuasi stok", "Arus kas", "Biaya", "Kategori biaya", "Forecast", "Kalkulator", "Rekomendasi", "Audit log"] },
  { id: "traceability", group: "Traceability", items: ["Batch", "Sertifikasi", "Komposisi batch", "QR token"] },
  { id: "toko", group: "Sistem & Pengaturan", items: ["Profil Toko", "Printer", "Chat"] },
  { id: "pengaturan", group: "Pengaturan", items: ["Profil usaha", "Anggota", "Keanggotaan", "Izin peran"] },
];
const ALL_FEATURE_ITEMS = FEATURE_GROUPS.flatMap((g) => g.items);

function PlanFeatures({ features }: { features: string[] }) {
  const selected = Array.isArray(features) ? features : [];
  if (selected.length === 0) return null;

  const allSelected = ALL_FEATURE_ITEMS.length > 0 && ALL_FEATURE_ITEMS.every((f) => selected.includes(f));
  const unknown = selected.filter((f) => !ALL_FEATURE_ITEMS.includes(f));
  const selectedGroups = FEATURE_GROUPS.map((g) => {
    const items = g.items.filter((f) => selected.includes(f));
    return { ...g, selectedItems: items };
  }).filter((g) => g.selectedItems.length > 0);

  // Kalau semua fitur dipilih: tampilkan nama grup (hamburger) saja, tanpa isi.
  if (allSelected) {
    return (
      <div className="mt-4 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Semua fitur termasuk</p>
        <div className="space-y-1.5">
          {FEATURE_GROUPS.map((g) => (
            <div key={g.id} className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-700">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
              <span className="font-medium">{g.group}</span>
            </div>
          ))}
          {unknown.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {unknown.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-slate-600">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-500" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    );
  }

  // Kalau hanya sedikit fitur (<= 6) tampilkan langsung itemnya.
  if (selected.length <= 6) {
    return (
      <ul className="mt-4 space-y-2">
        {selected.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-sm text-slate-600">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-500" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    );
  }

  // Partial: tampilkan per grup (nama grup + item yang dipilih).
  return (
    <div className="mt-4 space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fitur termasuk</p>
      <div className="space-y-2">
        {selectedGroups.map((g) => {
          const full = g.selectedItems.length === g.items.length;
          return (
            <div key={g.id} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-2 text-sm text-slate-800">
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
                <span className="font-medium">{g.group}</span>
                <span className="ml-auto text-xs text-slate-500">{full ? "Semua" : `${g.selectedItems.length}/${g.items.length}`}</span>
              </div>
              {!full ? (
                <ul className="mt-2 space-y-1 pl-6">
                  {g.selectedItems.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-xs text-slate-600">
                      <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          );
        })}
        {unknown.length > 0 ? (
          <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
            <p className="text-sm font-medium text-slate-800">Fitur lainnya</p>
            <ul className="mt-2 space-y-1 pl-1">
              {unknown.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-xs text-slate-600">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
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
  const canCheckout = !busy;
  const label = current.active
    ? isCurrent
      ? "Perpanjang sekarang"
      : "Upgrade / ganti paket"
    : isCurrent
      ? "Pilih paket ini"
      : "Pilih paket ini";

  return (
    <div
      className={[
        "rounded-2xl border p-4 transition",
        selected
          ? "border-brand-300 bg-brand-50/40 shadow-sm"
          : "border-slate-200 bg-white",
      ].join(" ")}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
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

      <PlanFeatures features={plan.features} />

      <div className="mt-4">
        <Button
          type="button"
          variant={selected ? "primary" : "secondary"}
          className="w-full"
          disabled={!canCheckout}
          onClick={() => onSelect(plan.id)}
        >
          {busy ? "Memproses..." : label}
        </Button>
        {current.active && isCurrent ? (
          <p className="mt-2 text-center text-[11px] text-slate-500">
            Perpanjangan membuat periode baru yang berjalan bersamaan. Sisa waktu tiap periode ditampilkan terpisah.
          </p>
        ) : null}
        {current.active && !isCurrent ? (
          <p className="mt-2 text-center text-[11px] text-slate-500">
            Upgrade bisa dilakukan sekarang tanpa menunggu masa aktif berakhir.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function SubscriptionView() {
  const router = useRouter();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [checking, setChecking] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "success" | "warning";
    message: string;
  } | null>(null);

  async function load(showError = true) {
    try {
      const [plans, current] = await Promise.all([
        subscriptionApi<SubscriptionPlan[]>("/api/backend/subscriptions/plans/for-me"),
        subscriptionApi<CurrentSubscription>(
          "/api/backend/subscriptions/current",
        ),
      ]);
      const visiblePlans = plans.filter((p) => {
        const max = p.maxPurchasesPerTenant;
        const used = p.purchasesUsed ?? 0;
        if (max == null) return true; // tanpa batas
        return used < max; // sembunyikan jika sudah habis limit
      });
      setState({ kind: "ready", plans: visiblePlans, current });
    } catch (error) {
      if (showError) {
        setState({
          kind: "error",
          message:
            error instanceof Error
              ? error.message
              : "Gagal memuat data langganan.",
        });
      }
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
    // Data langganan hanya perlu dimuat sekali saat komponen tampil.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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


  // Saat kembali dari Midtrans dengan ?paid=1, sinkronkan status pembayaran
  // otomatis (webhook bisa terlambat masuk).
  const paidCheckedRef = useRef(false);
  const verifyPaidTimersRef = useRef<number[]>([]);

  // Status langganan bisa berubah saat pembayaran selesai di tab lain atau
  // lewat webhook. Segarkan data setiap halaman ditampilkan lagi (termasuk
  // dari back/forward cache) supaya status "Free" lama tidak menggantung.
  useEffect(() => {
    const refresh = () => {
      void load(false);
    };
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const paid = new URLSearchParams(window.location.search).get("paid");
    if (paid !== "1" || paidCheckedRef.current) return;
    if (state.kind !== "ready") return;
    paidCheckedRef.current = true;

    const current = state.current;
    if (!current.orderId) return;

    let attempt = 0;
    const run = async () => {
      try {
        const updated = await subscriptionApi<CurrentSubscription>(
          "/api/backend/subscriptions/checkout/status",
          {
            method: "POST",
            body: JSON.stringify({ orderId: current.orderId }),
          },
        );
        setState((prev) =>
          prev.kind === "ready" ? { ...prev, current: updated } : prev,
        );
        if (updated.active && !updated.pending) {
          setNotice({
            tone: "success",
            message: "Pembayaran terkonfirmasi. Langganan Anda sudah aktif.",
          });
          return;
        }
      } catch {
        // Webhook mungkin belum sampai; coba lagi beberapa kali.
      }
      if (attempt < 2) {
        attempt += 1;
        const timer = window.setTimeout(() => void run(), 2500 * attempt);
        verifyPaidTimersRef.current.push(timer);
      } else {
        setNotice({
          tone: "warning",
          message:
            "Pembayaran belum terkonfirmasi otomatis. Klik Cek status jika Anda sudah menyelesaikan pembayaran.",
        });
      }
    };
    void run();

    return () => {
      verifyPaidTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      verifyPaidTimersRef.current = [];
    };
  }, [state.kind, state.kind === "ready" ? state.current.orderId : null]);

  function handleSelectPlan(planId: string) {
    // Pembelian selalu diselesaikan di halaman detail pembayaran.
    router.push(`/subscription/detail?planId=${encodeURIComponent(planId)}` as never);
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
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={checking}
            onClick={async () => {
              await load(false);
              setNotice({ tone: "success", message: "Status langganan diperbarui." });
            }}
          >
            <RefreshCw size={14} className={checking ? "animate-spin" : ""} />
            Segarkan status
          </Button>
          <ButtonLink href={"/subscription/history" as const} variant="secondary" size="sm">
            Riwayat pembayaran
          </ButtonLink>
          <ButtonLink href="/settings" variant="secondary" size="sm">
            Kembali ke pengaturan
          </ButtonLink>
        </div>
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
              <div className="flex flex-wrap items-start justify-between gap-3">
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

            {current.periods.length > 0 ? (
              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Masa aktif terpisah
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Setiap pembelian berjalan bersamaan. Sisa waktu dihitung per paket,
                  tidak digabung menjadi satu total.
                </p>
                <div className="mt-3 space-y-2">
                  {current.periods.map((period) => (
                    <div
                      key={period.invoiceId}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">
                          {period.planName}
                        </p>
                        <p className="text-xs text-slate-500">
                          Aktif sampai {formatDate(period.expiresAt)}
                        </p>
                      </div>
                      <Badge tone={period.daysRemaining > 0 ? "info" : "neutral"}>
                        {period.daysRemaining} hari
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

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
                      . Perpanjang atau ganti paket bisa dilakukan sekarang. Setiap pembelian punya masa aktif sendiri yang berjalan bersamaan.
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

        <Card id="perpanjang">
          <CardHeader>
            <CardTitle>Perpanjang / ganti paket</CardTitle>
            <CardDescription>
              Pilih paket untuk memperpanjang masa berlaku atau mengganti paket
              langganan.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              <p>
                <span className="font-medium text-slate-700">Masa aktif berjalan bersamaan:</span> setiap pembelian punya sisa waktunya sendiri dan tidak digabung menjadi satu total.
              </p>
              <p className="mt-1">
                <span className="font-medium text-slate-700">Contoh:</span> trial 30 hari lalu beli paket 30 hari tetap tampil terpisah (bukan 60 hari).
              </p>
            </div>
            {plans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                current={current}
                selected={current.plan?.id === plan.id}
                busy={false}
                onSelect={handleSelectPlan}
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
