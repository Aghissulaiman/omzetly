"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink, LayersIcon } from "@/components/ui";

const NAV = [
  { href: "#fitur", label: "Fitur" },
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#harga", label: "Harga" },
  { href: "#testimoni", label: "Testimoni" },
  { href: "#faq", label: "FAQ" },
];

export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-30 transition-all duration-300 ${
        scrolled
          ? "border-b border-slate-200/70 bg-white/80 shadow-sm backdrop-blur-xl"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
        {/* Logo */}
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm shadow-brand-600/25 transition-transform group-hover:rotate-6">
            <LayersIcon className="h-5 w-5" />
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900">
            Omzetly
          </span>
        </Link>

        {/* Nav: satu grup pill */}
        <nav className="hidden items-center gap-1 rounded-full border border-slate-200/70 bg-white/60 p-1 shadow-sm backdrop-blur md:flex">
          {NAV.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="rounded-full px-3.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              {label}
            </a>
          ))}
        </nav>

        {/* CTA */}
        <div className="flex items-center gap-1.5">
          <ButtonLink href="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">
            Masuk
          </ButtonLink>
          <ButtonLink
            href="/register"
            size="sm"
            className="group rounded-full bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow-md"
          >
            Mulai gratis
            <span className="ml-1 inline-block transition-transform group-hover:translate-x-0.5">→</span>
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}