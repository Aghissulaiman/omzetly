"use client";

import { motion, type Variants } from "framer-motion";
import { CheckIcon } from "@/components/ui";
import { LandingMotionProvider } from "./motion-provider";
import type { SubscriptionPlan } from "@/lib/api/subscription";

export type LandingPlan = Pick<
  SubscriptionPlan,
  | "name"
  | "description"
  | "priceMonthly"
  | "durationDays"
  | "features"
  | "isFeatured"
> & { id?: string };

const fallbackPlans: LandingPlan[] = [
  {
    name: "Tumbuh",
    description: "Untuk usaha yang mulai rapi",
    priceMonthly: 149000,
    durationDays: 30,
    features: [
      "Kelola pasokan bahan baku",
      "Fitur kasir",
      "Kelola keuangan",
      "Analisis penjualan",
    ],
    isFeatured: false,
  },
  {
    name: "Bisnis",
    description: "Untuk operasional penuh",
    priceMonthly: 299000,
    durationDays: 30,
    features: [
      "Kelola pasokan bahan baku",
      "Kelola penjualan",
      "Kelola laporan keuangan",
      "Fitur kasir",
      "Analisis bahan baku",
      "Analisis penjualan",
      "Analisis keuangan",
      "Asisten AI",
    ],
    isFeatured: true,
  },
  {
    name: "Coba",
    description: "Rasakan fitur Tumbuh gratis",
    priceMonthly: 0,
    durationDays: 30,
    features: [
      "Semua fitur Tumbuh",
      "Tanpa kartu kredit",
      "Bisa upgrade kapan saja",
    ],
    isFeatured: false,
  },
];

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
  },
};

function formatPrice(priceMonthly?: number) {
  const value = Number(priceMonthly ?? 0);
  if (!Number.isFinite(value) || value <= 0) return "Gratis";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPeriod(days?: number) {
  const d = Number(days ?? 30);
  if (!Number.isFinite(d) || d <= 0) return "/bulan";
  if (d === 30) return "/bulan";
  return `/${d} hari`;
}

export function LandingPricing({ plans }: { plans?: LandingPlan[] }) {
  const list = (plans && plans.length > 0 ? plans : fallbackPlans).slice(0, 6);

  return (
    <LandingMotionProvider>
      <section id="harga" className="scroll-mt-20 py-14 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: "some" }}
            variants={container}
          >
            <p className="text-sm font-medium text-brand-600">Harga</p>
            <motion.h2
              variants={item}
              className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:mt-4 sm:text-4xl"
            >
              Pilih sesuai tahap usaha Anda
            </motion.h2>
            <motion.p
              variants={item}
              className="mt-3 text-sm leading-relaxed text-slate-600 sm:mt-4 sm:text-base"
            >
              Mulai dari yang paling dibutuhkan, upgrade saat usaha berkembang.
            </motion.p>
          </motion.div>

          {/* Mobile: horizontal snap (tidak panjang ke bawah). Desktop: grid 3 kolom. */}
          <motion.div
            className="mt-8 -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mt-12 sm:-mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 sm:pt-4 lg:mt-16 lg:grid-cols-3 lg:items-stretch"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: "some" }}
            variants={container}
          >
            {list.map((plan) => {
              const highlight = Boolean(plan.isFeatured);
              const features = Array.isArray(plan.features)
                ? plan.features
                : [];
              const isFree = Number(plan.priceMonthly ?? 0) <= 0;

              return (
                <motion.div
                  key={plan.id ?? plan.name}
                  variants={item}
                  className={`relative flex w-[84%] min-w-[280px] shrink-0 snap-center sm:w-auto sm:min-w-0 sm:shrink ${highlight ? "lg:-my-3" : ""}`}
                >
                  <div
                    className={`relative flex w-full flex-col rounded-2xl p-5 transition-shadow duration-300 sm:p-7 ${
                      highlight
                        ? "border border-brand-200 bg-white shadow-lg shadow-brand-600/10 ring-1 ring-brand-600/10 sm:shadow-xl"
                        : "border border-slate-200 bg-white shadow-sm hover:shadow-md"
                    }`}
                  >
                    {highlight && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                        Paling populer
                      </span>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-base font-semibold text-slate-900 sm:text-lg">
                        {plan.name}
                      </h3>
                      {highlight && (
                        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
                          Populer
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 text-sm text-slate-500">
                      {plan.description || "Paket langganan Omzetly"}
                    </p>

                    <div className="mt-4 flex items-baseline gap-1 sm:mt-6">
                      <span
                        className={`text-3xl font-semibold tracking-tight sm:text-4xl ${
                          highlight ? "text-brand-700" : "text-slate-900"
                        }`}
                      >
                        {formatPrice(plan.priceMonthly)}
                      </span>
                      {!isFree && (
                        <span className="text-sm font-normal text-slate-500">
                          {formatPeriod(plan.durationDays)}
                        </span>
                      )}
                    </div>

                    <ul className="mt-5 flex-1 space-y-2.5 border-t border-slate-100 pt-5 sm:mt-8 sm:space-y-3 sm:pt-6">
                      {features.map((feature, idx) => (
                        <li
                          key={feature}
                          className={`gap-3 text-sm text-slate-700 ${idx > 4 ? "hidden sm:flex" : "flex"}`}
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                              highlight
                                ? "bg-brand-50 text-brand-600"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <CheckIcon className="h-3 w-3" />
                          </span>
                          <span className="leading-relaxed">{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <motion.a
                      href="/register"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      className={`mt-6 flex h-11 items-center justify-center rounded-xl text-sm font-medium transition-all duration-300 sm:mt-8 ${
                        highlight
                          ? "bg-brand-600 text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700 hover:shadow-brand-600/40"
                          : "border border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {isFree ? "Coba gratis" : `Mulai ${plan.name}`}
                    </motion.a>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
          <p className="mt-3 text-center text-[11px] text-slate-400 sm:hidden">Geser untuk lihat paket lain →</p>
        </div>
      </section>
    </LandingMotionProvider>
  );
}
