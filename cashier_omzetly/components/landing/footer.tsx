"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  InstagramIcon,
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
          className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14"
        >
          <motion.div
            variants={shouldReduceMotion ? undefined : revealGroup}
            className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-[1.6fr_repeat(3,1fr)] lg:gap-10"
          >
            {/* Brand + kontak */}
            <motion.div
              variants={shouldReduceMotion ? undefined : revealItem}
              className="col-span-2 max-w-sm sm:col-span-3 lg:col-span-1"
            >
              <Link href="/" className="group inline-flex items-center gap-2.5">
                <img
                  src="/omzetly_logo.png"
                  alt="Logo Omzetly"
                  className="h-9 w-9 rounded-xl object-contain transition-transform group-hover:rotate-6"
                />
                <span className="text-base font-bold tracking-tight text-slate-900">
                  Omzetly
                </span>
              </Link>

              <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600">
                Catat penjualan, kontrol stok, dan pantau margin usaha dari satu dashboard.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <a
                  href="mailto:halo@omzetly.com"
                  className="inline-flex items-center gap-2 text-sm text-slate-600 transition-colors hover:text-brand-700"
                >
                  <MailIcon className="h-4 w-4 text-slate-400" />
                  halo@omzetly.com
                </a>
                <p className="inline-flex items-center gap-2 text-sm text-slate-600">
                  <MapPinIcon className="h-4 w-4 text-slate-400" />
                  Jakarta, Indonesia
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2">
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
            {columns.map((column, colIndex) => (
              <motion.div
                key={column.title}
                variants={shouldReduceMotion ? undefined : revealItem}
                className={colIndex === 1 ? "hidden sm:block" : ""}
              >
                <h3 className="text-sm font-semibold text-slate-900">
                  {column.title}
                </h3>
                <ul className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
                  {column.links.map((link, linkIndex) => (
                    <li
                      key={link.label}
                      className={linkIndex > 2 ? "hidden sm:list-item" : ""}
                    >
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
            className="mt-8 flex flex-col gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500 sm:mt-10 sm:flex-row sm:items-center sm:justify-between sm:pt-6"
          >
            <p>© Omzetly. Seluruh hak cipta dilindungi.</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Sistem normal
              </span>
              <span className="hidden sm:inline">Dibuat di Indonesia</span>
              <a
                href="#top"
                className="font-medium text-slate-600 transition-colors hover:text-brand-700"
              >
                Ke atas ↑
              </a>
            </div>
          </motion.div>
        </motion.div>
      </footer>
    </LandingMotionProvider>
  );
}
