"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bell,
  Boxes,
  Check,
  LayoutDashboard,
  MoreHorizontal,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LandingMotionProvider } from "./motion-provider";

const HIGHLIGHTS = ["Gratis 30 hari", "Tanpa kartu kredit", "Setup 5 menit"];

const MAIN_BARS = [28, 42, 36, 55, 48, 72, 96, 64, 52, 44, 38, 30, 24, 18];

const SIDEBAR_ITEMS = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Penjualan", icon: ShoppingBag },
  { label: "Stok", icon: Boxes },
  { label: "Pelanggan", icon: Users },
  { label: "Laporan", icon: BarChart3 },
];

const CHANNEL_BARS = [
  { label: "Kasir", height: "88%", tone: "bg-brand-600" },
  { label: "Online", height: "66%", tone: "bg-brand-500" },
  { label: "Reseller", height: "74%", tone: "bg-brand-400" },
  { label: "Marketplace", height: "48%", tone: "bg-brand-300" },
];

const TOP_LIST = [
  {
    name: "Kopi Susu Aren",
    value: "84",
    pct: "+18%",
    tone: "text-emerald-600",
  },
  {
    name: "Croissant Butter",
    value: "62",
    pct: "+11%",
    tone: "text-emerald-600",
  },
  { name: "Matcha Latte", value: "45", pct: "-3%", tone: "text-rose-500" },
];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.38,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

export function Hero({ compact = false }: { compact?: boolean }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <LandingMotionProvider>
      <section
        className={cn(
          "relative flex min-h-[calc(100vh-4rem)] flex-col items-center overflow-hidden bg-gradient-to-b from-brand-100/80 via-background to-surface pb-0 pt-8 sm:pt-14",
          compact ? "max-w-5xl" : "",
        )}
      >
        {/* Awan / langit statis (ringan, tanpa blur besar) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 60% 45% at 12% 18%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 70%)," +
              "radial-gradient(ellipse 55% 40% at 88% 22%, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 70%)," +
              "radial-gradient(ellipse 50% 35% at 70% 8%, rgba(219,234,254,0.8) 0%, rgba(219,234,254,0) 70%)," +
              "radial-gradient(ellipse 45% 35% at 25% 10%, rgba(224,242,254,0.85) 0%, rgba(224,242,254,0) 70%)",
          }}
        />

        {/* Konten tengah */}
        <motion.div
          className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 text-center sm:px-8"
          variants={shouldReduceMotion ? undefined : containerVariants}
          initial={shouldReduceMotion ? false : "hidden"}
          animate="visible"
        >
          <motion.h1
            variants={shouldReduceMotion ? undefined : itemVariants}
            className="text-[1.75rem] font-bold leading-[1.15] tracking-tight text-foreground sm:text-4xl md:text-[2.85rem]"
          >
            Kelola Omzet & Stok
            <br />
            <span className="text-brand-600">Didukung Data Otomatis</span>
          </motion.h1>

          <motion.p
            variants={shouldReduceMotion ? undefined : itemVariants}
            className="mt-3 max-w-lg text-sm leading-relaxed text-muted sm:mt-3.5 sm:text-base"
          >
            Catat penjualan, pantau stok, dan lihat margin usaha Anda dalam satu
            dashboard. Fokus jualan, bukan utak-atik angka.
          </motion.p>

          <motion.div
            variants={shouldReduceMotion ? undefined : itemVariants}
            className="mt-5 flex w-full flex-col items-center gap-2.5 sm:mt-6 sm:w-auto sm:flex-row"
          >
            <ButtonLink
              href="/register"
              size="lg"
              className="group w-full gap-2 rounded-full bg-brand-600 px-6 text-white shadow-md shadow-brand-600/20 hover:bg-brand-700 hover:text-white dark:text-slate-950 dark:hover:text-slate-950 sm:w-auto"
            >
              Ayo mulai sekarang
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </ButtonLink>

            <a
              href="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 hover:text-white sm:w-auto"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/20">
                <Play className="h-3 w-3 fill-emerald-400 text-emerald-400" />
              </span>
              Lihat demo
            </a>
          </motion.div>

          <motion.ul
            variants={shouldReduceMotion ? undefined : itemVariants}
            className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted sm:mt-5"
          >
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-1">
                <Check className="h-3.5 w-3.5 text-brand-600" />
                {item}
              </li>
            ))}
          </motion.ul>
        </motion.div>

        {/* AREA DEVICE MOCKUP */}
        <div className="relative mx-auto mt-5 w-full max-w-5xl px-3 sm:mt-6 sm:px-8">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.5,
              delay: 0.12,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="relative mx-auto w-full sm:h-[295px] md:h-[345px]"
            style={{ perspective: "1600px" }}
          >
            {/* Device belakang (tablet kiri) — hanya sm ke atas */}
            <div
              aria-hidden="true"
              className="absolute bottom-0 left-0 z-0 hidden w-[44%] overflow-hidden rounded-[22px] border-[8px] border-slate-950 bg-surface shadow-xl sm:block"
              style={{
                transform:
                  "perspective(1400px) rotateY(14deg) rotateZ(-6deg) translateY(14px) translateX(-16px)",
              }}
            >
              <div className="flex h-[280px] bg-background/70">
                <div className="w-20 border-r border-border p-2.5">
                  <div className="mb-3 flex items-center gap-1 text-[9px] font-bold text-foreground">
                    <span className="h-3 w-3 rounded bg-brand-600" />
                    Omzetly
                  </div>
                  <div className="space-y-2">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div
                        key={i}
                        className={cn(
                          "h-4 rounded-md",
                          i === 1 ? "bg-brand-100" : "bg-brand-50",
                        )}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex-1 space-y-2.5 p-3">
                  <div className="h-4 w-28 rounded bg-brand-100" />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div className="h-12 rounded-lg bg-surface ring-1 ring-border" />
                    <div className="h-12 rounded-lg bg-surface ring-1 ring-border" />
                    <div className="h-12 rounded-lg bg-surface ring-1 ring-border" />
                  </div>
                  <div className="h-28 rounded-lg bg-surface p-2 ring-1 ring-border">
                    <div className="flex h-full items-end gap-1">
                      {[40, 65, 50, 80, 55, 90, 70].map((h, idx) => (
                        <div
                          key={idx}
                          className={cn(
                            "flex-1 rounded-t",
                            idx === 5 ? "bg-brand-600" : "bg-brand-100",
                          )}
                          style={{ height: `${h}%` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Device utama — relative di mobile, absolute 3D di sm ke atas */}
            <div className="relative z-10 w-full overflow-hidden rounded-[18px] border-[6px] border-slate-950 bg-surface shadow-xl shadow-brand-950/20 sm:absolute sm:bottom-0 sm:left-1/2 sm:w-[82%] sm:rounded-[26px] sm:border-[10px] sm:shadow-2xl sm:shadow-brand-950/25 sm:[transform:perspective(1500px)_rotateX(6deg)_rotateY(-3deg)_rotateZ(0.6deg)_translateX(-50%)_translateY(12px)]">
              {/* Topbar dalam layar */}
              <div className="flex items-center justify-between border-b border-border bg-surface px-3 py-2 sm:px-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-600 text-white dark:text-slate-950">
                    <Sparkles className="h-3 w-3" />
                  </span>
                  <span className="text-[11px] font-bold text-foreground">
                    Omzetly
                  </span>
                  <span className="hidden rounded-full bg-brand-50 px-2 py-0.5 text-[9px] text-muted sm:inline-block">
                    app.omzetly.com
                  </span>
                </div>

                <div className="hidden items-center gap-1.5 rounded-full bg-brand-50/80 px-2.5 py-1 text-[9px] text-muted sm:flex">
                  <Search className="h-2.5 w-2.5" />
                  Cari transaksi...
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-50 text-muted">
                    <Bell className="h-2.5 w-2.5" />
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-1 text-[9px] font-semibold text-white dark:text-slate-950">
                    + Transaksi
                  </span>
                </div>
              </div>

              {/* Body dashboard */}
              <div className="flex bg-surface">
                {/* Sidebar — hanya sm ke atas */}
                <aside className="hidden w-28 shrink-0 border-r border-border bg-background/60 p-2.5 sm:block sm:w-32">
                  <p className="mb-2 px-1 text-[8px] font-semibold uppercase tracking-wider text-muted">
                    Menu
                  </p>
                  <ul className="space-y-1">
                    {SIDEBAR_ITEMS.map(({ label, icon: Icon, active }) => (
                      <li
                        key={label}
                        className={cn(
                          "flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10px] font-medium",
                          active
                            ? "bg-brand-600 text-white shadow-sm dark:text-slate-950"
                            : "text-muted",
                        )}
                      >
                        <Icon className="h-3 w-3" />
                        {label}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6 rounded-lg bg-surface p-2 ring-1 ring-border">
                    <p className="text-[8px] font-semibold text-foreground">
                      Paket Pro
                    </p>
                    <p className="mt-0.5 text-[8px] text-muted">
                      14 hari tersisa
                    </p>
                    <div className="mt-1.5 h-1 rounded-full bg-brand-100">
                      <div className="h-full w-3/4 rounded-full bg-brand-600" />
                    </div>
                  </div>
                </aside>

                {/* Main content */}
                <div className="min-w-0 flex-1 p-3 sm:p-4">
                  {/* Salam & ringkasan */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-foreground sm:text-sm">
                        Selamat pagi, Budi
                      </p>
                      <p className="mt-0.5 text-[9px] text-muted sm:text-[10px]">
                        Ringkasan performa usaha Anda hari ini.
                      </p>
                    </div>
                    <MoreHorizontal className="h-3.5 w-3.5 text-muted" />
                  </div>

                  {/* KPI row */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:mt-3">
                    <div className="rounded-lg bg-background px-2.5 py-1.5 ring-1 ring-border">
                      <p className="text-[8px] text-muted">Total Omzet</p>
                      <p className="text-[11px] font-bold text-foreground sm:text-xs">
                        Rp 2.480.000{" "}
                        <span className="text-[9px] font-semibold text-emerald-600">
                          +12%
                        </span>
                      </p>
                    </div>
                    <div className="rounded-lg bg-background px-2.5 py-1.5 ring-1 ring-border">
                      <p className="text-[8px] text-muted">Transaksi</p>
                      <p className="text-[11px] font-bold text-foreground sm:text-xs">
                        86{" "}
                        <span className="text-[9px] font-semibold text-emerald-600">
                          +8%
                        </span>
                      </p>
                    </div>
                    <div className="hidden rounded-lg bg-background px-2.5 py-1.5 ring-1 ring-border md:block">
                      <p className="text-[8px] text-muted">Margin</p>
                      <p className="text-[11px] font-bold text-emerald-600 sm:text-xs">
                        24,5%
                      </p>
                    </div>
                  </div>

                  {/* Chart + panel kanan */}
                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:mt-3 sm:grid-cols-3">
                    {/* Bar chart */}
                    <div className="rounded-xl border border-border bg-surface p-2.5 sm:col-span-2">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-[10px] font-semibold text-foreground">
                          Analisis Omzet
                        </p>
                        <span className="flex items-center gap-1 rounded-full bg-brand-50 px-1.5 py-0.5 text-[8px] font-medium text-brand-700">
                          <TrendingUp className="h-2.5 w-2.5" />
                          Mingguan
                        </span>
                      </div>

                      <div className="flex h-20 items-end gap-1 sm:h-28 sm:gap-1.5">
                        {MAIN_BARS.map((h, i) => (
                          <div
                            key={i}
                            className={cn(
                              "flex-1 rounded-t-[3px] transition-colors",
                              i === 6 ? "bg-brand-600" : "bg-brand-100",
                            )}
                            style={{ height: `${h}%` }}
                          />
                        ))}
                      </div>
                      <div className="mt-1.5 flex justify-between text-[8px] text-muted">
                        <span>Sen</span>
                        <span>Sel</span>
                        <span>Rab</span>
                        <span>Kam</span>
                        <span>Jum</span>
                        <span>Sab</span>
                        <span>Min</span>
                      </div>
                    </div>

                    {/* Panel kanan: channel + list — hanya sm ke atas */}
                    <div className="hidden space-y-2.5 rounded-xl border border-border bg-surface p-2.5 sm:block">
                      <div>
                        <p className="mb-2 text-[10px] font-semibold text-foreground">
                          Kanal Penjualan
                        </p>
                        <div className="flex h-14 items-end justify-around gap-2 sm:h-16">
                          {CHANNEL_BARS.map((bar) => (
                            <div
                              key={bar.label}
                              className="flex h-full flex-col items-center justify-end gap-1"
                            >
                              <div
                                className={cn(
                                  "w-2.5 rounded-full sm:w-3",
                                  bar.tone,
                                )}
                                style={{ height: bar.height }}
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1 border-t border-border pt-2">
                        {TOP_LIST.map((item) => (
                          <div
                            key={item.name}
                            className="flex flex-wrap items-center justify-between gap-1 text-[9px]"
                          >
                            <span className="truncate text-muted">
                              {item.name}
                            </span>
                            <span className="flex items-center gap-1 font-medium">
                              <span className="text-foreground">
                                {item.value}
                              </span>
                              <span className={item.tone}>{item.pct}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Fade bawah menyatu ke surface */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-10 bg-gradient-to-t from-surface via-surface/85 to-transparent sm:h-20"
            />
          </motion.div>
        </div>
      </section>
    </LandingMotionProvider>
  );
}
