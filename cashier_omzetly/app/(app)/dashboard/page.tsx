import type { Metadata } from "next";
import { ArrowRightIcon, ButtonLink } from "@/components/ui";
import { DashboardOverview } from "@/components/homepage/dashboard-overview";

export const metadata: Metadata = {
  title: "Ringkasan Bisnis",
};

export default function DashboardPage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-white to-brand-50/70 px-5 py-6 sm:px-7 sm:py-7">
        <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-brand-100/60 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-56 w-56 rounded-full bg-indigo-100/50 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
                Dashboard
              </p>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
              Ringkasan bisnis Anda
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Pantau omzet, transaksi, produk terlaris, dan kondisi stok dalam
              satu tampilan. Gunakan filter periode untuk melihat pencapaian
              pada rentang waktu yang lebih jelas.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
            <ButtonLink href="/home" className="group gap-2">
              Buka kasir
              <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </ButtonLink>
            <ButtonLink href="/reports" variant="secondary">
              Laporan lengkap
            </ButtonLink>
          </div>
        </div>
      </section>

      <DashboardOverview />
    </div>
  );
}
