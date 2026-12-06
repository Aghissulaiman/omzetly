"use client";

import { useRef, useState } from "react";
import { motion, useAnimationFrame, useReducedMotion } from "framer-motion";
import { Quote } from "lucide-react";
import { StarIcon } from "@/components/ui";

const testimonials = [
  {
    quote:
      "Sebelumnya stok dan omzet dicatat di tiga spreadsheet berbeda. Sekarang semuanya kelihatan di satu dashboard, dan selisih stok turun drastis.",
    name: "Rani Puspita",
    role: "Owner, Kopi Senja",
    location: "Bandung",
    initials: "RP",
    highlight: "Selisih stok turun drastis",
  },
  {
    quote:
      "Tutup kasir malam jadi jauh lebih cepat. Laporan margin per menu otomatis, jadi saya tahu produk mana yang benar-benar cuan.",
    name: "Bagas Pratama",
    role: "Founder, Ayam Bakar Bumi",
    location: "Yogyakarta",
    initials: "BP",
    highlight: "Margin per menu otomatis",
  },
  {
    quote:
      "Tim cabang baru bisa langsung pakai tanpa training panjang. Hak akses dan stok per lokasi sudah rapi sejak hari pertama.",
    name: "Sinta Maharani",
    role: "Operations Lead, Toko Rasa",
    location: "Jakarta",
    initials: "SM",
    highlight: "Stok per lokasi rapi",
  },
  {
    quote:
      "Rekap harian yang dulu memakan waktu hampir satu jam sekarang selesai dalam hitungan menit. Owner bisa pantau performa cabang dari mana saja.",
    name: "Dimas Wijaya",
    role: "Co-Founder, Kedai Teduh",
    location: "Surabaya",
    initials: "DW",
    highlight: "Rekap harian lebih cepat",
  },
] as const;

type TestimonialItem = (typeof testimonials)[number];

function TestimonialCard({ testimonial }: { testimonial: TestimonialItem }) {
  return (
    <figure className="flex w-[320px] shrink-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-900/5 transition-colors hover:border-slate-300 sm:w-[370px] sm:p-7">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-0.5 text-amber-400"
            aria-label="Rating 5 dari 5 bintang"
          >
            {Array.from({ length: 5 }).map((_, index) => (
              <StarIcon
                key={index}
                className="h-4 w-4"
                fill="currentColor"
                strokeWidth={0}
              />
            ))}
          </div>

          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
            {testimonial.highlight}
          </span>
        </div>

        <Quote className="mt-5 h-5 w-5 text-slate-200" />

        <blockquote className="mt-2 text-sm leading-relaxed text-slate-700 sm:text-[15px]">
          “{testimonial.quote}”
        </blockquote>
      </div>

      <figcaption className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 ring-1 ring-brand-600/10">
          {testimonial.initials}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">
            {testimonial.name}
          </p>
          <p className="truncate text-xs text-slate-500">
            {testimonial.role} · {testimonial.location}
          </p>
        </div>
      </figcaption>
    </figure>
  );
}

export function LandingTestimonials() {
  const trackRef = useRef<HTMLDivElement>(null);
  const xPosRef = useRef(0);
  const [isPaused, setIsPaused] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  // Kecepatan geser (pixel per detik)
  const SPEED = 38;

  useAnimationFrame((_, delta) => {
    if (shouldReduceMotion || isPaused || !trackRef.current) return;

    // Karena isi track diduplikasi 2x, setengah lebar track adalah siklus penuh
    const halfWidth = trackRef.current.scrollWidth / 2;
    if (halfWidth <= 0) return;

    const nextX = xPosRef.current - (SPEED * delta) / 1000;
    xPosRef.current = Math.abs(nextX) >= halfWidth ? nextX + halfWidth : nextX;
    trackRef.current.style.transform = `translate3d(${xPosRef.current}px, 0, 0)`;
  });

  // Gandakan array agar loop mulus tanpa jeda kosong
  const loopedTestimonials = [...testimonials, ...testimonials];

  return (
    <section
      id="testimoni"
      className="scroll-mt-20 overflow-hidden border-y border-slate-200 bg-slate-50/70 py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-brand-600">Testimoni</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Cerita dari usaha yang sudah lebih rapi
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Bukan janji fitur, tapi perubahan kecil yang terasa setiap hari di
            lantai toko dan dapur.
          </p>
        </div>
      </div>

      {/* Area Card Geser Otomatis */}
      <div
        className="relative mt-12"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* Fade lembut di tepi kiri & kanan */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-slate-50/90 to-transparent sm:w-24" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-slate-50/90 to-transparent sm:w-24" />

        <div
          ref={trackRef}
          className="flex w-max gap-5 px-4 will-change-transform sm:gap-6 sm:px-8"
        >
          {loopedTestimonials.map((testimonial, index) => (
            <TestimonialCard
              key={`${testimonial.name}-${index}`}
              testimonial={testimonial}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
