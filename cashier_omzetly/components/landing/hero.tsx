"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowRightIcon, ButtonLink, CheckIcon } from "@/components/ui";
import { cn } from "@/lib/cn";

const HIGHLIGHTS = ["Gratis 30 hari", "Tanpa kartu kredit", "Setup 5 menit"];

const CHART_BARS = [38, 52, 44, 68, 60, 82, 74];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

const barVariants: Variants = {
  hidden: { scaleY: 0, opacity: 0.4 },
  visible: (index: number) => ({
    scaleY: 1,
    opacity: 1,
    transition: {
      duration: 0.5,
      delay: 0.25 + index * 0.06,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

export function Hero({ compact = false }: { compact?: boolean }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      className={cn(
        "relative flex min-h-[calc(100vh-4rem)] items-center overflow-hidden bg-slate-50/60",
        compact ? "max-w-5xl" : "",
      )}
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* KIRI — teks & CTA */}
          <motion.div
            className="text-center lg:text-left"
            variants={shouldReduceMotion ? undefined : containerVariants}
            initial={shouldReduceMotion ? false : "hidden"}
            animate="visible"
          >
            <motion.h1
              variants={shouldReduceMotion ? undefined : itemVariants}
              className="mt-5 text-3xl font-bold leading-[1.15] tracking-tight text-slate-950 sm:text-4xl lg:text-5xl"
            >
              Kelola omzet, stok, dan tim{" "}
              <span className="text-brand-600">tanpa spreadsheet.</span>
            </motion.h1>

            <motion.p
              variants={shouldReduceMotion ? undefined : itemVariants}
              className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-slate-600 lg:mx-0"
            >
              Catat penjualan, pantau stok, dan lihat margin usaha Anda dalam
              satu dashboard. Fokus jualan, bukan utak-atik angka.
            </motion.p>

            <motion.div
              variants={shouldReduceMotion ? undefined : itemVariants}
              className="mt-7 flex flex-col items-center gap-3 sm:flex-row lg:items-start"
            >
              <ButtonLink
                href="/register"
                size="lg"
                className="group w-full gap-2 sm:w-auto"
              >
                Ayo mulai sekarang
                <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </ButtonLink>
              <ButtonLink
                href="/login"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
              >
                Lihat demo
              </ButtonLink>
            </motion.div>

            <motion.ul
              variants={shouldReduceMotion ? undefined : itemVariants}
              className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-slate-500 lg:justify-start"
            >
              {HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <CheckIcon className="h-4 w-4 text-brand-600" />
                  {item}
                </li>
              ))}
            </motion.ul>
          </motion.div>

          {/* KANAN — visual dashboard */}
          <motion.div
            className="relative"
            initial={
              shouldReduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{
              duration: 0.55,
              delay: 0.15,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <motion.div
              animate={shouldReduceMotion ? undefined : { y: [0, -5, 0] }}
              transition={
                shouldReduceMotion
                  ? undefined
                  : {
                      duration: 5,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }
              }
              className="overflow-hidden rounded-2xl bg-white shadow-2xl shadow-slate-900/10 ring-1 ring-slate-900/5"
            >
              <div className="flex items-center gap-1.5 bg-slate-100/70 px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="ml-3 text-xs text-slate-400">
                  app.omzetly.com/dashboard
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div>
                  <p className="text-xs text-slate-500">Omzet hari ini</p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                    Rp 2.480.000
                  </p>
                  <div className="mt-4 flex h-16 items-end gap-1.5">
                    {CHART_BARS.map((h, i) => (
                      <motion.div
                        key={i}
                        custom={i}
                        variants={shouldReduceMotion ? undefined : barVariants}
                        initial={shouldReduceMotion ? false : "hidden"}
                        animate="visible"
                        whileHover={
                          shouldReduceMotion
                            ? undefined
                            : { scaleY: 1.08, opacity: 1 }
                        }
                        className="flex-1 origin-bottom rounded-t bg-brand-500/80 transition-colors hover:bg-brand-600"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500">Transaksi</p>
                    <p className="mt-1 font-semibold text-slate-900">86</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Margin</p>
                    <p className="mt-1 font-semibold text-emerald-600">
                      +12,4%
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Glow lembut di belakang */}
            <motion.div
              aria-hidden="true"
              animate={
                shouldReduceMotion
                  ? undefined
                  : { scale: [1, 1.08, 1], opacity: [0.5, 0.7, 0.5] }
              }
              transition={
                shouldReduceMotion
                  ? undefined
                  : { duration: 6, repeat: Infinity, ease: "easeInOut" }
              }
              className="pointer-events-none absolute -right-10 -top-10 -z-10 h-48 w-48 rounded-full bg-brand-200/50 blur-3xl"
            />
            <motion.div
              aria-hidden="true"
              animate={
                shouldReduceMotion
                  ? undefined
                  : { scale: [1, 1.06, 1], opacity: [0.4, 0.6, 0.4] }
              }
              transition={
                shouldReduceMotion
                  ? undefined
                  : {
                      duration: 7,
                      delay: 1,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }
              }
              className="pointer-events-none absolute -bottom-10 -left-10 -z-10 h-40 w-40 rounded-full bg-indigo-200/40 blur-3xl"
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
