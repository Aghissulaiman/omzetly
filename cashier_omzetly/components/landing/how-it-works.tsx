"use client";

import { motion, useReducedMotion } from "framer-motion";
import { LandingMotionProvider } from "./motion-provider";
import { revealGroup, revealItem, revealViewport } from "./reveal";

const steps = [
  {
    number: "01",
    title: "Daftar workspace",
    description: "Isi nama usaha dan data diri. Cabang utama langsung tersedia.",
  },
  {
    number: "02",
    title: "Isi produk & stok",
    description: "Tambahkan produk, ingredient, lokasi, dan supplier sesuai kebutuhan.",
  },
  {
    number: "03",
    title: "Jual & pantau",
    description: "Catat penjualan, lalu lihat omzet, margin, dan stok dari dashboard.",
  },
] as const;

export function LandingHowItWorks() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <LandingMotionProvider>
      <section id="cara-kerja" className="scroll-mt-20 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <motion.div
          variants={shouldReduceMotion ? undefined : revealGroup}
          initial={shouldReduceMotion ? false : "hidden"}
          whileInView="visible"
          viewport={revealViewport}
          className="grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-20"
        >
          {/* Kiri — judul nempel */}
          <motion.div variants={shouldReduceMotion ? undefined : revealItem}>
            <p className="text-sm font-medium text-brand-600">Cara kerja</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Tiga langkah mulai pakai
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Dari daftar sampai transaksi pertama, semuanya selesai dalam
              hitungan menit.
            </p>
          </motion.div>

          {/* Kanan — daftar langkah, dipisah garis tipis */}
          <motion.ol
            variants={shouldReduceMotion ? undefined : revealGroup}
            className="divide-y divide-slate-200 border-t border-slate-200"
          >
            {steps.map((step) => (
              <motion.li
                key={step.number}
                variants={shouldReduceMotion ? undefined : revealItem}
                className="grid gap-2 py-6 sm:grid-cols-[3rem_1fr] sm:gap-6"
              >
                <span className="text-sm font-medium tabular-nums text-slate-400">
                  {step.number}
                </span>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {step.description}
                  </p>
                </div>
              </motion.li>
            ))}
          </motion.ol>
        </motion.div>
      </div>
      </section>
    </LandingMotionProvider>
  );
}