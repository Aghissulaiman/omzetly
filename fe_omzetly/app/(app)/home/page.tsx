import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowRightIcon, ButtonLink } from "@/components/ui";
import { DashboardOverview } from "@/components/homepage/dashboard-overview";
import { DashboardSkeleton } from "@/components/homepage/dashboard-skeleton";

export const metadata: Metadata = {
  title: "Ringkasan Bisnis",
};

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand-100/70 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-indigo-100/50 blur-3xl" />

        <div className="relative flex flex-col gap-6 px-5 py-6 sm:px-7 sm:py-7 lg:flex-row lg:items-center lg:justify-between">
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
              Pantau omzet, transaksi, stok, dan margin usaha dalam satu
              tampilan yang ringkas.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
            <ButtonLink href={"/modules/sales" as never} className="group gap-2">
              Catat penjualan
              <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </ButtonLink>
            <ButtonLink href={"/modules/reports-daily" as never} variant="secondary">
              Lihat laporan
            </ButtonLink>
          </div>
        </div>
      </section>

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardOverview />
      </Suspense>
    </div>
  );
}
