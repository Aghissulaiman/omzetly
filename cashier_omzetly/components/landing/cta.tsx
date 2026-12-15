"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowRightIcon, ButtonLink } from "@/components/ui";
import { LandingMotionProvider } from "./motion-provider";
import { revealGroup, revealItem, revealViewport } from "./reveal";

export function LandingCta() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <LandingMotionProvider>
    <section id="tentang" className="relative scroll-mt-20 overflow-hidden border-t border-slate-200 py-28">
      {/* Aksen halus di belakang — bukan kotak, cuma cahaya */}
      <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-brand-100/50 blur-3xl" />

      <motion.div
        variants={shouldReduceMotion ? undefined : revealGroup}
        initial={shouldReduceMotion ? false : "hidden"}
        whileInView="visible"
        viewport={revealViewport}
        className="relative mx-auto max-w-3xl px-4 text-center sm:px-8"
      >
        <motion.p variants={shouldReduceMotion ? undefined : revealItem} className="text-sm font-medium text-brand-600">
          Mulai hari ini
        </motion.p>

        <motion.h2 variants={shouldReduceMotion ? undefined : revealItem} className="mt-3 text-4xl font-semibold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl">
          Usaha yang rapi dimulai dari{" "}
          <span className="text-brand-600">satu langkah kecil.</span>
        </motion.h2>

        <motion.p variants={shouldReduceMotion ? undefined : revealItem} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600">
          Buat akun gratis, catat transaksi pertama, dan lihat sendiri
          bedanya dalam seminggu.
        </motion.p>

        <motion.div variants={shouldReduceMotion ? undefined : revealItem} className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ButtonLink
            href="/register"
            size="lg"
            className="group w-full gap-2 shadow-lg shadow-brand-600/20 sm:w-auto"
          >
            Buat akun gratis
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </ButtonLink>
          <ButtonLink
            href="/login"
            variant="secondary"
            size="lg"
            className="w-full sm:w-auto"
          >
            Masuk
          </ButtonLink>
        </motion.div>

        <motion.p variants={shouldReduceMotion ? undefined : revealItem} className="mt-6 text-xs text-slate-500">
          Gratis 30 hari · Tanpa kartu kredit · Bisa berhenti kapan saja
        </motion.p>
      </motion.div>
    </section>
    </LandingMotionProvider>
  );
}