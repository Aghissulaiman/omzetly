"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ButtonLink } from "@/components/ui";
import { LandingMotionProvider } from "./motion-provider";
import { revealBlock } from "./reveal";

const NAV = [
  { href: "#fitur", label: "Fitur" },
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#harga", label: "Harga" },
  { href: "#testimoni", label: "Testimoni" },
  { href: "#faq", label: "FAQ" },
];

export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <LandingMotionProvider>
      <motion.header
        variants={shouldReduceMotion ? undefined : revealBlock}
        initial={shouldReduceMotion ? false : "hidden"}
        animate="visible"
        className={`sticky top-0 z-30 w-full transition-[padding,background-color,border-color,backdrop-filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled
            ? "border-b border-transparent bg-transparent pt-2"
            : "border-b border-border/80 bg-surface/85 backdrop-blur-md"
        }`}
      >
        <div
          className={`mx-auto flex w-full max-w-6xl items-center justify-between px-4 transition-[height,background-color,border-color,box-shadow,border-radius,backdrop-filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-8 ${
            scrolled
              ? "h-14 rounded-full border border-border bg-surface/95 shadow-lg shadow-brand-900/5 backdrop-blur-md dark:shadow-black/40"
              : "h-16 border border-transparent bg-transparent"
          }`}
        >
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-foreground hover:text-foreground"
          >
            <img
              src="/omzetly_logo.png"
              alt="Logo Omzetly"
              className="h-8 w-8 rounded-full object-contain"
            />
            <span className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              Omzetly
            </span>
          </Link>

          <nav className="hidden items-center gap-5 md:flex">
            {NAV.map(({ href, label }) => (
              <a
                key={href}
                href={href}
                className="text-sm font-medium text-muted transition-colors duration-300 hover:text-brand-600"
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ButtonLink
              href="/login"
              variant="ghost"
              size="sm"
              className="hidden rounded-full text-foreground hover:bg-brand-50 hover:text-brand-600 sm:inline-flex"
            >
              Masuk
            </ButtonLink>
            <ButtonLink
              href="/register"
              size="sm"
              className="rounded-full bg-brand-600 px-4 text-white shadow-sm shadow-brand-600/20 transition-colors duration-300 hover:bg-brand-700 hover:text-white dark:text-slate-950 dark:hover:text-slate-950"
            >
              Mulai gratis
            </ButtonLink>
          </div>
        </div>
      </motion.header>
    </LandingMotionProvider>
  );
}
