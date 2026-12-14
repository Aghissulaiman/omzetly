"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  Fingerprint,
  KeyRound,
  Layers3,
  LockKeyhole,
  ShieldCheck,
  Terminal,
} from "lucide-react";

type AuthShellProps = {
  children: ReactNode;
  mode: "login" | "register";
  year: number;
};

const securityPoints = [
  {
    icon: KeyRound,
    title: "Verifikasi OTP wajib",
    description: "Setiap masuk diverifikasi lewat kode sekali pakai di email admin.",
  },
  {
    icon: Fingerprint,
    title: "Akses berbasis peran",
    description: "Izin console mengikuti peran platform: superadmin, admin, support, finance.",
  },
  {
    icon: Activity,
    title: "Jejak audit",
    description: "Setiap sesi dan tindakan admin tercatat untuk kebutuhan audit internal.",
  },
];

/**
 * Shell khusus Admin Console. Sengaja dibuat bernuansa gelap dan operasional
 * agar jelas berbeda dari halaman aplikasi pengguna (kasir/konsumen).
 */
export function AuthShell({ children, mode, year }: AuthShellProps) {
  return (
    <main className="relative min-h-dvh overflow-hidden bg-slate-950 text-slate-100">
      {/* Latar dekoratif */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,#1d4ed840,transparent_45%),radial-gradient(circle_at_80%_100%,#0f766e35,transparent_45%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [background-size:44px_44px]" />

      <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl items-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid w-full overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60 shadow-[0_25px_80px_rgba(2,6,23,0.65)] backdrop-blur lg:grid-cols-[1.05fr_0.95fr]">
          {/* Panel identitas admin */}
          <section className="relative hidden flex-col justify-between overflow-hidden border-r border-white/10 p-10 lg:flex">
            <div className="pointer-events-none absolute -right-24 -top-20 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-teal-500/10 blur-3xl" />

            <div className="relative">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-200">
                <Terminal size={12} />
                Admin Console · Internal
              </div>

              <Link href="/" className="mt-8 inline-flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-950/50">
                  <Layers3 size={21} />
                </span>
                <span>
                  <span className="block text-lg font-bold tracking-tight text-white">
                    Omzetly
                  </span>
                  <span className="block text-[10px] font-medium uppercase tracking-[0.22em] text-slate-400">
                    Platform Operations
                  </span>
                </span>
              </Link>

              <h1 className="mt-10 max-w-sm text-3xl font-bold leading-tight tracking-tight text-white">
                Kendali penuh atas platform Omzetly.
              </h1>
              <p className="mt-3 max-w-sm text-sm leading-6 text-slate-400">
                Console khusus tim internal untuk mengelola tenant, langganan, tiket, dan
                konfigurasi platform.
              </p>

              <motion.ul
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="mt-9 space-y-4"
              >
                {securityPoints.map((point) => (
                  <li key={point.title} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-blue-300">
                      <point.icon size={15} />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-100">{point.title}</p>
                      <p className="mt-0.5 text-[11px] leading-5 text-slate-400">
                        {point.description}
                      </p>
                    </div>
                  </li>
                ))}
              </motion.ul>
            </div>

            <div className="relative mt-10 flex items-center justify-between border-t border-white/10 pt-5 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-emerald-400" />
                Supabase Auth · OTP 6 digit
              </span>
              <span>© {year} Omzetly</span>
            </div>
          </section>

          {/* Panel form */}
          <section className="flex items-center justify-center bg-white px-5 py-8 sm:px-10 sm:py-10 lg:px-12">
            <div className="w-full max-w-[400px]">
              <div className="mb-8 flex items-center gap-2.5 lg:hidden">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Layers3 size={18} />
                </span>
                <div>
                  <span className="block text-sm font-bold text-slate-900">Omzetly</span>
                  <span className="block text-[9px] font-semibold uppercase tracking-[0.2em] text-indigo-600">
                    Admin Console
                  </span>
                </div>
              </div>

              <div className="mb-6">
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-white">
                  <LockKeyhole size={10} />
                  {mode === "login" ? "Akses terbatas" : "Registrasi internal"}
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[27px]">
                  {mode === "login" ? "Masuk ke Admin Console" : "Buat akun admin"}
                </h2>
                <p className="mt-1.5 text-xs leading-5 text-slate-500">
                  {mode === "login"
                    ? "Gunakan akun admin platform. Anda akan memverifikasi kode OTP sebelum masuk."
                    : "Akses akun admin dikelola oleh tim internal Omzetly."}
                </p>
              </div>

              <div className="pb-4">{children}</div>

              <footer className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-[10px] text-slate-400">
                <span>© {year} Omzetly. Internal use only.</span>
                <Link href="/" className="transition hover:text-indigo-600">
                  Bantuan
                </Link>
              </footer>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
