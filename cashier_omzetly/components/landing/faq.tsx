"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ChevronDownIcon } from "@/components/ui";
import { LandingMotionProvider } from "./motion-provider";
import { revealGroup, revealItem, revealViewport } from "./reveal";

const faqs = [
  {
    question: "Apakah Omzetly bisa dipakai untuk lebih dari satu cabang?",
    answer:
      "Bisa. Setiap cabang punya stok, transaksi, dan laporan sendiri, sementara pemilik tetap bisa melihat ringkasan seluruh usaha dalam satu dashboard.",
  },
  {
    question: "Apakah data usaha saya aman?",
    answer:
      "Data disimpan terenkripsi dan hanya bisa diakses oleh akun yang punya izin. Anda juga bisa mengatur peran tim agar tiap orang hanya melihat yang perlu.",
  },
  {
    question: "Apakah perlu instalasi atau perangkat khusus?",
    answer:
      "Tidak. Omzetly berbasis web, jadi cukup buka lewat browser di laptop, tablet, atau ponsel. Kasir tetap bisa dipakai tanpa memasang aplikasi tambahan.",
  },
  {
    question: "Bisa coba dulu sebelum berlangganan?",
    answer:
      "Tentu. Anda mendapat akses gratis 30 hari dengan semua fitur paket Tumbuh, tanpa perlu kartu kredit.",
  },
  {
    question: "Bagaimana kalau saya sudah punya data produk?",
    answer:
      "Data produk, ingredient, dan supplier bisa diimpor dari file CSV. Tim kami juga siap membantu proses pemindahan data awal.",
  },
  {
    question: "Apakah cocok untuk tim yang besar?",
    answer:
      "Ya. Anda bisa mengundang anggota tim, mengatur hak akses per peran, dan memisahkan tanggung jawab antara kasir, gudang, dan admin.",
  },
] as const;

export function LandingFaq() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <LandingMotionProvider>
      <section id="faq" className="scroll-mt-20 py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <motion.div
            variants={shouldReduceMotion ? undefined : revealGroup}
            initial={shouldReduceMotion ? false : "hidden"}
            whileInView="visible"
            viewport={revealViewport}
            className="grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-20"
          >
            <motion.div variants={shouldReduceMotion ? undefined : revealItem}>
            <p className="text-sm font-medium text-brand-600">FAQ</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Pertanyaan yang sering muncul
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Belum ketemu jawabannya? Kirim pertanyaan ke{" "}
              <a
                href="mailto:halo@omzetly.com"
                className="font-medium text-brand-600 hover:text-brand-700"
              >
                halo@omzetly.com
              </a>
              , kami balas di hari kerja.
            </p>
            </motion.div>

          <motion.div
            variants={shouldReduceMotion ? undefined : revealGroup}
            className="divide-y divide-slate-200 border-t border-slate-200"
          >
            {faqs.map((faq) => (
              <motion.details
                key={faq.question}
                variants={shouldReduceMotion ? undefined : revealItem}
                whileHover={shouldReduceMotion ? undefined : { x: 2 }}
                className="group"
              >
                <summary className="flex flex-wrap cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-base font-medium text-slate-900 transition-colors hover:text-brand-700 [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <ChevronDownIcon className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <p className="pb-5 pr-9 text-sm leading-relaxed text-slate-600">
                  {faq.answer}
                </p>
              </motion.details>
            ))}
          </motion.div>
          </motion.div>
        </div>
      </section>
    </LandingMotionProvider>
  );
}
