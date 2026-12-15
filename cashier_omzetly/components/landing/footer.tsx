"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  InstagramIcon,
  LayersIcon,
  LinkedinIcon,
  MailIcon,
  MapPinIcon,
} from "@/components/ui";
import { LandingMotionProvider } from "./motion-provider";
import { revealGroup, revealItem, revealViewport } from "./reveal";

const columns = [
  {
    title: "Produk",
    links: [
      { label: "Fitur", href: "#fitur" },
      { label: "Cara kerja", href: "#cara-kerja" },
      { label: "Harga", href: "#harga" },
      { label: "Testimoni", href: "#testimoni" },
      { label: "FAQ", href: "#faq" },
    ],
  },
  {
    title: "Perusahaan",
    links: [
      { label: "Tentang Omzetly", href: "#tentang" },
      { label: "Cerita pelanggan", href: "#testimoni" },
      { label: "Kontak", href: "mailto:halo@omzetly.com" },
    ],
  },
  {
    title: "Akun",
    links: [
      { label: "Masuk", href: "/login" },
      { label: "Daftar gratis", href: "/register" },
      { label: "Coba 30 hari", href: "/register" },
    ],
  },
] as const;

const socials = [
  {
    label: "Instagram Omzetly",
    href: "https://www.instagram.com/omzetly",
    icon: InstagramIcon,
  },
  {
    label: "LinkedIn Omzetly",
    href: "https://www.linkedin.com/company/omzetly",
    icon: LinkedinIcon,
  },
  {
    label: "Email Omzetly",
    href: "mailto:halo@omzetly.com",
    icon: MailIcon,
  },
] as const;

export function LandingFooter() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <LandingMotionProvider>
      <footer className="border-t border-slate-200 bg-white">
        <motion.div
          variants={shouldReduceMotion ? undefined : revealGroup}
          initial={shouldReduceMotion ? false : "hidden"}
          whileInView="visible"
          viewport={revealViewport}
          className="mx-auto max-w-6xl px-4 py-16 sm:px-8"
        >
          <motion.div
            variants={shouldReduceMotion ? undefined : revealGroup}
            className="grid gap-12 lg:grid-cols-[1.6fr_repeat(3,1fr)] lg:gap-10"
          >
            {/* Brand + kontak */}
            <motion.div
              variants={shouldReduceMotion ? undefined : revealItem}
              className="max-w-sm"
            >
              <Link href="/" className="group inline-flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm shadow-brand-600/25 transition-transform group-hover:rotate-6">
                  <LayersIcon className="h-5 w-5" />
                </span>
                <span className="text-base font-bold tracking-tight text-slate-900">
                  Omzetly
                </span>
              </Link>

              <p className="mt-4 text-sm leading-relaxed text-slate-600">
                Membantu usaha F&amp;B dan ritel mencatat penjualan, mengontrol
                stok, dan membaca margin dari satu dashboard yang rapi.
              </p>

              <div className="mt-6 space-y-2.5">
                <a
                  href="mailto:halo@omzetly.com"
                  className="flex items-center gap-2.5 text-sm text-slate-600 transition-colors hover:text-brand-700"
                >
                  <MailIcon className="h-4 w-4 text-slate-400" />
                  halo@omzetly.com
                </a>
                <p className="flex items-center gap-2.5 text-sm text-slate-600">
                  <MapPinIcon className="h-4 w-4 text-slate-400" />
                  Jakarta, Indonesia
                </p>
              </div>

              <div className="mt-6 flex items-center gap-2">
                {socials.map(({ label, href, icon: Icon }) => (
                  <a
                    key={label}
                    href={href}
                    aria-label={label}
                    target={href.startsWith("http") ? "_blank" : undefined}
                    rel={href.startsWith("http") ? "noreferrer" : undefined}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </motion.div>

            {/* Link kolom */}
            {columns.map((column) => (
              <motion.div
                key={column.title}
                variants={shouldReduceMotion ? undefined : revealItem}
              >
                <h3 className="text-sm font-semibold text-slate-900">
                  {column.title}
                </h3>
                <ul className="mt-4 space-y-3">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="text-sm text-slate-600 transition-colors hover:text-brand-700"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            variants={shouldReduceMotion ? undefined : revealItem}
            className="mt-14 flex flex-col gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"
          >
            <p>© Omzetly. Seluruh hak cipta dilindungi.</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Semua sistem normal
              </span>
              <span>Dibuat di Indonesia</span>
              <a
                href="#top"
                className="font-medium text-slate-600 transition-colors hover:text-brand-700"
              >
                Kembali ke atas ↑
              </a>
            </div>
          </motion.div>
        </motion.div>
      </footer>
    </LandingMotionProvider>
  );
}
