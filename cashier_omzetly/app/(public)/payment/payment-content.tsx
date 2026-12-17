"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, CreditCard, ShieldCheck, Wallet } from "lucide-react";
import { getQrisSettings, QRIS_CHANGE_EVENT, type QrisSettings } from "@/lib/payment-settings";

const PLAN_MAP: Record<string, { name: string; price: string; period: string; features: string[] }> = {
  free: {
    name: "Coba Gratis",
    price: "Rp0",
    period: "30 hari",
    features: ["Akses fitur paket Tumbuh", "Tanpa kartu kredit", "Bisa upgrade kapan saja"],
  },
  growth: {
    name: "Tumbuh",
    price: "Rp149.000",
    period: "per bulan",
    features: ["Pencatatan transaksi kasir", "Manajemen stok bahan", "Laporan penjualan dasar", "Satu cabang usaha"],
  },
  business: {
    name: "Bisnis",
    price: "Rp299.000",
    period: "per bulan",
    features: ["Semua fitur paket Tumbuh", "Laporan keuangan dan margin", "Analisis penjualan dan stok", "Multi cabang & hak akses tim"],
  },
};

const METHODS = [
  { id: "qris", label: "QRIS", desc: "Scan QR dari aplikasi pembayaran", icon: Wallet },
  { id: "transfer", label: "Transfer Bank", desc: "Virtual account (sementara)", icon: CreditCard },
] as const;

export function PaymentContent() {
  const params = useSearchParams();
  const planId = params.get("plan") ?? "business";
  const tenant = params.get("tenant") ?? "Workspace Anda";
  const email = params.get("email") ?? "-";

  const plan = useMemo(() => PLAN_MAP[planId] ?? PLAN_MAP.business, [planId]);
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"]>("qris");
  const [paid, setPaid] = useState(false);
  const [qris, setQris] = useState<QrisSettings>({ image: "", merchant: "", updatedAt: null });

  useEffect(() => {
    const load = () => setQris(getQrisSettings());
    load();
    window.addEventListener(QRIS_CHANGE_EVENT, load);
    return () => window.removeEventListener(QRIS_CHANGE_EVENT, load);
  }, []);

  if (paid) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] px-4 py-10 text-slate-900">
        <div className="mx-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">Pembayaran diterima (sementara)</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Ini adalah halaman pembayaran sementara untuk simulasi alur. Paket <span className="font-semibold text-slate-800">{plan.name}</span> untuk{" "}
            <span className="font-semibold text-slate-800">{tenant}</span> dicatat sebagai diproses.
          </p>
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-slate-500">Email</span>
              <span className="font-medium text-slate-900">{email}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-slate-500">Metode</span>
              <span className="font-medium text-slate-900">{METHODS.find((m) => m.id === method)?.label}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-slate-500">Total</span>
              <span className="font-semibold text-slate-900">{plan.price}</span>
            </div>
          </div>
          <Link
            href="/login"
            className="mt-6 flex h-11 w-full items-center justify-center rounded-lg bg-blue-500 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-600"
          >
            Masuk ke akun
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] px-4 py-8 text-slate-900 sm:py-10">
      <div className="mx-auto w-full max-w-4xl">
        <Link href="/register" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke pendaftaran
        </Link>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-600">Pembayaran</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Aktifkan paket Anda</h1>
            <p className="mt-2 text-sm text-slate-600">Halaman pembayaran sementara. Integrasi payment gateway akan dipasang berikutnya.</p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
            Sementara / simulasi
          </span>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_0.9fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Metode pembayaran</h2>
            <p className="mt-1 text-sm text-slate-500">Pilih metode pembayaran yang diinginkan.</p>

            <div className="mt-4 space-y-3">
              {METHODS.map((item) => {
                const Icon = item.icon;
                const active = method === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMethod(item.id)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${
                      active ? "border-blue-300 bg-blue-50/50 ring-1 ring-blue-200" : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600"}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">{item.label}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">{item.desc}</span>
                    </span>
                    <span className={`mt-1 flex h-5 w-5 items-center justify-center rounded-full border ${active ? "border-blue-500 bg-blue-500" : "border-slate-300 bg-white"}`}>
                      {active ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            {method === "qris" && qris.image ? (
              <div className="mt-4 rounded-2xl border-2 border-blue-100 bg-blue-50/30 p-4 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Scan QRIS</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qris.image}
                  alt={`QRIS ${qris.merchant || "usaha"}`}
                  className="mx-auto mt-3 h-56 w-56 max-w-full rounded-xl bg-white object-contain p-2 shadow-sm ring-1 ring-slate-200 sm:h-64 sm:w-64"
                />
                <p className="mt-3 text-base font-bold text-slate-900">{qris.merchant || "QRIS usaha"}</p>
                <p className="mt-1 text-xs text-slate-600">Scan pakai aplikasi e-wallet/banking, lalu lanjutkan konfirmasi.</p>
              </div>
            ) : null}

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Detail akun</p>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-slate-500">Workspace</span>
                  <span className="font-medium text-slate-900">{tenant}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-slate-500">Email</span>
                  <span className="font-medium text-slate-900">{email}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPaid(true)}
              className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-600"
            >
              Konfirmasi pembayaran (simulasi)
            </button>

            <p className="mt-3 flex items-center justify-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5" /> Pembayaran aman. Halaman ini sementara.
            </p>
          </section>

          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Ringkasan paket</h2>
            <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/50 p-4">
              <p className="text-sm font-semibold text-slate-900">{plan.name}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {plan.price}
                <span className="ml-1 text-sm font-normal text-slate-500">/ {plan.period}</span>
              </p>
            </div>

            <ul className="mt-4 space-y-2.5">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-slate-600">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>

            <div className="mt-6 space-y-2 border-t border-slate-200 pt-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="text-slate-900">{plan.price}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Biaya layanan</span>
                <span className="text-slate-900">Rp0</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-2 font-semibold">
                <span className="text-slate-900">Total</span>
                <span className="text-blue-700">{plan.price}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
