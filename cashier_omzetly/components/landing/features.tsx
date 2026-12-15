"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangleIcon,
  LayersIcon,
  PackageIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  TrendUpIcon,
} from "@/components/ui";
import { LandingMotionProvider } from "./motion-provider";
import { revealGroup, revealItem, revealViewport } from "./reveal";

const features = [
  {
    title: "Kasir lebih cepat",
    description: "Buat transaksi, pilih produk, dan pantau pembayaran dalam satu alur.",
    icon: ReceiptIcon,
  },
  {
    title: "Stok selalu akurat",
    description: "Mutasi stok tercatat otomatis dari penjualan, pembelian, dan waste.",
    icon: PackageIcon,
  },
  {
    title: "Margin jelas",
    description: "Resep dan biaya bahan dihitung otomatis supaya harga jual tetap sehat.",
    icon: TrendUpIcon,
  },
  {
    title: "Peringatan stok",
    description: "Terima sinyal lebih awal saat ingredient menyentuh reorder point.",
    icon: AlertTriangleIcon,
  },
  {
    title: "Multi cabang & tim",
    description: "Atur cabang, hak akses, dan tenant tanpa sistem terpisah.",
    icon: LayersIcon,
  },
  {
    title: "Traceability QR",
    description: "Lacak batch dan sertifikasi produk sampai ke konsumen.",
    icon: ShieldCheckIcon,
  },
] as const;

export function LandingFeatures() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <LandingMotionProvider>
      <section id="fitur" className="scroll-mt-20 py-24">
      <motion.div
        variants={shouldReduceMotion ? undefined : revealGroup}
        initial={shouldReduceMotion ? false : "hidden"}
        whileInView="visible"
        viewport={revealViewport}
        className="mx-auto max-w-6xl px-4 sm:px-8"
      >
        {/* Header — kiri, tenang, tanpa dekorasi */}
        <motion.div variants={shouldReduceMotion ? undefined : revealItem} className="max-w-2xl">
          <p className="text-sm font-medium text-brand-600">Fitur</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Semua yang dibutuhkan untuk jalan usaha harian
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Dirancang untuk usaha F&B dan ritel yang ingin rapi tanpa harus
            membeli banyak tools.
          </p>
        </motion.div>

        {/* Grid — pemisah pakai garis tipis, bukan kartu */}
        <motion.div
          variants={shouldReduceMotion ? undefined : revealGroup}
          className="mt-16 grid gap-px overflow-hidden rounded-2xl bg-slate-200 sm:grid-cols-2 lg:grid-cols-3"
        >
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                variants={shouldReduceMotion ? undefined : revealItem}
                whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                className="group bg-white p-8 transition-colors duration-200 hover:bg-slate-50"
              >
                <Icon className="h-5 w-5 text-brand-600" strokeWidth={1.75} />
                <h3 className="mt-5 text-base font-semibold text-slate-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {feature.description}
                </p>
              </motion.div>
            );
          })}
        </motion.div>
      </motion.div>
      </section>
    </LandingMotionProvider>
  );
}