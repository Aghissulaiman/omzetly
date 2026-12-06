"use client";

import { ReactNode, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  Boxes,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Layers3,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from "lucide-react";

type AuthShellProps = {
  children: ReactNode;
  mode: "login" | "register";
  year: number;
};

const slides = [
  {
    eyebrow: "SMART BUSINESS MANAGEMENT",
    title: "Kelola bisnis lebih mudah.",
    description:
      "Satukan operasional bisnis dalam satu platform. Lebih teratur, lebih efisien, dan siap berkembang.",
    icon: ChartNoAxesCombined,
    points: [
      "Pantau omzet dan performa penjualan",
      "Kelola stok dan operasional usaha",
      "Ambil keputusan berdasarkan data",
    ],
  },
  {
    eyebrow: "FINANCIAL OVERVIEW",
    title: "Pantau perkembangan bisnismu.",
    description:
      "Ketahui kondisi bisnis melalui ringkasan transaksi dan laporan yang mudah dipahami.",
    icon: CircleDollarSign,
    points: [
      "Pantau pemasukan dan pengeluaran",
      "Lihat laporan penjualan",
      "Kenali perkembangan keuntungan",
    ],
  },
  {
    eyebrow: "INVENTORY CONTROL",
    title: "Stok lebih terkendali.",
    description:
      "Atur persediaan dan kebutuhan operasional agar bisnis berjalan lebih lancar.",
    icon: Boxes,
    points: [
      "Pantau persediaan produk",
      "Kelola stok bahan",
      "Kurangi risiko kehabisan stok",
    ],
  },
];

export function AuthShell({ children, mode, year }: AuthShellProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const reduceMotion = useReducedMotion();

  const slide = slides[activeSlide];

  const nextSlide = () =>
    setActiveSlide((current) => (current + 1) % slides.length);

  const previousSlide = () =>
    setActiveSlide((current) => (current - 1 + slides.length) % slides.length);

  return (
    <main className="min-h-dvh bg-[#f7f9fc] p-0 text-slate-900 md:h-dvh md:overflow-hidden md:p-2">
      <div className="mx-auto grid min-h-dvh w-full max-w-[1600px] overflow-hidden bg-white shadow-sm md:h-[calc(100dvh-16px)] md:min-h-0 md:grid-cols-2 md:rounded-2xl [@media(min-width:48rem)_and_(max-height:520px)]:grid-cols-1">
        {/* LEFT PANEL */}
        <section className="relative hidden min-h-0 flex-col overflow-hidden bg-[#e7f1ff] p-6 md:flex lg:p-8 [@media(max-height:520px)]:hidden">
          {/* Decorative shapes */}
          <div className="pointer-events-none absolute -right-20 top-10 h-64 w-64 rounded-full bg-blue-300/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-sky-300/30 blur-3xl" />

          {/* Logo */}
          <Link
            href="/"
            className="relative z-10 inline-flex w-fit items-center gap-2"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500 text-white shadow-sm">
              <Layers3 size={19} />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Omzetly
            </span>
          </Link>

          {/* Illustration area */}
          <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-[560px] flex-1 flex-col justify-center py-5 [@media(max-height:760px)]:py-3">
            <div className="relative mx-auto w-full max-w-[480px] shrink-0">
              <div className="absolute left-1/2 top-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-400/30 blur-2xl" />

              <motion.div
                key={activeSlide}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="relative rounded-2xl border border-white/80 bg-white/55 p-3 shadow-[0_15px_50px_rgba(59,130,246,0.10)] backdrop-blur-md sm:p-5"
              >
                {/* Dashboard mockup */}
                <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <p className="text-[9px] font-medium uppercase tracking-wider text-slate-400">
                        Omzetly overview
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-slate-800">
                        Dashboard bisnis
                      </p>
                    </div>
                    <div className="rounded-lg bg-blue-50 px-2.5 py-1 text-[9px] font-semibold text-blue-600">
                      Bulan ini
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-100 p-2.5">
                      <div className="flex items-center gap-1 text-[9px] text-slate-400">
                        <CircleDollarSign size={11} />
                        Total omzet
                      </div>
                      <p className="mt-2 text-sm font-bold text-slate-800 sm:text-base">
                        Rp58,6 jt
                      </p>
                      <p className="mt-1 text-[9px] font-medium text-emerald-600">
                        +12,8%
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-100 p-2.5">
                      <div className="flex items-center gap-1 text-[9px] text-slate-400">
                        <ShoppingBag size={11} />
                        Transaksi
                      </div>
                      <p className="mt-2 text-sm font-bold text-slate-800 sm:text-base">
                        1.284
                      </p>
                      <p className="mt-1 text-[9px] font-medium text-emerald-600">
                        +8,4%
                      </p>
                    </div>

                    <div className="col-span-2 rounded-lg border border-slate-100 p-2.5 sm:col-span-1">
                      <div className="flex items-center gap-1 text-[9px] text-slate-400">
                        <BarChart3 size={11} />
                        Performa
                      </div>
                      <p className="mt-2 text-sm font-bold text-slate-800 sm:text-base">
                        Stabil
                      </p>
                      <p className="mt-1 text-[9px] font-medium text-blue-600">
                        Bisnis berkembang
                      </p>
                    </div>
                  </div>

                  <div className="px-3 pb-3 [@media(max-height:820px)]:hidden">
                    <div className="rounded-lg border border-slate-100 p-3">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-[10px] font-semibold text-slate-700">
                          Ringkasan penjualan
                        </p>
                        <span className="text-[9px] text-slate-400">
                          7 hari terakhir
                        </span>
                      </div>

                      <div className="flex h-24 items-end gap-2">
                        {[38, 55, 43, 75, 60, 88, 68, 96, 72, 84, 63, 92].map(
                          (height, index) => (
                            <div
                              key={index}
                              className="flex flex-1 items-end"
                              style={{ height: "100%" }}
                            >
                              <div
                                className={`w-full rounded-t-sm ${
                                  index === 7 ? "bg-blue-500" : "bg-blue-200"
                                }`}
                                style={{ height: `${height}%` }}
                              />
                            </div>
                          ),
                        )}
                      </div>

                      <div className="mt-2 flex justify-between text-[8px] text-slate-400">
                        <span>Sen</span>
                        <span>Rab</span>
                        <span>Jum</span>
                        <span>Min</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating label */}
                <div className="absolute -right-3 top-12 hidden items-center gap-2 rounded-xl border border-white bg-white px-3 py-2 shadow-lg sm:flex">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <ChartNoAxesCombined size={15} />
                  </span>
                  <div>
                    <p className="text-[9px] text-slate-400">Performa bisnis</p>
                    <p className="text-[11px] font-bold text-slate-800">
                      Terpantau
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Slide content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`content-${activeSlide}`}
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="mx-auto mt-6 max-w-[480px] text-center [@media(max-height:760px)]:mt-4"
              >
                <p className="text-[9px] font-bold tracking-[0.2em] text-blue-600 sm:text-[10px]">
                  {slide.eyebrow}
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [@media(max-height:760px)]:text-2xl">
                  {slide.title}
                </h1>
                <p className="mx-auto mt-3 max-w-md text-xs leading-6 text-slate-600 sm:text-sm [@media(max-height:760px)]:mt-2">
                  {slide.description}
                </p>

                <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 [@media(max-height:700px)]:hidden">
                  {slide.points.map((point) => (
                    <span
                      key={point}
                      className="inline-flex items-center gap-1.5 text-[10px] text-slate-600 sm:text-[11px]"
                    >
                      <ShieldCheck size={12} className="text-blue-600" />
                      {point}
                    </span>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Carousel controls */}
            <div className="mt-5 flex items-center justify-center gap-4 [@media(max-height:760px)]:mt-4">
              <button
                type="button"
                onClick={previousSlide}
                aria-label="Slide sebelumnya"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-blue-200 text-blue-600 transition hover:bg-white"
              >
                <ChevronLeft size={15} />
              </button>

              <div className="flex items-center gap-1.5">
                {slides.map((item, index) => (
                  <button
                    type="button"
                    key={item.eyebrow}
                    aria-label={`Buka slide ${index + 1}`}
                    onClick={() => setActiveSlide(index)}
                    className={`h-1.5 rounded-full transition-all ${
                      activeSlide === index
                        ? "w-6 bg-blue-600"
                        : "w-1.5 bg-blue-300"
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={nextSlide}
                aria-label="Slide berikutnya"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-blue-200 text-blue-600 transition hover:bg-white"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between text-[10px] text-slate-500">
            <span>© {year} Omzetly</span>
            <span className="inline-flex items-center gap-1">
              <Sparkles size={11} />
              Grow your business
            </span>
          </div>
        </section>
        {/* RIGHT PANEL */}
        <section className="flex min-w-0 flex-col overflow-y-auto overscroll-contain bg-white px-5 py-8 [scrollbar-gutter:stable] sm:px-10 sm:py-10 md:h-full md:min-h-0 lg:px-14 lg:py-12 xl:px-16">
          <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col">
            {/* Mobile logo */}
            <div className="mb-10 flex items-center gap-2 md:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500 text-white">
                <Layers3 size={17} />
              </span>
              <span className="font-bold text-slate-900">Omzetly</span>
            </div>

            {/* Auth heading */}
            <div className="mb-7 mt-1">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
                {mode === "login" ? "Welcome back!" : "Create account"}
              </h2>
              <p className="mt-2 text-xs leading-5 text-slate-500 sm:text-sm">
                {mode === "login"
                  ? "Masuk dan lanjutkan kelola bisnis Anda bersama Omzetly."
                  : "Mulai kelola bisnis lebih mudah bersama Omzetly."}
              </p>
            </div>

            {/* Auth tabs */}
            <div className="mb-7 grid grid-cols-2 rounded-lg bg-slate-50 p-1">
              <Link
                href="/login"
                className={`rounded-md px-3 py-2.5 text-center text-xs font-medium transition ${
                  mode === "login"
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className={`rounded-md px-3 py-2.5 text-center text-xs font-medium transition ${
                  mode === "register"
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Sign Up
              </Link>
            </div>

            {/* Form area */}
            <div className="flex-1 pb-6">
              {children}
            </div>

            <footer className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5 text-[10px] text-slate-400">
              <span>
                © {year} Omzetly. All rights reserved.
              </span>
              <Link href="/" className="transition hover:text-blue-600">
                Get help
              </Link>
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}
