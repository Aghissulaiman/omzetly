"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useAnimationFrame, useReducedMotion } from "framer-motion";
import { Quote } from "lucide-react";
import { StarIcon } from "@/components/ui";
import { LandingMotionProvider } from "./motion-provider";
import { revealGroup, revealItem, revealViewport } from "./reveal";

type TestimonialItem = {
  quote: string;
  name: string;
  role: string;
  location: string;
  initials: string;
  rating: number;
  highlight?: string;
};

type PublicTestimonial = {
  id?: string;
  rating?: number;
  quote?: string;
  name?: string;
  created_at?: string;
};

const fallbackTestimonials: TestimonialItem[] = [
  {
    quote:
      "Sebelumnya stok dan omzet dicatat di tiga spreadsheet berbeda. Sekarang semuanya kelihatan di satu dashboard, dan selisih stok turun drastis.",
    name: "Rani Puspita",
    role: "Owner, Kopi Senja",
    location: "Bandung",
    initials: "RP",
    rating: 5,
    highlight: "Selisih stok turun drastis",
  },
  {
    quote:
      "Tutup kasir malam jadi jauh lebih cepat. Laporan margin per menu otomatis, jadi saya tahu produk mana yang benar-benar cuan.",
    name: "Bagas Pratama",
    role: "Founder, Ayam Bakar Bumi",
    location: "Yogyakarta",
    initials: "BP",
    rating: 5,
    highlight: "Margin per menu otomatis",
  },
  {
    quote:
      "Tim cabang baru bisa langsung pakai tanpa training panjang. Hak akses dan stok per lokasi sudah rapi sejak hari pertama.",
    name: "Sinta Maharani",
    role: "Operations Lead, Toko Rasa",
    location: "Jakarta",
    initials: "SM",
    rating: 5,
    highlight: "Stok per lokasi rapi",
  },
  {
    quote:
      "Rekap harian yang dulu memakan waktu hampir satu jam sekarang selesai dalam hitungan menit. Owner bisa pantau performa cabang dari mana saja.",
    name: "Dimas Wijaya",
    role: "Co-Founder, Kedai Teduh",
    location: "Surabaya",
    initials: "DW",
    rating: 5,
    highlight: "Rekap harian lebih cepat",
  },
];

function initialsFromName(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "OM"
  );
}

function toTestimonialItem(row: PublicTestimonial): TestimonialItem | null {
  const quote = typeof row.quote === "string" ? row.quote.trim() : "";
  if (!quote) return null;

  const rawRating = Number(row.rating);
  const rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, rawRating)) : 5;
  const name =
    typeof row.name === "string" && row.name.trim() ? row.name.trim() : "Pelanggan Omzetly";

  return {
    quote,
    name,
    role: "Pelanggan Omzetly",
    location: "",
    initials: initialsFromName(name),
    rating,
    highlight: rating >= 4 ? `${rating}/5` : undefined,
  };
}

function TestimonialCard({ testimonial }: { testimonial: TestimonialItem }) {
  const shouldReduceMotion = useReducedMotion();
  const rating = Math.min(5, Math.max(1, Number(testimonial.rating) || 5));
  const meta = [testimonial.role, testimonial.location].filter(Boolean).join(" · ");

  return (
    <motion.figure
      whileHover={shouldReduceMotion ? undefined : { y: -2 }}
      className="flex w-[320px] shrink-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-900/5 transition-colors hover:border-slate-300 sm:w-[370px] sm:p-7"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex items-center gap-0.5 text-amber-400"
            aria-label={`Rating ${rating} dari 5 bintang`}
          >
            {Array.from({ length: 5 }).map((_, index) => (
              <StarIcon
                key={index}
                className="h-4 w-4"
                fill={index < rating ? "currentColor" : "none"}
                strokeWidth={index < rating ? 0 : 1.5}
              />
            ))}
          </div>

          {testimonial.highlight ? (
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
              {testimonial.highlight}
            </span>
          ) : null}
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
          {meta ? (
            <p className="truncate text-xs text-slate-500">{meta}</p>
          ) : null}
        </div>
      </figcaption>
    </motion.figure>
  );
}

export function LandingTestimonials() {
  const trackRef = useRef<HTMLDivElement>(null);
  const xPosRef = useRef(0);
  const [isPaused, setIsPaused] = useState(false);
  const [items, setItems] = useState<TestimonialItem[]>(fallbackTestimonials);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadTestimonials() {
      try {
        const res = await fetch("/api/public/testimonials?limit=12", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;

        const payload = (await res.json().catch(() => null)) as
          | { data?: PublicTestimonial[] }
          | null;
        const rows = Array.isArray(payload?.data) ? payload.data : [];
        const list = rows
          .map(toTestimonialItem)
          .filter((item): item is TestimonialItem => item !== null);

        if (active && list.length > 0) setItems(list);
      } catch {
        // Biarkan testimoni fallback tampil jika endpoint gagal.
      }
    }

    void loadTestimonials();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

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
  const loopedTestimonials = [...items, ...items];

  return (
    <LandingMotionProvider>
      <section
        id="testimoni"
        className="scroll-mt-20 overflow-hidden border-y border-slate-200 bg-slate-50/70 py-24"
      >
      <motion.div
        variants={shouldReduceMotion ? undefined : revealGroup}
        initial={shouldReduceMotion ? false : "hidden"}
        whileInView="visible"
        viewport={revealViewport}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <motion.div variants={shouldReduceMotion ? undefined : revealItem} className="max-w-2xl">
            <p className="text-sm font-medium text-brand-600">Testimoni</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Cerita dari usaha yang sudah lebih rapi
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Bukan janji fitur, tapi perubahan kecil yang terasa setiap hari di
              lantai toko dan dapur.
            </p>
          </motion.div>
        </div>

        {/* Area Card Geser Otomatis */}
        <motion.div
          variants={shouldReduceMotion ? undefined : revealItem}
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
        </motion.div>
      </motion.div>
      </section>
    </LandingMotionProvider>
  );
}
